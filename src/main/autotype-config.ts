/**
 * QPass — konfiguracija globalnog prečaca za Auto-Type.
 *
 * Postavke su samo korisničke preferencije (prečac + automatski Enter), ne
 * sadrže tajne sefa, pa se spremaju u običnu JSON datoteku u userData mapi.
 * Time su dostupne i prije otključavanja sefa (globalShortcut se registrira
 * pri startu aplikacije). U portable modu userData je već preusmjerena u
 * `vault-data` mapu na USB-u, pa ni ovdje ne ostaju tragovi na hostu.
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import { validateAutoTypeShortcut } from '../shared/autotype-shortcut.js';

/** Predložene kombinacije; korisnik može unijeti i vlastitu kombinaciju. */
export const AUTO_TYPE_PRESETS = ['Ctrl+Alt+A', 'Ctrl+Shift+L', 'Ctrl+Alt+P'] as const;
export const DEFAULT_AUTO_TYPE_SHORTCUT = AUTO_TYPE_PRESETS[0];

const ACCELERATOR_MESSAGES = {
  'modifier-required': 'Prečac mora imati barem jedan modifikator (Ctrl, Alt, Shift).',
  'ctrl-alt-delete': 'Prečac Ctrl+Alt+Delete nije dopušten.',
  invalid: 'Prečac mora biti oblika Ctrl+Alt+A, Ctrl+Shift+L ili slično.',
} as const;

/** Electron accelerator: barem jedan modifier, bez Ctrl+Alt+Delete. */
export const AutoTypeAcceleratorSchema = z
  .string()
  .trim()
  .min(3)
  .max(64)
  .superRefine((value, ctx) => {
    const result = validateAutoTypeShortcut(value);
    if (!result.ok) {
      ctx.addIssue({ code: 'custom', message: ACCELERATOR_MESSAGES[result.code] });
    }
  });

export const AutoTypeConfigSchema = z
  .object({
    shortcut: AutoTypeAcceleratorSchema,
    autoEnter: z.boolean(),
  })
  .strict();

export type AutoTypeConfig = z.infer<typeof AutoTypeConfigSchema>;

export const DEFAULT_AUTO_TYPE_CONFIG: AutoTypeConfig = {
  shortcut: DEFAULT_AUTO_TYPE_SHORTCUT,
  // Zadano isključeno: sprječava automatsko slanje obrasca ako fokus nije na pravom polju.
  autoEnter: false,
};

export function autoTypeConfigPath(userDataDir: string): string {
  return join(userDataDir, 'auto-type.json');
}

/** Neispravna ili nepostojeća konfiguracija -> sigurne zadane vrijednosti. */
export function loadAutoTypeConfig(userDataDir: string): AutoTypeConfig {
  try {
    const raw = readFileSync(autoTypeConfigPath(userDataDir), 'utf8');
    return AutoTypeConfigSchema.parse(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_AUTO_TYPE_CONFIG };
  }
}

/** Atomici zapis: privremena datoteka + rename (bez djelomičnog JSON-a). */
export function saveAutoTypeConfig(userDataDir: string, config: AutoTypeConfig): void {
  const file = autoTypeConfigPath(userDataDir);
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, JSON.stringify(config, null, 2), { encoding: 'utf8', mode: 0o600 });
  renameSync(tmp, file);
}
