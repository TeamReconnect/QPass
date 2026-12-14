import { useEffect, useState } from 'react';

export function AboutView() {
  const [info, setInfo] = useState<{ name: string; version: string; author: string; portable: boolean } | null>(null);

  useEffect(() => {
    window.qvault.appInfo().then((r) => r.ok && setInfo(r.data));
  }, []);

  return (
    <div className="content">
      <div className="about">
        <h2>
          Q<span style={{ color: 'var(--accent)' }}>Pass</span>
        </h2>
        <div className="author-big">Autor: Reconnect Dev</div>
        <div className="meta">
          Lokalni post-kvantni sef lozinki.
          <br />
          Kriptografija: Argon2id + ML-KEM-768 (PQC) + XChaCha20-Poly1305.
          <br />
          Format datoteke: <code>.qpass</code> (kompatibilno sa starim <code>.qvault</code> i <code>.recdat</code>).
          <br />
          Verzija: v{info?.version ?? '…'}
          {info?.portable ? ' | Portable mod: DA' : ''}
        </div>
        <div className="meta">
          Auto-Type: globalni prečac <code>Ctrl+Alt+A</code> (KeePass stil).
          <br />
          Biometrija: Windows Hello / macOS TouchID (isključena u portable modu).
        </div>
        <div className="meta">
          Licenca: izvorni kod je otvoren pod <code>MIT</code> licencom.
          <br />
          Gotovi zapakirani binarni paketi distribuiraju se putem službene trgovine (Store) za <strong>5 €</strong> kao podrška daljnjem razvoju.
          <br />
          Aplikaciju možete besplatno samostalno kompajlirati iz izvornog koda (vidi <code>README.md</code>).
        </div>
        <div className="security-tip">
          <strong>Sigurnosni savjet — 2FA (TOTP)</strong>
          <p>
            Ugrađeni TOTP autentifikator idealan je za brz i praktičan svakodnevni rad na računalu: lozinka i kod
            dostupni su na jednom mjestu i rade bez interneta. Za <em>najkritičnije račune</em> (primarni e-mail,
            internetsko bankarstvo) dio korisnika ipak preferira držati 2FA kodove <em>odvojeno od lozinki</em> —
            u zasebnom autentifikatoru na telefonu ili na hardverskom ključu — kako bi se izbjeglo da isti sef
            otkrije oba faktora odjednom.
          </p>
          <p>Detalji: <code>HELP.md</code> · Sigurnosni model i prijava ranjivosti: <code>SECURITY.md</code>.</p>
        </div>
      </div>
    </div>
  );
}
