import { useMemo, useState } from 'react';
import type { TotpAccount } from '../../shared/totp-import.js';
import { useI18n } from '../useI18n.js';

interface Props {
  accounts: TotpAccount[];
  skipped?: number;
  category: string;
  onClose: () => void;
  onImported: () => void;
}

export function TotpImportModal({ accounts, skipped = 0, category, onClose, onImported }: Props) {
  const { t } = useI18n();
  const [selected, setSelected] = useState<boolean[]>(() => accounts.map(() => true));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedCount = useMemo(() => selected.filter(Boolean).length, [selected]);

  function toggle(index: number): void {
    setSelected((prev) => prev.map((value, i) => (i === index ? !value : value)));
  }

  function setAll(value: boolean): void {
    setSelected(accounts.map(() => value));
  }

  async function importSelected(): Promise<void> {
    if (selectedCount === 0) {
      setError(t('modal.noneSelected'));
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    let imported = 0;
    let failed = 0;
    for (let i = 0; i < accounts.length; i++) {
      if (!selected[i]) continue;
      const account = accounts[i];
      if (!account) continue;
      const r = await window.qvault.entryAdd({
        title: (account.title || account.issuer || account.account || '2FA').slice(0, 256),
        url: '',
        username: account.account.slice(0, 512),
        password: '',
        notes: '',
        totpSecret: account.secret,
        category,
        favorite: false,
      });
      if (r.ok) imported += 1;
      else failed += 1;
    }
    setBusy(false);
    if (imported > 0) onImported();
    setMessage(failed === 0 ? t('modal.success', { count: imported }) : t('modal.partial', { count: imported, failed }));
  }

  return (
    <div className="totp-modal-backdrop" role="dialog" aria-modal="true" aria-label={t('modal.title')}>
      <div className="totp-modal">
        <h2>{t('modal.title')}</h2>
        <div className="totp-modal-summary">
          <span className="badge ok">{t('modal.found', { count: accounts.length })}</span>
          {skipped > 0 && <span className="badge warn">{t('modal.skipped', { count: skipped })}</span>}
        </div>
        <div className="totp-modal-tools">
          <button type="button" className="btn small" onClick={() => setAll(true)} disabled={busy}>
            {t('modal.selectAll')}
          </button>
          <button type="button" className="btn small" onClick={() => setAll(false)} disabled={busy}>
            {t('modal.deselectAll')}
          </button>
        </div>
        <div className="totp-modal-list">
          <table>
            <thead>
              <tr>
                <th aria-label="select" />
                <th>{t('modal.service')}</th>
                <th>{t('modal.username')}</th>
                <th>{t('modal.secret')}</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((account, i) => (
                <tr key={`${i}-${account.title}`}>
                  <td>
                    <input
                      type="checkbox"
                      checked={selected[i] ?? false}
                      onChange={() => toggle(i)}
                      disabled={busy}
                      style={{ width: 16 }}
                    />
                  </td>
                  <td>
                    <div className="totp-service">{account.title || account.issuer || '2FA'}</div>
                    {account.issuer && account.issuer !== account.title && (
                      <div className="totp-sub">{account.issuer}</div>
                    )}
                  </td>
                  <td className="totp-user">{account.account || '—'}</td>
                  <td className="totp-secret">
                    <code>{account.secret}</code>
                    <div className="totp-sub">
                      {account.algorithm} · {account.digits} · {account.period}s
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="totp-modal-note">{t('modal.importedNote')}</div>
        {error && <div className="totp-modal-error">{error}</div>}
        {message && <div className="totp-modal-ok">{message}</div>}
        <div className="totp-modal-actions">
          <button
            type="button"
            className="btn primary"
            onClick={() => void importSelected()}
            disabled={busy || selectedCount === 0}
          >
            {busy ? t('modal.importing') : t('modal.importSelected', { count: selectedCount })}
          </button>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            {message ? t('modal.close') : t('modal.cancel')}
          </button>
        </div>
      </div>
    </div>
  );
}
