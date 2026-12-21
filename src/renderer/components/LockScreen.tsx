import { useEffect, useState, type DragEvent, type ReactNode } from 'react';
import { evaluateMasterPassword, MASTER_PASSWORD_RULES, masterPasswordPolicyMessage } from '../../shared/password-policy.js';
import { UNSUPPORTED_VAULT_FORMAT_MESSAGE } from '../../shared/vault-file.js';
import { useI18n } from '../useI18n.js';
import { quickUnlockButtonKey, shouldShowQuickUnlock } from '../lib/quick-unlock.js';
import { StatusBadges } from './StatusBadges.js';
import { AppSettingsSection } from './AppSettingsSection.js';
import type { AboutTab } from './AboutView.js';

type Mode = 'welcome' | 'unlock' | 'create';

const VAULT_EXTENSIONS = /\.qpass$/i;

interface Props {
  onUnlocked: () => void;
  /** Otvara About (O aplikaciji / Pomoć / EULA) s lock screena. */
  onOpenAbout?: (tab: AboutTab) => void;
}

export function LockScreen({ onUnlocked, onOpenAbout }: Props) {
  const { t } = useI18n();
  const [mode, setMode] = useState<Mode>('welcome');
  const [filePath, setFilePath] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [biometric, setBiometric] = useState<{ available: boolean; enabled: boolean; portable: boolean } | null>(null);
  const [appVersion, setAppVersion] = useState<string | null>(null);
  const [platform, setPlatform] = useState('');

  const passwordChecks = evaluateMasterPassword(newPassword);
  const rulesMet = MASTER_PASSWORD_RULES.every((rule) => passwordChecks[rule.key]);
  const passwordsMatch = newPassword.length > 0 && newPassword === newPasswordConfirm;
  const canCreate = rulesMet && passwordsMatch;

  useEffect(() => {
    let alive = true;
    void window.qvault.biometricAvailable().then((r) => {
      if (alive && r.ok) setBiometric(r.data);
    });
    void window.qvault.appInfo().then((r) => {
      if (alive && r.ok) {
        setAppVersion(r.data.version);
        setPlatform(r.data.platform);
      }
    });
    void window.qvault.vaultState().then((r) => {
      if (!alive || !r.ok || !r.data.filePath) return;
      setFilePath(r.data.filePath);
      setMode('unlock');
    });
    return () => {
      alive = false;
    };
  }, []);

  function startBusy(action: string, label: string): void {
    setError(null);
    setBusyAction(action);
    setBusyLabel(label);
    setBusy(true);
  }

  function stopBusy(): void {
    setBusy(false);
    setBusyAction(null);
    setBusyLabel(null);
  }

  /** Spinner + poruka samo na gumbu koji je pokrenuo operaciju. */
  function buttonContent(label: string, action: string): ReactNode {
    if (!busy || busyAction !== action) return label;
    return (
      <>
        <span className="spinner" aria-hidden="true" />
        {busyLabel ?? label}
      </>
    );
  }

  function backToWelcome() {
    setMode('welcome');
    setPassword('');
    setNewPassword('');
    setNewPasswordConfirm('');
    setError(null);
  }

  async function pickFile() {
    startBusy('pick', 'Otvaram odabir datoteke…');
    const r = await window.qvault.vaultPickFile();
    stopBusy();
    if (!r.ok) {
      setError(r.error);
      return;
    }
    if (!r.data.filePath) return;
    setFilePath(r.data.filePath);
    setError(null);
    setMode('unlock');
  }

  async function startCreate() {
    startBusy('create-pick', 'Otvaram odabir lokacije…');
    const r = await window.qvault.vaultPickSaveFile();
    stopBusy();
    if (!r.ok) {
      setError(r.error);
      return;
    }
    if (!r.data.filePath) return;
    setFilePath(r.data.filePath);
    setNewPassword('');
    setNewPasswordConfirm('');
    setError(null);
    setMode('create');
  }

  async function unlock() {
    if (!filePath || busy) return;
    startBusy('unlock', 'Deriviram ključ (Argon2id)…');
    const r = await window.qvault.vaultUnlock(filePath, password);
    stopBusy();
    if (r.ok) {
      setPassword('');
      onUnlocked();
    } else {
      setError(r.error);
    }
  }

  async function createVault() {
    if (!filePath || busy) return;
    if (!rulesMet) {
      setError(masterPasswordPolicyMessage(newPassword) ?? 'Master lozinka ne ispunjava obavezna pravila.');
      return;
    }
    if (!passwordsMatch) {
      setError('Lozinke se ne podudaraju.');
      return;
    }
    startBusy('create', 'Deriviram ključ i kreiram sef (Argon2id)…');
    const r = await window.qvault.vaultCreate(filePath, newPassword);
    stopBusy();
    if (r.ok) {
      setNewPassword('');
      setNewPasswordConfirm('');
      onUnlocked();
    } else {
      setError(r.error);
    }
  }

  async function biometricUnlock() {
    startBusy('biometric', t('quickUnlock.unlocking'));
    const r = await window.qvault.biometricUnlock();
    stopBusy();
    if (r.ok && r.data) {
      onUnlocked();
    } else {
      setError(t('quickUnlock.unlockFailed'));
    }
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const file = Array.from(e.dataTransfer.files)[0];
    if (!file) return;
    if (!VAULT_EXTENSIONS.test(file.name)) {
      setError(UNSUPPORTED_VAULT_FORMAT_MESSAGE);
      return;
    }
    const droppedPath = window.qvault.pathForFile(file);
    if (!droppedPath) {
      setError('Nije moguće očitati putanju odabrane datoteke.');
      return;
    }
    setFilePath(droppedPath);
    setPassword('');
    setError(null);
    setMode('unlock');
  }

  return (
    <div
      className={`lock-screen${dragging ? ' dragging' : ''}`}
      onDragEnter={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        setDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={onDrop}
    >
      <div className="lock-kicker">POST-QUANTUM LOCAL VAULT</div>
      <div className="logo">
        Q<span>Pass</span>
      </div>
      <div className="sub">Post-kvantni lokalni sef lozinki</div>
      <StatusBadges className="lock-badges" />

      <div className="unlock-box">
        {mode === 'welcome' && (
          <>
            <div className="box-title">Dobrodošli u QPass</div>
            <div className="hint">
              Otvorite postojeći sef ili kreirajte novi. Datoteku možete i povući direktno u ovaj prozor.
            </div>
            <div className="error" role="alert">{error}</div>
            <div className="actions column">
              <button className="btn primary hero" onClick={pickFile} disabled={busy}>
                <span className="btn-title">{buttonContent('Otključaj sef', 'pick')}</span>
                <span className="btn-sub">Odaberi postojeću .qpass datoteku</span>
              </button>
              <button className="btn secondary hero" onClick={startCreate} disabled={busy}>
                <span className="btn-title">{buttonContent('Kreiraj novi sef', 'create-pick')}</span>
                <span className="btn-sub">Postavi novu Master lozinku</span>
              </button>
            </div>
          </>
        )}

        {mode === 'unlock' && (
          <>
            <div className="box-title">Otključaj sef</div>
            <div className="file-line" title={filePath ?? ''}>
              {filePath}
            </div>
            <input
              type="password"
              autoFocus
              placeholder="Master lozinka"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && unlock()}
            />
            <div className="error" role="alert">{error}</div>
            <div className="actions">
              <button className="btn primary" onClick={unlock} disabled={busy || !password}>
                {buttonContent('Otključaj sef', 'unlock')}
              </button>
              {shouldShowQuickUnlock(biometric) && (
                <button className="btn" onClick={biometricUnlock} disabled={busy}>
                  {buttonContent(t(quickUnlockButtonKey(platform)), 'biometric')}
                </button>
              )}
            </div>
            <button className="link-btn" onClick={backToWelcome} disabled={busy}>
              Promijeni datoteku
            </button>
          </>
        )}

        {mode === 'create' && (
          <>
            <div className="box-title">Kreiraj novi sef</div>
            <div className="file-line" title={filePath ?? ''}>
              {filePath}
            </div>
            <input
              type="password"
              autoFocus
              placeholder="Master lozinka (min. 12 znakova)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <div className="password-rules" aria-label="Obavezni uvjeti jake Master lozinke">
              {MASTER_PASSWORD_RULES.map((rule) => {
                const met = passwordChecks[rule.key];
                return (
                  <div
                    key={rule.key}
                    className={`password-rule${met ? ' met' : ' unmet'}${newPassword ? ' typed' : ''}`}
                    aria-label={`${rule.label}: ${met ? 'ispunjeno' : 'nije ispunjeno'}`}
                  >
                    <span className="rule-icon" aria-hidden="true">{met ? '✓' : '○'}</span>
                    <span>{rule.label}</span>
                  </div>
                );
              })}
            </div>
            <input
              type="password"
              placeholder="Potvrdi master lozinku"
              value={newPasswordConfirm}
              onChange={(e) => setNewPasswordConfirm(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && createVault()}
            />
            <div className="error" role="alert">{error}</div>
            <div className="actions">
              <button
                className="btn primary"
                onClick={createVault}
                disabled={busy || !canCreate}
              >
                {buttonContent('Kreiraj sef', 'create')}
              </button>
              <button className="btn" onClick={backToWelcome} disabled={busy}>
                Natrag
              </button>
            </div>
          </>
        )}
        {busy && (
          <div className="busy-note" role="status" aria-live="polite">
            {busyLabel ?? 'Radim…'}
          </div>
        )}
      </div>

      <AppSettingsSection />

      {onOpenAbout && (
        <nav className="lock-about-links" aria-label={t('about.lockLinksLabel')}>
          <button type="button" className="link-btn" onClick={() => onOpenAbout('about')}>
            {t('about.tabAbout')}
          </button>
          <span aria-hidden="true">·</span>
          <button type="button" className="link-btn" onClick={() => onOpenAbout('help')}>
            {t('about.tabHelp')}
          </button>
          <span aria-hidden="true">·</span>
          <button type="button" className="link-btn" onClick={() => onOpenAbout('eula')}>
            {t('about.tabEula')}
          </button>
        </nav>
      )}

      <div className="drop-hint">Drag &amp; Drop .qpass datoteke — povucite datoteku u prozor</div>
      <div className="author-line">
        Autor: <strong>Reconnect Dev</strong>{appVersion ? ` · v${appVersion}` : ''}
      </div>

      {dragging && (
        <div className="drop-overlay" aria-hidden="true">
          <div className="drop-overlay-inner">
            <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3v12" />
              <path d="m7 10 5 5 5-5" />
              <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
            </svg>
            <div className="drop-title">Otpustite .qpass datoteku</div>
            <div className="drop-sub">Sef će se pripremiti za unos Master lozinke</div>
          </div>
        </div>
      )}
    </div>
  );
}
