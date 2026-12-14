import { useCallback, useEffect, useState } from 'react';
import { LockScreen } from './components/LockScreen.js';
import { VaultView } from './components/VaultView.js';
import type { View } from './types.js';

export type { View };

export function App() {
  const [unlocked, setUnlocked] = useState<boolean | null>(null);
  const [view, setView] = useState<View>('vault');

  useEffect(() => {
    window.qvault.vaultState().then((r) => setUnlocked(r.ok ? r.data.unlocked : false));
    const off1 = window.qvault.onUnlocked(() => setUnlocked(true));
    const off2 = window.qvault.onLocked(() => setUnlocked(false));
    const off3 = window.qvault.onAutoType(() => {
      setView('vault');
    });
    return () => { off1(); off2(); off3(); };
  }, []);

  const handleUnlocked = useCallback(() => setUnlocked(true), []);

  if (unlocked === null) return null;

  if (!unlocked) {
    return <LockScreen onUnlocked={handleUnlocked} />;
  }

  return <VaultView view={view} setView={setView} onLocked={() => setUnlocked(false)} />;
}
