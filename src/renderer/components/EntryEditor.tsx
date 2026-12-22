import { useEffect, useRef, useState, type ChangeEvent, type ClipboardEvent as ReactClipboardEvent } from 'react';
import type { VaultEntryLite } from '../types.js';
import { parseTotpQrContent, TotpImportError, type TotpAccount } from '../../shared/totp-import.js';
import { decodeQrFromBlob, decodeQrFromFile, imageFromClipboardData, readQrFromClipboard } from '../lib/qr.js';
import { useI18n } from '../useI18n.js';
import { buildEntryPayload } from '../lib/entry-payload.js';
import { INITIAL_PASSWORD_VISIBLE, reducePasswordVisibility } from '../lib/password-visibility.js';
import { cutSelection, decideClipboardAction, selectedText } from '../lib/clipboard-field.js';
import { TotpImportModal } from './TotpImportModal.js';

interface Props {
  entry: VaultEntryLite | null;
  categories: string[];
  /** Kategorija koja je trenutno odabrana kao filtar u sefu (zadana za novi zapis). */
  defaultCategory?: string;
  onClose: () => void;
  onSaved: (savedCategory?: string) => void;
}

export function EntryEditor({ entry, categories, defaultCategory, onClose, onSaved }: Props) {
  const { t, errorText } = useI18n();
  const [title, setTitle] = useState(entry?.title ?? '');
  const [url, setUrl] = useState(entry?.url ?? '');
  const [username, setUsername] = useState(entry?.username ?? '');
  const [password, setPassword] = useState('');
  // N14: prikaz lozinke je lokalno stanje forme (ne sprema se nigdje), po defaultu skriveno.
  const [showPassword, setShowPassword] = useState(INITIAL_PASSWORD_VISIBLE);
  const [notes, setNotes] = useState(entry?.notes ?? '');
  const [totpSecret, setTotpSecret] = useState('');
  const [totpTouched, setTotpTouched] = useState(false);
  const [category, setCategory] = useState(entry?.category ?? defaultCategory ?? categories[0] ?? 'Općenito');
  const [favorite, setFavorite] = useState(entry?.favorite ?? false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // TOTP tajna se ne dobiva kroz entry:list — dohvaća se izričito kroz entry:get pri otvaranju editora.
  const [loading, setLoading] = useState(Boolean(entry));
  const [loadError, setLoadError] = useState<string | null>(null);
  // Označava da su tajne izbrisane (lock/close) pa se zakasnjeli entry:get odgovor ignorira.
  const wipedRef = useRef(false);

  useEffect(() => {
    wipedRef.current = false;
    if (!entry) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    void window.qvault.entryGet(entry.id).then((r) => {
      if (cancelled || wipedRef.current) return;
      if (!r.ok) {
        // Neuspjeli dohvat: forma se ne prikazuje i spremanje je blokirano da se tajna ne bi prepisala.
        setLoadError(r.error);
        setLoading(false);
        return;
      }
      const e = r.data.entry as {
        title: string; url: string; username: string; notes: string; totpSecret: string | null;
        category: string; favorite: boolean; password: string;
      };
      setTitle(e.title);
      setUrl(e.url);
      setUsername(e.username);
      // Spremljena lozinka se učitava maskirana; "Prikaži lozinku" je otkriva.
      setPassword(e.password ?? '');
      setNotes(e.notes);
      setTotpSecret(e.totpSecret ?? '');
      setCategory(e.category);
      setFavorite(e.favorite);
      setTotpTouched(false);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [entry]);

  // N14: sakrij lozinku na zaključavanje sefa i gubitak fokusa prozora.
  useEffect(() => {
    const offLock = window.qvault.onLocked(() => {
      wipedRef.current = true;
      wipeSecrets();
      setShowPassword((v) => reducePasswordVisibility(v, 'lock'));
    });
    const onBlur = () => {
      setShowPassword((v) => reducePasswordVisibility(v, 'blur'));
    };
    window.addEventListener('blur', onBlur);
    return () => {
      offLock();
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  function hideAndClose(): void {
    wipeSecrets();
    setShowPassword((v) => reducePasswordVisibility(v, 'close'));
    onClose();
  }

  // --- TOTP QR uvoz (lokalno dekodiranje u memoriji) ---
  const [qrBusy, setQrBusy] = useState(false);
  const [qrMsg, setQrMsg] = useState<string | null>(null);
  const [qrHint, setQrHint] = useState<string | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);
  const [importAccounts, setImportAccounts] = useState<TotpAccount[] | null>(null);
  const [importSkipped, setImportSkipped] = useState(0);
  const qrFileRef = useRef<HTMLInputElement | null>(null);

  // Skraćuje vrijeme držanja tajni u React stateu (stringove u JS-u nije moguće pouzdano obrisati).
  function wipeSecrets(): void {
    setPassword('');
    setTotpSecret('');
    setTotpTouched(false);
    setImportAccounts(null);
    setImportSkipped(0);
  }

  function applyQrText(text: string): void {
    const trimmed = text.trim();
    const parsed = parseTotpQrContent(trimmed);
    if (trimmed.toLowerCase().startsWith('otpauth-migration://')) {
      // Grupni Google Authenticator izvoz -> modal za skupni uvoz.
      setImportAccounts(parsed.accounts);
      setImportSkipped(parsed.skipped);
      setQrMsg(null);
      setQrHint(null);
      setQrError(null);
      return;
    }
    const account = parsed.accounts[0];
    if (!account) throw new TotpImportError('NO_ACCOUNTS');
    setTotpSecret(account.secret);
    setTotpTouched(true);
    setTitle((prev) => (prev.trim() ? prev : (account.issuer || account.account || account.title || '2FA').slice(0, 256)));
    setUsername((prev) => (prev.trim() ? prev : account.account.slice(0, 512)));
    setQrMsg(t('entry.qrFilled'));
    setQrHint(null);
    setQrError(null);
  }

  async function handleImageBlob(blob: Blob): Promise<void> {
    setQrBusy(true);
    setQrError(null);
    setQrMsg(null);
    setQrHint(null);
    try {
      const text = await decodeQrFromBlob(blob);
      applyQrText(text);
    } catch (err) {
      setQrError(errorText(err));
    } finally {
      setQrBusy(false);
    }
  }

  const pasteHandlerRef = useRef<(blob: Blob) => void>(() => {});
  pasteHandlerRef.current = (blob: Blob) => {
    void handleImageBlob(blob);
  };

  // Ctrl+V bilo gdje u otvorenom editoru (npr. Win+Shift+S snimka QR koda).
  useEffect(() => {
    function onPaste(e: ClipboardEvent): void {
      const blob = imageFromClipboardData(e.clipboardData);
      if (!blob) return;
      e.preventDefault();
      pasteHandlerRef.current(blob);
    }
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  async function onQrFileChange(e: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setQrBusy(true);
    setQrError(null);
    setQrMsg(null);
    setQrHint(null);
    try {
      const text = await decodeQrFromFile(file);
      applyQrText(text);
    } catch (err) {
      setQrError(errorText(err));
    } finally {
      setQrBusy(false);
    }
  }

  async function pasteQr(): Promise<void> {
    setQrBusy(true);
    setQrError(null);
    setQrMsg(null);
    setQrHint(null);
    try {
      const text = await readQrFromClipboard();
      applyQrText(text);
    } catch (err) {
      if (err instanceof TotpImportError && (err.code === 'NO_IMAGE_IN_CLIPBOARD' || err.code === 'CLIPBOARD_UNAVAILABLE')) {
        setQrHint(t('entry.pasteHint'));
      } else {
        setQrError(errorText(err));
      }
    } finally {
      setQrBusy(false);
    }
  }

  async function generate() {
    const r = await window.qvault.generatePassword({});
    if (r.ok) {
      setPassword(r.data.password);
      // Generirana lozinka se odmah prikaže.
      setShowPassword((v) => reducePasswordVisibility(v, 'generate'));
    }
  }

  // N16: kopiranje/izrezivanje iz polja lozinke nikad ne smije ići nativnim putem.
  // Maskirana lozinka: blokirano (Chromium ionako blokira). Prikazana lozinka:
  // kroz clipboardGuard (hash, auto-brisanje, Win+V izuzeće, brisanje na lock).
  function handlePasswordCopy(e: ReactClipboardEvent<HTMLInputElement>): void {
    const action = decideClipboardAction('password', showPassword);
    e.preventDefault();
    if (action !== 'guard') return;
    const input = e.currentTarget;
    const text = selectedText(input.value, input.selectionStart, input.selectionEnd);
    if (!text) return;
    void window.qvault.clipboardCopyText(text);
  }

  function handlePasswordCut(e: ReactClipboardEvent<HTMLInputElement>): void {
    const action = decideClipboardAction('password', showPassword);
    e.preventDefault();
    if (action !== 'guard') return;
    const input = e.currentTarget;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const text = selectedText(input.value, start, end);
    if (!text) return;
    void window.qvault.clipboardCopyText(text);
    setPassword((prev) => cutSelection(prev, start, end));
  }

  async function save() {
    if (entry && (loading || loadError)) return;
    if (!title.trim()) {
      setError('Naslov je obavezan.');
      return;
    }
    setBusy(true);
    setError(null);
    const values = { title, url, username, password, notes, totpSecret, category, favorite };
    const r = entry
      ? await window.qvault.entryUpdate(entry.id, buildEntryPayload(true, values, { totpTouched }))
      : await window.qvault.entryAdd(buildEntryPayload(false, values));
    setBusy(false);
    if (r.ok) {
      onSaved(category);
      hideAndClose();
    } else {
      setError(r.error);
    }
  }

  if (loading || loadError) {
    return (
      <div data-entry-editor="true" className="content" style={{ position: 'fixed', inset: 0, background: 'rgba(5,8,12,0.85)', zIndex: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="form" style={{ background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: 24, maxWidth: 420 }}>
          <h2 style={{ fontSize: 18 }}>Uredi zapis</h2>
          {loading ? (
            <div>Učitavanje zapisa…</div>
          ) : (
            <>
              <div className="error" style={{ color: 'var(--danger)', fontSize: 13 }}>
                Zapis nije moguće učitati: {loadError}
              </div>
              <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
                <button className="btn" onClick={hideAndClose}>
                  Odustani
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div data-entry-editor="true" className="content" style={{ position: 'fixed', inset: 0, background: 'rgba(5,8,12,0.85)', zIndex: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="form entry-editor" style={{ background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: 24 }}>
        <h2 style={{ fontSize: 18 }}>{entry ? 'Uredi zapis' : 'Novi zapis'}</h2>
        <label>
          Naslov *
          <input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
        </label>
        <label>
          URL
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
        </label>
        <label>
          Korisničko ime
          <input value={username} onChange={(e) => setUsername(e.target.value)} />
        </label>
        <label>
          Lozinka
          <input
            className="password-input"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onCopy={handlePasswordCopy}
            onCut={handlePasswordCut}
            placeholder={entry ? '(zadrži postojeću ako je prazno)' : ''}
          />
          <div className="password-actions">
            <button
              className="btn small"
              type="button"
              onClick={() => setShowPassword((v) => reducePasswordVisibility(v, 'toggle'))}
              aria-label={t(showPassword ? 'entry.hidePassword' : 'entry.showPassword')}
              title={t(showPassword ? 'entry.hidePassword' : 'entry.showPassword')}
              aria-pressed={showPassword}
            >
              {t(showPassword ? 'entry.hidePassword' : 'entry.showPassword')}
            </button>
            <button className="btn" onClick={generate} type="button">
              Generiraj
            </button>
          </div>
        </label>
        <label>
          Bilješke
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
        <div className="row">
          <label>
            TOTP tajna (Base32)
            <input
              value={totpSecret}
              onChange={(e) => {
                setTotpSecret(e.target.value);
                setTotpTouched(true);
              }}
              placeholder="JBSWY3DPEHPK3PXP"
            />
            <div className="totp-qr-actions">
              <button
                type="button"
                className="btn small"
                onClick={() => qrFileRef.current?.click()}
                disabled={qrBusy}
              >
                {t('entry.loadQr')}
              </button>
              <button type="button" className="btn small" onClick={() => void pasteQr()} disabled={qrBusy}>
                {t('entry.pasteQr')}
              </button>
              <input
                ref={qrFileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                style={{ display: 'none' }}
                onChange={(e) => void onQrFileChange(e)}
              />
            </div>
            {qrBusy && <div className="totp-qr-info">{t('entry.qrReading')}</div>}
            {qrMsg && <div className="totp-qr-ok">{qrMsg}</div>}
            {qrHint && <div className="totp-qr-info">{qrHint}</div>}
            {qrError && <div className="totp-qr-error">{qrError}</div>}
          </label>
          <label>
            Kategorija
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <input type="checkbox" checked={favorite} onChange={(e) => setFavorite(e.target.checked)} style={{ width: 16 }} />
          Omiljen
        </label>
        <div className="error" style={{ color: 'var(--danger)', fontSize: 12, minHeight: 16 }}>
          {error}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn primary" onClick={save} disabled={busy}>
            Spremi
          </button>
          <button className="btn" onClick={hideAndClose}>
            Odustani
          </button>
        </div>
      </div>
      {importAccounts && (
        <TotpImportModal
          accounts={importAccounts}
          skipped={importSkipped}
          category={category}
          onClose={() => setImportAccounts(null)}
          onImported={onSaved}
        />
      )}
    </div>
  );
}
