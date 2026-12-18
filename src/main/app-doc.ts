/**
 * N18 — razrješavanje datoteke dokumentacije (HELP / EULA) prema jeziku sučelja.
 *
 * Čist modul (bez Electron importa) da bi bio testabilan u Node testovima.
 * Dokumentacija postoji samo na engleskom (HELP.md / EULA.md) i hrvatskom
 * (HELP_HR.md / EULA_HR.md):
 *  - hrvatski → HELP_HR.md / EULA_HR.md,
 *  - svi ostali jezici (en, de, fr, it) → HELP.md / EULA.md (engleski).
 * Fallback je ovdje u kodu — nikad se ne čita nepostojeća datoteka.
 * Sučelje aplikacije ostaje na 5 jezika (i18n.ts); to ne utječe na dokumentaciju.
 */
import type { AppDocKind, AppDocLang } from '../shared/ipc.js';

/** Samo jezici koji stvarno imaju prevedeni dokument; svi ostali padaju na engleski. */
const DOC_FILES: Record<AppDocKind, Partial<Record<AppDocLang, string>>> = {
  help: {
    hr: 'HELP_HR.md',
  },
  eula: {
    hr: 'EULA_HR.md',
  },
};

export const DEFAULT_DOC_FILES: Record<AppDocKind, string> = {
  help: 'HELP.md',
  eula: 'EULA.md',
};

export function resolveAppDocFile(kind: AppDocKind, lang: AppDocLang): string {
  return DOC_FILES[kind][lang] ?? DEFAULT_DOC_FILES[kind];
}
