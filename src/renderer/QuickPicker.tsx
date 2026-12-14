import { useEffect, useState } from 'react';

interface QuickEntry {
  id: string;
  title: string;
  username: string;
}

export function QuickPicker() {
  const [entries, setEntries] = useState<QuickEntry[]>([]);
  const [sel, setSel] = useState(0);

  useEffect(() => {
    const off = window.qvault.onQuickPickShow((list) => {
      setEntries(list);
      setSel(0);
    });
    return off;
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'ArrowDown') setSel((s) => Math.min(s + 1, entries.length - 1));
      else if (e.key === 'ArrowUp') setSel((s) => Math.max(s - 1, 0));
      else if (e.key === 'Enter' && entries[sel]) {
        window.qvault.quickPickPicked(entries[sel]!.id);
      } else if (e.key === 'Escape') {
        window.qvault.quickPickPicked('');
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [entries, sel]);

  return (
    <div className="quickpick-body">
      <header>Quick-Picker — odaberite zapis (Enter = potvrdi, Esc = odustani)</header>
      <div className="quickpick-list">
        {entries.map((e, i) => (
          <button key={e.id} className={i === sel ? 'sel' : ''} onClick={() => window.qvault.quickPickPicked(e.id)}>
            <span>{e.title}</span>
            <span className="u">{e.username}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
