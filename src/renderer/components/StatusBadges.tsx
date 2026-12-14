import { useEffect, useState } from 'react';

interface Status {
  portable: boolean;
  biometric: boolean;
  platform: string;
}

const CRYPTO_LABEL = 'ML-KEM-768 • XChaCha20-Poly1305';

function biometricLabel(platform: string): string {
  if (platform === 'darwin') return 'TouchID aktivan';
  if (platform === 'win32') return 'Windows Hello aktivan';
  return 'Biometrija aktivna';
}

/**
 * Prikazuje diskretnu oznaku enkripcije i bedževe samo za aktivne
 * sigurnosne značajke (Portable USB Mode / OS biometrija).
 */
export function StatusBadges({ className = '', showCrypto = true }: { className?: string; showCrypto?: boolean }) {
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
      {status?.biometric && <span className="badge biometric">{biometricLabel(status.platform)}</span>}
    </div>
  );
}
