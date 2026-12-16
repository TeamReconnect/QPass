import { useEffect, useState } from 'react';
import { useI18n } from '../useI18n.js';
import { QUICK_UNLOCK_TITLE_KEY, quickUnlockVariant } from '../lib/quick-unlock.js';

interface Status {
  portable: boolean;
  biometric: boolean;
  platform: string;
}

const CRYPTO_LABEL = 'ML-KEM-768 • XChaCha20-Poly1305';

/**
 * Prikazuje diskretnu oznaku enkripcije i bedževe samo za aktivne
 * sigurnosne značajke (Portable USB Mode / brzo otključavanje).
 */
export function StatusBadges({ className = '', showCrypto = true }: { className?: string; showCrypto?: boolean }) {
  const { t } = useI18n();
  const [status, setStatus] = useState<Status | null>(null);

  useEffect(() => {
    let alive = true;
    void Promise.all([window.qvault.biometricAvailable(), window.qvault.appInfo()]).then(([bio, info]) => {
      if (!alive) return;
      setStatus({
        portable: (bio.ok && bio.data.portable) || (info.ok && info.data.portable),
        biometric: bio.ok && bio.data.available && bio.data.enabled,
        platform: info.ok ? info.data.platform : '',
      });
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!showCrypto && !status?.portable && !status?.biometric) return null;

  return (
    <div className={`badge-row ${className}`.trim()}>
      {showCrypto && (
        <span className="badge crypto" title="Post-kvantna enkripcija sefa">
          {CRYPTO_LABEL}
        </span>
      )}
      {status?.portable && <span className="badge portable">USB Portable Mode</span>}
      {status?.biometric && (
        <span className="badge biometric">{t(QUICK_UNLOCK_TITLE_KEY[quickUnlockVariant(status.platform)])}</span>
      )}
    </div>
  );
}
