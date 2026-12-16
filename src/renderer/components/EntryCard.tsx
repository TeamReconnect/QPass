import type { VaultEntryLite } from '../types.js';

interface Props {
  entry: VaultEntryLite;
  onEdit: () => void;
  onDelete: () => void;
  onCopy: (id: string, field: 'password' | 'username') => void;
}

export function EntryCard({ entry, onEdit, onDelete, onCopy }: Props) {
  return (
    <div className="entry-card" onDoubleClick={onEdit}>
      <div className="row1">
        <span className="name">
          {entry.favorite ? <span className="fav">★ </span> : null}
          {entry.title}
        </span>
        <span className="cat">{entry.category}</span>
        {entry.hasTotp && (
          <span
            style={{ fontSize: 11, opacity: 0.7, marginLeft: 6 }}
            title="TOTP tajna je pohranjena u sefu. QPass ne generira TOTP kodove; tajna je vidljiva pri uređivanju zapisa."
          >
            TOTP
          </span>
        )}
      </div>
      <div className="user">{entry.username || '—'}</div>
      <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
        <button className="btn small" onClick={() => onCopy(entry.id, 'username')}>
          Korisnik
        </button>
        <button className="btn small" onClick={() => onCopy(entry.id, 'password')}>
          Lozinka
        </button>
        <span style={{ flex: 1 }} />
        <button className="btn small" onClick={onEdit}>
          Uredi
        </button>
        <button className="btn small danger" onClick={onDelete}>
          Obriši
        </button>
      </div>
    </div>
  );
}
