import { useCallback, useEffect, useState } from 'react';

/**
 * PasswordGenerator — reaktivni generator lozinki (renderer).
 * Generiranje se izvodi u main procesu (CSPRNG) preko IPC-a; ovdje je samo UI.
 */

export interface PasswordOptions {
  length: number;
  lowercase: boolean;
  uppercase: boolean;
  digits: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
}

const DEFAULTS: PasswordOptions = {
  length: 24,
  lowercase: true,
  uppercase: true,
  digits: true,
  symbols: true,
  excludeAmbiguous: true,
};

interface Props {
  onUse?: (password: string) => void;
  compact?: boolean;
}

export function PasswordGenerator({ onUse, compact = false }: Props) {
  const [opts, setOpts] = useState<PasswordOptions>(DEFAULTS);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const generate = useCallback(async () => {
    const r = await window.qvault.generatePassword({ ...opts });
    if (r.ok) {
      setValue(r.data.password);
      setError(null);
    } else {
      setError(r.error);
    }
  }, [opts]);

  useEffect(() => {
    void generate();
  }, [generate]);

  function patch(p: Partial<PasswordOptions>) {
    setOpts((prev) => {
      const next = { ...prev, ...p };
      // Barem jedan skup znakova mora ostati uključen.
      if (!next.lowercase && !next.uppercase && !next.digits && !next.symbols) return prev;
      return next;
    });
  }

  async function copy() {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="form" style={{ maxWidth: compact ? 420 : 560 }}>
      <div style={{ display: 'flex', gap: 8 }}>
        <input
          readOnly
          value={value}
          className="search"
          style={{ flex: 1, fontFamily: 'var(--mono)' }}
          aria-label="Generirana lozinka"
        />
        <button className="btn small" onClick={() => void copy()}>
          {copied ? 'Kopirano' : 'Kopiraj'}
        </button>
        <button className="btn small primary" onClick={() => void generate()}>
          Generiraj
        </button>
      </div>

      <label>
        Duljina: {opts.length}
        <input
          type="range"
          min={8}
          max={64}
          value={opts.length}
          onChange={(e) => patch({ length: Number(e.target.value) })}
        />
      </label>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        {(
          [
            ['lowercase', 'mala slova (a-z)'],
            ['uppercase', 'VELIKA SLOVA (A-Z)'],
            ['digits', 'brojevi (0-9)'],
            ['symbols', 'simboli (!@#$)'],
            ['excludeAmbiguous', 'bez dvosmislenih (O0l1)'],
          ] as const
        ).map(([key, label]) => (
          <label key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <input
              type="checkbox"
              checked={opts[key]}
              onChange={(e) => patch({ [key]: e.target.checked } as Partial<PasswordOptions>)}
              style={{ width: 16 }}
            />
            {label}
          </label>
        ))}
      </div>

      {error && <div style={{ color: 'var(--danger)', fontSize: 12 }}>{error}</div>}

      {onUse && (
        <button className="btn" onClick={() => onUse(value)} disabled={!value}>
          Upotrijebi ovu lozinku
        </button>
      )}
    </div>
  );
}
