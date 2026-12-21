import { useCallback, useEffect, useState } from 'react';
import { EntryCard } from './EntryCard.js';
import { EntryEditor } from './EntryEditor.js';
import { SettingsView } from './SettingsView.js';
import { StatusBadges } from './StatusBadges.js';
import type { VaultEntryLite, View } from '../types.js';

interface Props {
  view: View;
  setView: (v: View) => void;
  onLocked: () => void;
}

export function VaultView({ view, setView, onLocked }: Props) {
  const [entries, setEntries] = useState<VaultEntryLite[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | undefined>(undefined);
  const [editing, setEditing] = useState<VaultEntryLite | 'new' | null>(null);
  const [appVersion, setAppVersion] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void window.qvault.appInfo().then((r) => {
      if (alive && r.ok) setAppVersion(r.data.version);
    });
    return () => {
      alive = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    const r = await window.qvault.entryList(query, category);
    if (r.ok) {
      setEntries(r.data.entries as VaultEntryLite[]);
      setCategories(r.data.categories);
    }
  }, [query, category]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const off = window.qvault.onLocked((reason) => {
      onLocked();
      if (reason === 'system') setQuery('');
    });
    return off;
  }, [onLocked]);

  async function lock() {
    await window.qvault.vaultLock();
  }

  async function copy(id: string, field: 'password' | 'username') {
    await window.qvault.clipboardCopy(id, field);
  }

  async function remove(id: string) {
    if (!confirm('Obrisati ovaj zapis?')) return;
    await window.qvault.entryDelete(id);
    await refresh();
  }

  return (
    <>
      <div className="titlebar">
        <span className="title">QPass — Autor: Reconnect Dev</span>
        <div className="spacer" />
        <button onClick={lock} title="Zaključaj sef">
          Zaključaj
        </button>
        {/* Rezervirano za tamne nativne Windows/Linux kontrole (titleBarOverlay). */}
        <div className="win-spacer" />
      </div>
      <div className="layout">
        <aside className="sidebar">
          <div>
            <div className="brand">
              Q<span>Pass</span>
            </div>
            <div className="author">Autor: Reconnect Dev</div>
            <StatusBadges className="sidebar-badges" showCrypto={false} />
          </div>
          <nav>
            <button className={view === 'vault' ? 'active' : ''} onClick={() => setView('vault')}>
              Zapisi
            </button>
            <button className={view === 'settings' ? 'active' : ''} onClick={() => setView('settings')}>
              Postavke
            </button>
          </nav>
          <div className="footer">
            QPass{appVersion ? ` v${appVersion}` : ''} &copy; {new Date().getFullYear()} — Autor: <strong>Reconnect Dev</strong>
          </div>
        </aside>
        <main className="main">
          {view === 'vault' && (
            <>
              <div className="toolbar">
                <input
                  className="search"
                  placeholder="Pretraži zapise…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <select className="btn" value={category ?? ''} onChange={(e) => setCategory(e.target.value || undefined)}>
                  <option value="">Sve kategorije</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <button className="btn primary" onClick={() => setEditing('new')}>
                  + Novi zapis
                </button>
              </div>
              <div className="content">
                {entries.length === 0 ? (
                  <div className="empty">Nema zapisa. Dodajte prvi zapis gumbom "+ Novi zapis".</div>
                ) : (
                  <div className="entry-grid">
                    {entries.map((e) => (
                      <EntryCard key={e.id} entry={e} onEdit={() => setEditing(e)} onDelete={() => remove(e.id)} onCopy={copy} />
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
          {view === 'settings' && <SettingsView categories={categories} onChanged={refresh} />}
        </main>
      </div>
      {editing && (
        <EntryEditor
          entry={editing === 'new' ? null : editing}
          categories={categories}
          defaultCategory={category}
          onClose={() => setEditing(null)}
          onSaved={(savedCategory) => {
            // Ako je zapis spremljen u drugu kategoriju od aktivnog filtra, očisti filtar
            // da korisnik odmah vidi spremljeni zapis.
            if (category && savedCategory && savedCategory !== category) {
              setCategory(undefined);
            } else {
              void refresh();
            }
          }}
        />
      )}
    </>
  );
}
