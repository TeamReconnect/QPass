/**
 * N22 — registracija globalnog Auto-Type prečaca s injektiranim globalShortcut
 * (bez Electrona, testabilno lažnim globalShortcut objektom).
 *
 * Promjena prečaca vrijedi bez restarta: novi prečac se registrira dok je stari
 * još aktivan; tek nakon uspješne registracije stari se odjavljuje. Ako je novi
 * prečac zauzet, stari ostaje aktivan i vraća se status 'taken'.
 */
export type AutoTypeShortcutStatusValue = 'registered' | 'taken' | 'error';

export interface GlobalShortcutLike {
  register(accelerator: string, callback: () => void): boolean;
  unregister(accelerator: string): void;
  isRegistered(accelerator: string): boolean;
}

export interface ShortcutRegistrationResult {
  status: AutoTypeShortcutStatusValue;
  /** true kad je registracija pokušana i nije uspjela jer je prečac zauzet. */
  taken: boolean;
  /** Poruka greške samo za status 'error'. */
  error?: string;
}

export interface AutoTypeShortcutRegistrar {
  readonly registeredShortcut: string | null;
  register(accelerator: string, onTrigger: () => void): ShortcutRegistrationResult;
  isRegistered(accelerator: string): boolean;
  dispose(): void;
}

export function createAutoTypeShortcutRegistrar(
  globalShortcut: GlobalShortcutLike,
): AutoTypeShortcutRegistrar {
  let registered: string | null = null;

  function safeIsRegistered(accelerator: string): boolean {
    try {
      return globalShortcut.isRegistered(accelerator);
    } catch {
      return false;
    }
  }

  return {
    get registeredShortcut(): string | null {
      return registered;
    },

    register(accelerator: string, onTrigger: () => void): ShortcutRegistrationResult {
      if (registered === accelerator && safeIsRegistered(accelerator)) {
        return { status: 'registered', taken: false };
      }
      let ok = false;
      try {
        ok = globalShortcut.register(accelerator, onTrigger);
      } catch (err) {
        return {
          status: 'error',
          taken: false,
          error: err instanceof Error ? err.message : String(err),
        };
      }
      if (!ok) {
        // Stari prečac (ako postoji) ostaje registriran.
        return { status: 'taken', taken: true };
      }
      const previous = registered;
      registered = accelerator;
      if (previous && previous !== accelerator) {
        try {
          if (globalShortcut.isRegistered(previous)) globalShortcut.unregister(previous);
        } catch {
          // Stari prečac se ne može odjaviti — novi je ipak aktivan.
        }
      }
      return { status: 'registered', taken: false };
    },

    isRegistered(accelerator: string): boolean {
      return registered === accelerator && safeIsRegistered(accelerator);
    },

    dispose(): void {
      if (!registered) return;
      try {
        if (globalShortcut.isRegistered(registered)) globalShortcut.unregister(registered);
      } catch {
        // zanemari
      }
      registered = null;
    },
  };
}
