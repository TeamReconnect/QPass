import type { BridgeConfirmDecision, BridgeConfirmRequest } from '../../shared/ipc.js';
import { useI18n } from '../useI18n.js';

interface Props {
  request: BridgeConfirmRequest;
  onDecision: (decision: BridgeConfirmDecision) => void;
}

/** Potvrda pristupa mostu za pojedinu domenu (F4, Opcija C). */
export function BridgeConfirmModal({ request, onDecision }: Props) {
  const { t } = useI18n();
  return (
    <div className="totp-modal-backdrop" role="dialog" aria-modal="true" aria-label={t('bridge.confirmTitle')}>
      <div className="totp-modal" style={{ width: 'min(560px, 100%)' }}>
        <h2>{t('bridge.confirmTitle')}</h2>
        <div className="totp-modal-note" style={{ fontSize: 13 }}>
          {t('bridge.confirmBody', { hostname: request.hostname })}
        </div>
        <div className="totp-modal-list">
          <table>
            <thead>
              <tr>
                <th>{t('bridge.confirmService')}</th>
                <th>{t('bridge.confirmUsername')}</th>
              </tr>
            </thead>
            <tbody>
              {request.entries.map((entry) => (
                <tr key={entry.id}>
                  <td className="totp-service">{entry.title}</td>
                  <td className="totp-user">{entry.username || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="totp-modal-note">{t('bridge.confirmHint')}</div>
        <div className="totp-modal-actions">
          <button type="button" className="btn" onClick={() => onDecision('deny')}>
            {t('bridge.confirmDeny')}
          </button>
          <button type="button" className="btn primary" onClick={() => onDecision('allow-once')}>
            {t('bridge.confirmAllowOnce')}
          </button>
          <button type="button" className="btn" onClick={() => onDecision('allow-always')}>
            {t('bridge.confirmAllowAlways')}
          </button>
        </div>
      </div>
    </div>
  );
}
