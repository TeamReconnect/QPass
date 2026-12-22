import { useCallback, useEffect, useState } from 'react';
import type { BridgeConfirmDecision, BridgeConfirmRequest } from '../shared/ipc.js';
import { LockScreen } from './components/LockScreen.js';
import { VaultView } from './components/VaultView.js';
import { AboutView, type AboutTab } from './components/AboutView.js';
import { BridgeConfirmModal } from './components/BridgeConfirmModal.js';
import type { View } from './types.js';
import { getLang, subscribeLang } from './i18n.js';
import { decideEscapeAction, isEditableElement } from './lib/escape-hide.js';

export type { View };

export function App() {
  const [unlocked, setUnlocked] = useState<boolean | null>(null);
  const [view, setView] = useState<View>('vault');
  const [lockedPage, setLockedPage] = useState<'lock' | 'about'>('lock');
  const [aboutTab, setAboutTab] = useState<AboutTab>('about');
  const [bridgeRequests, setBridgeRequests] = useState<BridgeConfirmRequest[]>([]);

  useEffect(() => {
    // N16: main proces lokalizira kontekstni izbornik prema aktivnom jeziku aplikacije.
    const send = () => {
      void window.qvault.setLanguage(getLang());
    };
    send();
    return subscribeLang(send);
  }, []);

  // N21: Escape skriva glavni prozor u tray samo kad nema otvorenog modala,
  // forme zapisa ni aktivnog unosa u polje; inače se ne radi ništa.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent): void {
      const action = decideEscapeAction({
        key: e.key,
        hasModal: document.querySelector('.totp-modal-backdrop') !== null,
        hasEntryForm: document.querySelector('[data-entry-editor]') !== null,
        isEditable: isEditableElement(document.activeElement),
        repeat: e.repeat,
      });
      if (action !== 'hide') return;
      e.preventDefault();
      void window.qvault.windowHideToTray();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    window.qvault.vaultState().then((r) => setUnlocked(r.ok ? r.data.unlocked : false));
    const off1 = window.qvault.onUnlocked(() => setUnlocked(true));
    const off2 = window.qvault.onLocked(() => {
      setUnlocked(false);
      setLockedPage('lock');
      setBridgeRequests([]);
    });
    const off3 = window.qvault.onAutoType(() => {
      setView('vault');
    });
    const off4 = window.qvault.onBridgeConfirmRequest((req) => {
      setBridgeRequests((queue) => [...queue, req]);
    });
    const off5 = window.qvault.onBridgeConfirmCancel((id) => {
      setBridgeRequests((queue) => queue.filter((req) => req.id !== id));
    });
    return () => { off1(); off2(); off3(); off4(); off5(); };
  }, []);

  const handleUnlocked = useCallback(() => setUnlocked(true), []);
  const handleLocked = useCallback(() => {
    setUnlocked(false);
    setLockedPage('lock');
    setBridgeRequests([]);
  }, []);

  async function decideBridgeRequest(id: string, decision: BridgeConfirmDecision): Promise<void> {
    setBridgeRequests((queue) => queue.filter((req) => req.id !== id));
    await window.qvault.bridgeConfirmResponse(id, decision);
  }

  if (unlocked === null) return null;

  if (!unlocked) {
    if (lockedPage === 'about') {
      return <AboutView initialTab={aboutTab} onBack={() => setLockedPage('lock')} />;
    }
    return (
      <LockScreen
        onUnlocked={handleUnlocked}
        onOpenAbout={(tab) => {
          setAboutTab(tab);
          setLockedPage('about');
        }}
      />
    );
  }

  const currentRequest = bridgeRequests[0] ?? null;

  return (
    <>
      <VaultView view={view} setView={setView} onLocked={handleLocked} />
      {currentRequest && (
        <BridgeConfirmModal
          request={currentRequest}
          onDecision={(decision) => void decideBridgeRequest(currentRequest.id, decision)}
        />
      )}
    </>
  );
}
