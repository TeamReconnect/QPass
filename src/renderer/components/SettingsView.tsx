import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { BackupDestination, BackupSendRecord, BackupStatus, QuickUnlockRekeyResult, SecuritySettings } from '../../shared/ipc.js';
import { evaluateMasterPassword, MASTER_PASSWORD_RULES } from '../../shared/password-policy.js';
import { parseTotpImportText, parseTotpQrContent, TotpImportError, type TotpAccount } from '../../shared/totp-import.js';
import { decodeQrFromBlob, imageFromClipboardData, readQrFromClipboard } from '../lib/qr.js';
import {
  canSubmitChangePassword,
  confirmationMismatch,
  hasConfiguredBackupDestinations,
} from '../lib/change-password.js';
import { translateChangePasswordError } from '../i18n.js';
import {
  QUICK_UNLOCK_DESC_KEY,
  QUICK_UNLOCK_TITLE_KEY,
  quickUnlockVariant,
} from '../lib/quick-unlock.js';
import { useI18n } from '../useI18n.js';
import { TotpImportModal } from './TotpImportModal.js';

interface Props {
  categories: string[];
  onChanged: () => void;
}

type Settings = SecuritySettings;

interface Bridge {
  enabled: boolean;
  port: number | null;
  token: string | null;
  preferredPort: number | null;
  approvedCount: number;
}

interface AutoTypeSettings {
  shortcut: string;
  autoEnter: boolean;
  status: 'registered' | 'taken' | 'error';
  message: string;
  presets: string[];
}

type BackupFields = BackupStatus['config'];
type Busy = BackupDestination | 'configure' | 'github-secret' | 'webdav-secret' | null;

const DEFAULTS: Settings = { autoLockMinutes: 5, clipboardClearSeconds: 20, lockOnSystemSleep: true };
const EMPTY_FIELDS: BackupFields = {
  localFolder: '',
  githubOwner: '',
  githubRepo: '',
  githubPath: '',
  webdavUrl: '',
  webdavUser: '',
};

const DESTINATION_LABEL: Record<BackupDestination, string> = {
  local: 'Lokalna cloud mapa',
  github: 'GitHub',
  webdav: 'WebDAV',
};

function formatTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('hr-HR');
}

function recordLine(record: BackupSendRecord | null | undefined): string {
  if (!record) return 'još nije obavljeno';
  return `${formatTime(record.at)} — ${record.ok ? 'USPJEH' : 'GREŠKA'}: ${record.message}`;
}

export function SettingsView({ categories, onChanged }: Props) {
  const { t, lang, errorText } = useI18n();
  const [s, setS] = useState<Settings>(DEFAULTS);
  const [newCategory, setNewCategory] = useState('');
  const [biometric, setBiometric] = useState<{ available: boolean; enabled: boolean; portable: boolean } | null>(null);
  const [platform, setPlatform] = useState('');
  const [bridge, setBridge] = useState<Bridge | null>(null);
  const [bridgePortDraft, setBridgePortDraft] = useState('');
  const [bridgeMsg, setBridgeMsg] = useState<string | null>(null);
  const [autoType, setAutoType] = useState<AutoTypeSettings | null>(null);
  const [shortcutDraft, setShortcutDraft] = useState('');
  const [saved, setSaved] = useState<string | null>(null);
  const [clipboardMsg, setClipboardMsg] = useState<string | null>(null);

  // --- Promjena master lozinke (N12) ---
  const [pwCurrent, setPwCurrent] = useState('');
  const [pwNext, setPwNext] = useState('');
  const [pwConfirm, setPwConfirm] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState(false);
  const [pwQuickUnlock, setPwQuickUnlock] = useState<QuickUnlockRekeyResult | null>(null);
  const [pwOldCopies, setPwOldCopies] = useState(false);
  const pwChecks = evaluateMasterPassword(pwNext);
  const pwFields = { current: pwCurrent, next: pwNext, confirm: pwConfirm };
  const pwCanSubmit = canSubmitChangePassword(pwFields);
  const pwMismatch = confirmationMismatch(pwFields);

  const [backup, setBackup] = useState<BackupStatus | null>(null);
  const [fields, setFields] = useState<BackupFields>(EMPTY_FIELDS);
  const [githubToken, setGithubToken] = useState('');
  const [webdavPassword, setWebdavPassword] = useState('');
  const [busy, setBusy] = useState<Busy>(null);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);

  // --- Skupni uvoz 2FA računa (Google Authenticator QR / Aegis / 2FAS / JSON / TXT) ---
  const [importAccounts, setImportAccounts] = useState<TotpAccount[] | null>(null);
  const [importSkipped, setImportSkipped] = useState(0);
  const [importBusy, setImportBusy] = useState(false);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [awaitingPaste, setAwaitingPaste] = useState(false);
  const qrFileRef = useRef<HTMLInputElement | null>(null);
  const dataFileRef = useRef<HTMLInputElement | null>(null);

  function openImport(accounts: TotpAccount[], skipped: number): void {
    if (accounts.length === 0) {
      setImportError(t('error.NO_ACCOUNTS'));
      return;
    }
    setImportAccounts(accounts);
    setImportSkipped(skipped);
    setImportError(null);
    setImportMsg(null);
  }

  async function handleImportQrBlob(blob: Blob): Promise<void> {
    setImportBusy(true);
    setImportError(null);
    setImportMsg(null);
    setAwaitingPaste(false);
    try {
      const text = await decodeQrFromBlob(blob);
      const parsed = parseTotpQrContent(text);
      openImport(parsed.accounts, parsed.skipped);
    } catch (err) {
      setImportError(errorText(err));
    } finally {
      setImportBusy(false);
    }
  }

  async function onImportQrFile(e: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await handleImportQrBlob(file);
  }

  async function onImportDataFile(e: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportBusy(true);
    setImportError(null);
    setImportMsg(null);
    try {
      if (file.size > 5 * 1024 * 1024) throw new TotpImportError('UNSUPPORTED_FILE');
      const text = await file.text();
      const parsed = parseTotpImportText(text, { filename: file.name });
      openImport(parsed.accounts, parsed.skipped);
    } catch (err) {
      setImportError(errorText(err));
    } finally {
      setImportBusy(false);
    }
  }

  async function pasteImportQr(): Promise<void> {
    setImportBusy(true);
    setImportError(null);
    setImportMsg(null);
    try {
      const text = await readQrFromClipboard();
      const parsed = parseTotpQrContent(text);
      openImport(parsed.accounts, parsed.skipped);
      setAwaitingPaste(false);
    } catch (err) {
      if (err instanceof TotpImportError && (err.code === 'NO_IMAGE_IN_CLIPBOARD' || err.code === 'CLIPBOARD_UNAVAILABLE')) {
        setAwaitingPaste(true);
      } else {
        setImportError(errorText(err));
      }
    } finally {
      setImportBusy(false);
    }
  }

  // Kad Clipboard API nije dostupan, čekamo Ctrl+V (paste događaj) sa slikom.
  useEffect(() => {
    if (!awaitingPaste) return;
    function onPaste(e: ClipboardEvent): void {
      const blob = imageFromClipboardData(e.clipboardData);
      if (!blob) return;
      e.preventDefault();
      void handleImportQrBlob(blob);
    }
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [awaitingPaste]);

  useEffect(() => {
    void window.qvault.settingsGet().then((r) => {
      if (r.ok) setS(r.data.settings);
    });
    void window.qvault.biometricAvailable().then((r) => r.ok && setBiometric(r.data));
    void window.qvault.appInfo().then((r) => r.ok && setPlatform(r.data.platform));
    void window.qvault.bridgeInfo().then((r) => {
      if (!r.ok) return;
      setBridge(r.data);
      setBridgePortDraft(r.data.preferredPort !== null ? String(r.data.preferredPort) : '');
    });
    void window.qvault.autotypeConfig().then((r) => {
      if (!r.ok) return;
      setAutoType(r.data);
      setShortcutDraft(r.data.shortcut);
    });
    void window.qvault.backupStatus().then((r) => {
      if (!r.ok) return;
      setBackup(r.data);
      setFields({ ...r.data.config });
    });
    const offAutoType = window.qvault.onAutoTypeStatus((info) => {
      setAutoType(info);
      setShortcutDraft((draft) => (draft.trim() ? draft : info.shortcut));
    });
    return () => offAutoType();
  }, []);

  async function saveSettings(patch: Partial<Settings>) {
    const r = await window.qvault.settingsUpdate(patch);
    // Autoritativne vrijednosti iz sefa (ne lokalna optimistična kopija).
    if (r.ok) setS(r.data.settings);
    setSaved(r.ok ? 'Spremljeno.' : r.error);
    setTimeout(() => setSaved(null), 2000);
  }

  // N4/N6: ručno brisanje međuspremnika (otkazuje timer u main procesu).
  async function clearClipboard(): Promise<void> {
    const r = await window.qvault.clipboardClear();
    setClipboardMsg(r.ok ? t('clipboard.cleared') : r.error);
    setTimeout(() => setClipboardMsg(null), 2500);
  }

  async function addCategory() {
    if (!newCategory.trim()) return;
    await window.qvault.categoryAdd(newCategory.trim());
    setNewCategory('');
    onChanged();
  }

  async function removeCategory(name: string) {
    await window.qvault.categoryRemove(name);
    onChanged();
  }

  async function toggleBiometric(enable: boolean) {
    const r = enable ? await window.qvault.biometricEnable() : await window.qvault.biometricDisable();
    if (r.ok) window.qvault.biometricAvailable().then((res) => res.ok && setBiometric(res.data));
  }

  async function changeMasterPassword(): Promise<void> {
    if (!pwCanSubmit || pwBusy) return;
    setPwBusy(true);
    setPwError(null);
    setPwSuccess(false);
    setPwQuickUnlock(null);
    setPwOldCopies(false);
    let r: Awaited<ReturnType<typeof window.qvault.vaultChangePassword>> | null = null;
    try {
      r = await window.qvault.vaultChangePassword(pwCurrent, pwNext);
    } catch {
      r = null;
    } finally {
      // Lozinke se ne zadržavaju u poljima nakon uspjeha ni nakon greške.
      setPwCurrent('');
      setPwNext('');
      setPwConfirm('');
      setPwBusy(false);
    }
    if (!r) {
      setPwError(translateChangePasswordError(lang, 'CHANGE_PASSWORD_FAILED'));
      return;
    }
    if (!r.ok) {
      setPwError(translateChangePasswordError(lang, r.error));
      return;
    }
    setPwSuccess(true);
    setPwQuickUnlock(r.data.quickUnlock);
    void window.qvault.biometricAvailable().then((res) => res.ok && setBiometric(res.data));
    const status = await window.qvault.backupStatus();
    if (status.ok) {
      setBackup(status.data);
      setPwOldCopies(hasConfiguredBackupDestinations(status.data.config));
    }
  }

  async function applyShortcut() {
    const shortcut = shortcutDraft.trim();
    if (!shortcut) return;
    const r = await window.qvault.autotypeConfigure({ shortcut });
    if (r.ok) {
      setAutoType(r.data);
      setSaved(r.data.status === 'registered' ? `Prečac ${r.data.shortcut} je aktivan.` : r.data.message);
    } else {
      setSaved(r.error);
    }
    setTimeout(() => setSaved(null), 3000);
  }

  async function toggleAutoEnter(autoEnter: boolean) {
    const r = await window.qvault.autotypeConfigure({ autoEnter });
    if (r.ok) {
      setAutoType(r.data);
    } else {
      setSaved(r.error);
      setTimeout(() => setSaved(null), 3000);
    }
  }

  async function copyBridgeValue(field: 'port' | 'token') {
    const value = field === 'port' ? String(bridge?.port ?? '') : (bridge?.token ?? '');
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setSaved(`${field === 'port' ? 'Port' : 'Token'} kopiran.`);
    } catch {
      setSaved('Odaberite vrijednost i kopirajte ručno.');
    }
    setTimeout(() => setSaved(null), 2500);
  }

  function applyBridgeInfo(info: Bridge): void {
    setBridge(info);
    setBridgePortDraft(info.preferredPort !== null ? String(info.preferredPort) : '');
  }

  async function rotateBridgeToken(): Promise<void> {
    const r = await window.qvault.bridgeRotateToken();
    if (r.ok) {
      applyBridgeInfo(r.data);
      setBridgeMsg(t('bridge.rotateDone'));
    } else {
      setBridgeMsg(r.error);
    }
  }

  async function saveBridgePort(): Promise<void> {
    const trimmed = bridgePortDraft.trim();
    let port: number | null = null;
    if (trimmed !== '') {
      const value = Number(trimmed);
      if (!Number.isInteger(value) || value < 1024 || value > 65535) {
        setBridgeMsg(t('bridge.portInvalid'));
        return;
      }
      port = value;
    }
    const r = await window.qvault.bridgeConfigure(port);
    if (r.ok) {
      applyBridgeInfo(r.data);
      setBridgeMsg(t('bridge.portSaved'));
    } else {
      setBridgeMsg(r.error);
    }
  }

  async function clearBridgeApprovals(): Promise<void> {
    const r = await window.qvault.bridgeClearApprovals();
    if (r.ok) {
      applyBridgeInfo(r.data);
      setBridgeMsg(t('bridge.approvalsCleared'));
    } else {
      setBridgeMsg(r.error);
    }
  }

  // ---------- Ručni cloud backup ----------
  function setField(key: keyof BackupFields, value: string): void {
    setFields((prev) => ({ ...prev, [key]: value }));
  }

  function buildConfig(): Record<string, string | undefined> {
    const v: BackupFields = {
      localFolder: fields.localFolder.trim(),
      githubOwner: fields.githubOwner.trim(),
      githubRepo: fields.githubRepo.trim(),
      githubPath: fields.githubPath.trim(),
      webdavUrl: fields.webdavUrl.trim(),
      webdavUser: fields.webdavUser.trim(),
    };
    return {
      localFolder: v.localFolder || undefined,
      githubOwner: v.githubOwner || undefined,
      githubRepo: v.githubRepo || undefined,
      githubPath: v.githubPath || undefined,
      webdavUrl: v.webdavUrl || undefined,
      webdavUser: v.webdavUser || undefined,
    };
  }

  async function refreshBackup(): Promise<void> {
    const r = await window.qvault.backupStatus();
    if (r.ok) {
      setBackup(r.data);
      setFields({ ...r.data.config });
    }
  }

  async function saveDestinations(): Promise<void> {
    setBusy('configure');
    const r = await window.qvault.backupConfigure(buildConfig());
    setBusy(null);
    if (r.ok) {
      setBackup(r.data);
      setBackupMsg('Odredišta spremljena.');
    } else {
      setBackupMsg(r.error);
    }
  }

  async function pickFolder(): Promise<void> {
    setBusy('configure');
    const r = await window.qvault.backupPickFolder();
    if (!r.ok) {
      setBackupMsg(r.error);
      setBusy(null);
      return;
    }
    if (r.data.filePath) {
      setField('localFolder', r.data.filePath);
      const savedCfg = await window.qvault.backupConfigure({ ...buildConfig(), localFolder: r.data.filePath });
      if (savedCfg.ok) setBackup(savedCfg.data);
      else setBackupMsg(savedCfg.error);
    }
    setBusy(null);
  }

  async function saveSecret(kind: 'github' | 'webdav'): Promise<void> {
    const value = kind === 'github' ? githubToken : webdavPassword;
    if (!value) return;
    setBusy(kind === 'github' ? 'github-secret' : 'webdav-secret');
    const r = await window.qvault.backupSaveSecret(kind, value);
    if (kind === 'github') setGithubToken('');
    else setWebdavPassword('');
    setBusy(null);
    if (!r.ok) {
      setBackupMsg(r.error);
      return;
    }
    setBackupMsg(
      kind === 'github'
        ? r.data.persisted
          ? 'GitHub token spremljen u OS sigurnosni spremnik.'
          : 'GitHub token aktivan samo u ovoj sesiji (Portable mod).'
        : r.data.persisted
          ? 'WebDAV lozinka spremljena u OS sigurnosni spremnik.'
          : 'WebDAV lozinka aktivna samo u ovoj sesiji (Portable mod).',
    );
    await refreshBackup();
  }

  async function sendNow(destination: BackupDestination): Promise<void> {
    setBackupMsg(null);
    setBusy(destination);
    const cfg = await window.qvault.backupConfigure(buildConfig());
    if (!cfg.ok) {
      setBackupMsg(cfg.error);
      setBusy(null);
      return;
    }
    const r = await window.qvault.backupSend(destination);
    setBusy(null);
    setBackupMsg(
      r.ok
        ? `${DESTINATION_LABEL[destination]}: ${r.data.message} (${formatTime(r.data.at)})`
        : `${DESTINATION_LABEL[destination]}: ${r.error}`,
    );
    await refreshBackup();
  }

  return (
    <div className="content">
      <div className="form" style={{ maxWidth: 640 }}>
        <h2 style={{ fontSize: 18 }}>Postavke</h2>

        <label>
          Auto-lock (minute neaktivnosti)
          <input
            type="number"
            min={1}
            max={240}
            value={s.autoLockMinutes}
            onChange={(e) => saveSettings({ autoLockMinutes: Number(e.target.value) })}
          />
        </label>
        <label>
          Brisanje clipboarda (sekunde, 10–120)
          <input
            type="number"
            min={10}
            max={120}
            value={s.clipboardClearSeconds}
            onChange={(e) => saveSettings({ clipboardClearSeconds: Number(e.target.value) })}
          />
        </label>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button type="button" className="btn small" onClick={() => void clearClipboard()}>
            {t('clipboard.clearManual')}
          </button>
          {clipboardMsg && <span className="meta">{clipboardMsg}</span>}
        </div>
        <label style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <input type="checkbox" checked={s.lockOnSystemSleep} onChange={(e) => saveSettings({ lockOnSystemSleep: e.target.checked })} style={{ width: 16 }} />
          Zaključaj na sleep / zaključavanje ekrana
        </label>

        <h2 style={{ fontSize: 18, marginTop: 12 }}>{t(QUICK_UNLOCK_TITLE_KEY[quickUnlockVariant(platform)])}</h2>
        <div className="meta" style={{ color: 'var(--warn)' }}>
          {t(QUICK_UNLOCK_DESC_KEY[quickUnlockVariant(platform)])}
        </div>
        {biometric?.portable ? (
          <div className="meta" style={{ color: 'var(--warn)' }}>
            {t('quickUnlock.portable')}
          </div>
        ) : biometric?.available ? (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span className={`badge ${biometric.enabled ? 'ok' : ''}`}>
              {t(biometric.enabled ? 'quickUnlock.enabled' : 'quickUnlock.disabled')}
            </span>
            <button className="btn small" onClick={() => toggleBiometric(!biometric.enabled)}>
              {t(biometric.enabled ? 'quickUnlock.disable' : 'quickUnlock.enable')}
            </button>
          </div>
        ) : (
          <div className="meta" style={{ color: 'var(--muted)' }}>{t('quickUnlock.unavailable')}</div>
        )}

        <h2 style={{ fontSize: 18, marginTop: 12 }}>{t('changePassword.title')}</h2>
        <div className="meta" style={{ color: 'var(--muted)' }}>
          {t('changePassword.desc')}
        </div>
        <form
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            void changeMasterPassword();
          }}
        >
          <label>
            {t('changePassword.current')}
            <input
              type="password"
              autoComplete="off"
              value={pwCurrent}
              onChange={(e) => setPwCurrent(e.target.value)}
              disabled={pwBusy}
            />
          </label>
          <label>
            {t('changePassword.new')}
            <input
              type="password"
              autoComplete="off"
              value={pwNext}
              onChange={(e) => setPwNext(e.target.value)}
              disabled={pwBusy}
            />
          </label>
          <div className="password-rules" aria-label={t('changePassword.rulesLabel')}>
            {MASTER_PASSWORD_RULES.map((rule) => {
              const met = pwChecks[rule.key];
              const label = t(`changePassword.rule.${rule.key}`);
              return (
                <div
                  key={rule.key}
                  className={`password-rule${met ? ' met' : ' unmet'}${pwNext ? ' typed' : ''}`}
                  aria-label={`${label}: ${met ? t('changePassword.ruleMet') : t('changePassword.ruleUnmet')}`}
                >
                  <span className="rule-icon" aria-hidden="true">{met ? '✓' : '○'}</span>
                  <span>{label}</span>
                </div>
              );
            })}
          </div>
          <label>
            {t('changePassword.confirm')}
            <input
              type="password"
              autoComplete="off"
              value={pwConfirm}
              onChange={(e) => setPwConfirm(e.target.value)}
              disabled={pwBusy}
            />
          </label>
          {pwMismatch && (
            <div className="meta" style={{ color: 'var(--warn)' }}>
              {t('changePassword.mismatch')}
            </div>
          )}
          {pwError && (
            <div style={{ color: 'var(--danger)', fontSize: 12 }} role="alert">
              {pwError}
            </div>
          )}
          {pwSuccess && (
            <div style={{ color: 'var(--accent-2)', fontSize: 12 }} role="status">
              {t('changePassword.success')}
            </div>
          )}
          {pwQuickUnlock === 'resealed' && (
            <div style={{ color: 'var(--accent-2)', fontSize: 12 }}>
              {t('changePassword.quickUnlockResealed')}
            </div>
          )}
          {pwQuickUnlock === 'disabled' && (
            <div style={{ color: 'var(--warn)', fontSize: 12 }} role="alert">
              {t('changePassword.quickUnlockDisabled')}
            </div>
          )}
          {pwOldCopies && (
            <div style={{ color: 'var(--warn)', fontSize: 12 }}>
              {t('changePassword.oldCopiesWarning')}
            </div>
          )}
          <button className="btn primary" type="submit" disabled={pwBusy || !pwCanSubmit}>
            {pwBusy ? (
              <>
                <span className="spinner" aria-hidden="true" /> {t('changePassword.busy')}
              </>
            ) : (
              t('changePassword.submit')
            )}
          </button>
        </form>

        <h2 style={{ fontSize: 18, marginTop: 12 }}>Ručni Cloud Backup</h2>
        <div className="badge-row">
          <span className="badge crypto">Post-kvantno šifrirano prije slanja</span>
        </div>
        <div className="meta" style={{ color: 'var(--muted)' }}>
          Backup se šalje SAMO kada pritisnete odgovarajući gumb. Nema pozadinske ni automatske sinkronizacije —
          ni pri spremanju sefa. Šalje se postojeća šifrirana <code>.qpass</code> datoteka.
        </div>
        {backup?.portable && (
          <div className="meta" style={{ color: 'var(--warn)' }}>
            Portable mod: token i lozinka čuvaju se samo u memoriji tijekom sesije — ne zapisuju se na disk.
          </div>
        )}

        <div className="meta" style={{ color: backup?.lastSend?.ok ? 'var(--accent-2)' : 'var(--muted)' }}>
          <span className={`badge ${backup?.lastSend?.ok ? 'ok' : ''}`}>
            {backup?.lastSend ? (backup.lastSend.ok ? 'Zadnje slanje: USPJEH' : 'Zadnje slanje: GREŠKA') : 'Nema slanja'}
          </span>{' '}
          {recordLine(backup?.lastSend)}
        </div>
        {backup && (
          <div className="meta" style={{ color: 'var(--muted)' }}>
            {(['local', 'github', 'webdav'] as BackupDestination[]).map((d) => (
              <div key={d}>
                <strong>{DESTINATION_LABEL[d]}:</strong> {recordLine(backup.lastSends[d])}
              </div>
            ))}
          </div>
        )}

        <h3 style={{ fontSize: 14, marginBottom: 0 }}>A) Lokalna Cloud mapa</h3>
        <div className="meta" style={{ color: 'var(--muted)' }}>
          Google Drive, OneDrive, Dropbox ili NAS mapa. Datoteka: <code>qpass-backup-YYYY-MM-DD-HHmm.qpass</code>.
        </div>
        <label>
          Ciljna mapa
          <div style={{ display: 'flex', gap: 8 }}>
            <input value={fields.localFolder} onChange={(e) => setField('localFolder', e.target.value)} placeholder="C:\Users\...\Google Drive\QPass" />
            <button className="btn small" onClick={() => void pickFolder()} disabled={busy !== null}>
              {busy === 'configure' ? <span className="spinner" aria-hidden="true" /> : 'Odaberi mapu'}
            </button>
          </div>
        </label>
        <button className="btn" onClick={() => void sendNow('local')} disabled={busy !== null}>
          {busy === 'local' ? <span className="spinner" aria-hidden="true" /> : 'Pošalji u mapu sada'}
        </button>

        <h3 style={{ fontSize: 14, marginBottom: 0 }}>B) GitHub privatni repozitorij</h3>
        <div className="meta" style={{ color: 'var(--muted)' }}>
          Službeni GitHub Contents API. Token se nikad ne ispisuje ni ne vraća sučelju.
        </div>
        <div className="meta" style={{ color: 'var(--warn)' }}>
          {t('backup.githubHistoryWarning')}
        </div>
        <div className="row">
          <label>
            Owner
            <input value={fields.githubOwner} onChange={(e) => setField('githubOwner', e.target.value)} placeholder="reconnect-dev" />
          </label>
          <label>
            Repo
            <input value={fields.githubRepo} onChange={(e) => setField('githubRepo', e.target.value)} placeholder="qpass-vault-backup" />
          </label>
        </div>
        <label>
          Putanja datoteke u repozitoriju
          <input value={fields.githubPath} onChange={(e) => setField('githubPath', e.target.value)} placeholder="backups/vault.qpass" />
        </label>
        <label>
          GitHub Personal Access Token {backup?.secrets.github ? '(spremljen)' : ''}
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="password"
              value={githubToken}
              onChange={(e) => setGithubToken(e.target.value)}
              placeholder={backup?.secrets.github ? 'Ostavite prazno za zadržavanje' : 'ghp_…'}
            />
            <button className="btn small" onClick={() => void saveSecret('github')} disabled={!githubToken || busy !== null}>
              {busy === 'github-secret' ? <span className="spinner" aria-hidden="true" /> : 'Spremi token'}
            </button>
          </div>
        </label>
        <button className="btn" onClick={() => void sendNow('github')} disabled={busy !== null}>
          {busy === 'github' ? <span className="spinner" aria-hidden="true" /> : 'Pošalji na GitHub'}
        </button>

        <h3 style={{ fontSize: 14, marginBottom: 0 }}>C) Proizvoljni Cloud / WebDAV</h3>
        <label>
          WebDAV URL
          <input value={fields.webdavUrl} onChange={(e) => setField('webdavUrl', e.target.value)} placeholder="https://dav.example.com/qpass/vault.qpass" />
        </label>
        <label>
          Korisničko ime
          <input value={fields.webdavUser} onChange={(e) => setField('webdavUser', e.target.value)} />
        </label>
        <label>
          Lozinka {backup?.secrets.webdav ? '(spremljena)' : ''}
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="password"
              value={webdavPassword}
              onChange={(e) => setWebdavPassword(e.target.value)}
              placeholder={backup?.secrets.webdav ? 'Ostavite prazno za zadržavanje' : 'Lozinka'}
            />
            <button className="btn small" onClick={() => void saveSecret('webdav')} disabled={!webdavPassword || busy !== null}>
              {busy === 'webdav-secret' ? <span className="spinner" aria-hidden="true" /> : 'Spremi lozinku'}
            </button>
          </div>
        </label>
        <button className="btn" onClick={() => void sendNow('webdav')} disabled={busy !== null}>
          {busy === 'webdav' ? <span className="spinner" aria-hidden="true" /> : 'Pošalji na WebDAV'}
        </button>

        <button className="btn small" onClick={() => void saveDestinations()} disabled={busy !== null}>
          {busy === 'configure' ? <span className="spinner" aria-hidden="true" /> : 'Spremi odredišta'}
        </button>
        {backupMsg && <div style={{ color: 'var(--accent-2)', fontSize: 12 }}>{backupMsg}</div>}

        <h2 style={{ fontSize: 18, marginTop: 12 }}>Global Auto-Type</h2>
        {autoType ? (
          <>
            <div className="meta" style={{ color: 'var(--muted)' }}>
              Prečac pokreće upis u aktivnom prozoru: korisničko ime → Tab → lozinka
              {autoType.autoEnter ? ' → Enter' : ' (bez Entera)'}.
            </div>
            <label>
              Globalni prečac (odaberite predloženi ili unesite vlastiti)
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  list="qpass-autotype-presets"
                  value={shortcutDraft}
                  onChange={(e) => setShortcutDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') void applyShortcut(); }}
                  placeholder="Ctrl+Alt+A"
                />
                <datalist id="qpass-autotype-presets">
                  {autoType.presets.map((preset) => <option key={preset} value={preset} />)}
                </datalist>
                <button className="btn small" onClick={() => void applyShortcut()}>
                  Primijeni
                </button>
              </div>
            </label>
            <div className="meta" style={{ color: autoType.status === 'registered' ? 'var(--accent-2)' : 'var(--warn)' }}>
              <span className={`badge ${autoType.status === 'registered' ? 'ok' : ''}`}>
                {autoType.status === 'registered' ? 'Aktivan' : autoType.status === 'taken' ? 'Zauzet' : 'Greška'}
              </span>{' '}
              {autoType.message}
            </div>
            <label style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <input
                type="checkbox"
                checked={autoType.autoEnter}
                onChange={(e) => void toggleAutoEnter(e.target.checked)}
                style={{ width: 16 }}
              />
              Automatski pritisni Enter nakon lozinke
            </label>
          </>
        ) : (
          <div className="meta" style={{ color: 'var(--muted)' }}>Učitavanje postavki Auto-Typea…</div>
        )}

        <h2 style={{ fontSize: 18, marginTop: 12 }}>Browser ekstenzija</h2>
        {bridge?.enabled && bridge.port && bridge.token ? (
          <>
            <div className="meta" style={{ color: 'var(--muted)' }}>
              Lokalni most sluša na 127.0.0.1. Unesite port i token u QPass Bridge popupu ekstenzije.
            </div>
            <label>
              Port mosta
              <input readOnly value={bridge.port} />
            </label>
            <label>
              Token mosta
              <input readOnly value={bridge.token} />
            </label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn small" onClick={() => copyBridgeValue('port')}>
                Kopiraj port
              </button>
              <button className="btn small" onClick={() => copyBridgeValue('token')}>
                Kopiraj token
              </button>
              <button className="btn small" onClick={() => void rotateBridgeToken()}>
                {t('bridge.rotateToken')}
              </button>
            </div>
            <label>
              {t('bridge.portLabel')}
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  inputMode="numeric"
                  value={bridgePortDraft}
                  onChange={(e) => setBridgePortDraft(e.target.value)}
                  placeholder="47821"
                />
                <button className="btn small" onClick={() => void saveBridgePort()}>
                  {t('bridge.savePort')}
                </button>
              </div>
            </label>
            <div className="meta" style={{ color: 'var(--muted)' }}>
              {t('bridge.portHint')}
            </div>
            {bridge.approvedCount > 0 && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <span className="meta" style={{ color: 'var(--muted)' }}>
                  {t('bridge.approvalsCount', { count: bridge.approvedCount })}
                </span>
                <button className="btn small" onClick={() => void clearBridgeApprovals()}>
                  {t('bridge.clearApprovals')}
                </button>
              </div>
            )}
            {bridgeMsg && <div style={{ color: 'var(--accent-2)', fontSize: 12 }}>{bridgeMsg}</div>}
          </>
        ) : (
          <div className="meta" style={{ color: 'var(--warn)' }}>
            {t('bridge.notRunning')}
          </div>
        )}

        <h2 style={{ fontSize: 18, marginTop: 12 }}>Kategorije</h2>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {categories.map((c) => (
            <span key={c} className="badge" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
              {c}
              <button className="btn small danger" style={{ padding: '0 6px', border: 'none' }} onClick={() => removeCategory(c)}>
                ×
              </button>
            </span>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="Nova kategorija" className="search" style={{ maxWidth: 260 }} />
          <button className="btn" onClick={addCategory}>
            Dodaj
          </button>
        </div>

        <h2 style={{ fontSize: 18, marginTop: 12 }}>{t('import.title')}</h2>
        <div className="meta" style={{ color: 'var(--muted)' }}>
          {t('import.desc')}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            className="btn small"
            type="button"
            onClick={() => qrFileRef.current?.click()}
            disabled={importBusy}
          >
            {t('import.loadQr')}
          </button>
          <button className="btn small" type="button" onClick={() => void pasteImportQr()} disabled={importBusy}>
            {t('import.pasteQr')}
          </button>
          <button
            className="btn small"
            type="button"
            onClick={() => dataFileRef.current?.click()}
            disabled={importBusy}
          >
            {t('import.loadFile')}
          </button>
          <input
            ref={qrFileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            style={{ display: 'none' }}
            onChange={(e) => void onImportQrFile(e)}
          />
          <input
            ref={dataFileRef}
            type="file"
            accept=".json,.txt,.2fas,application/json,text/plain"
            style={{ display: 'none' }}
            onChange={(e) => void onImportDataFile(e)}
          />
        </div>
        {importBusy && <div className="totp-qr-info">{t('import.loading')}</div>}
        {awaitingPaste && <div className="totp-qr-info">{t('import.awaitingPaste')}</div>}
        {importError && <div className="totp-qr-error">{importError}</div>}
        {importMsg && <div className="totp-qr-ok">{importMsg}</div>}

        {saved && <div style={{ color: 'var(--accent-2)', fontSize: 12 }}>{saved}</div>}
      </div>
      {importAccounts && (
        <TotpImportModal
          accounts={importAccounts}
          skipped={importSkipped}
          category={categories[0] ?? 'Općenito'}
          onClose={() => setImportAccounts(null)}
          onImported={onChanged}
        />
      )}
    </div>
  );
}
