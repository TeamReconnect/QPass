import { useEffect, useState } from 'react';
import type { BackupDestination, BackupStatus } from '../../shared/ipc.js';

/**
 * SyncModal — kompatibilni modal za ručni backup.
 * Sama konfiguracija odredišta i tajni nalazi se u SettingsView;
 * ovdje su samo izričiti gumbi za slanje i prikaz zadnjeg statusa.
 */
interface Props {
  open: boolean;
  onClose: () => void;
  onSynced?: () => void;
}

const LABEL: Record<BackupDestination, string> = {
  local: 'Pošalji u mapu sada',
  github: 'Pošalji na GitHub',
  webdav: 'Pošalji na WebDAV',
};

function formatTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('hr-HR');
}

export function SyncModal({ open, onClose, onSynced }: Props) {
  const [status, setStatus] = useState<BackupStatus | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState<BackupDestination | null>(null);

  useEffect(() => {
    if (!open) return;
    void window.qvault.backupStatus().then((r) => r.ok && setStatus(r.data));
  }, [open]);

  async function sendNow(destination: BackupDestination) {
    setBusy(destination);
    const r = await window.qvault.backupSend(destination);
    setBusy(null);
    setMsg(r.ok ? `${LABEL[destination]}: ${r.data.message}` : r.error);
    if (r.ok) onSynced?.();
    const st = await window.qvault.backupStatus();
    if (st.ok) setStatus(st.data);
  }

  if (!open) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
      }}
      onClick={onClose}
    >
      <div
        className="form"
        style={{ background: 'var(--panel)', padding: 20, borderRadius: 10, minWidth: 420, border: '1px solid var(--line)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 style={{ fontSize: 16, margin: 0 }}>Ručni Cloud Backup</h2>
        <div className="badge-row">
          <span className="badge crypto">Post-kvantno šifrirano prije slanja</span>
        </div>
        <div className="meta" style={{ color: 'var(--muted)', fontSize: 12 }}>
          Prijenos kreće samo pritiskom gumba — nema automatske sinkronizacije.
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {(['local', 'github', 'webdav'] as BackupDestination[]).map((d) => (
            <button key={d} className="btn" onClick={() => void sendNow(d)} disabled={busy !== null}>
              {busy === d ? <span className="spinner" aria-hidden="true" /> : LABEL[d]}
            </button>
          ))}
          <button className="btn" onClick={onClose} disabled={busy !== null}>
            Zatvori
          </button>
        </div>

        {status?.lastSend && (
          <div className="meta" style={{ color: status.lastSend.ok ? 'var(--accent-2)' : 'var(--warn)', fontSize: 12 }}>
            Zadnje slanje: {formatTime(status.lastSend.at)} — {status.lastSend.ok ? 'USPJEH' : 'GREŠKA'}: {status.lastSend.message}
          </div>
        )}
        {msg && <div style={{ color: 'var(--accent-2)', fontSize: 12 }}>{msg}</div>}
      </div>
    </div>
  );
}
