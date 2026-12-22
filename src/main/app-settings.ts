/**
 * N22 — postavke aplikacije spremljene IZVAN sefa (userData/app-settings.json).
 *
 * Sadrže samo korisničke preferencije (tray ponašanje), bez tajni sefa, pa su
 * dostupne i dok je sef zaključan. Sigurnosne postavke (auto-lock, clipboard,
 * lock na sleep) ostaju u šifriranom sefu i ovdje se ne čitaju.
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DEFAULT_APP_SETTINGS, type AppSettingsValues } from '../shared/app-settings.js';
import { AppSettingsSchema, AppSettingsUpdateArgs } from '../shared/ipc.js';

export type AppSettings = AppSettingsValues;

export function appSettingsPath(userDataDir: string): string {
  return join(userDataDir, 'app-settings.json');
}

/** Neispravna ili nepostojeća konfiguracija -> sigurne zadane vrijednosti. */
export function loadAppSettings(userDataDir: string): AppSettings {
  try {
    const raw = readFileSync(appSettingsPath(userDataDir), 'utf8');
    return AppSettingsSchema.parse(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_APP_SETTINGS };
  }
}

/** Atomični zapis: privremena datoteka + rename (bez djelomičnog JSON-a). */
export function saveAppSettings(userDataDir: string, settings: AppSettings): void {
  const parsed = AppSettingsSchema.parse(settings);
  const file = appSettingsPath(userDataDir);
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, JSON.stringify(parsed, null, 2), { encoding: 'utf8', mode: 0o600 });
  renameSync(tmp, file);
}

/** Djelomična izmjena: mijenja samo poslana polja i vraća spremljeno stanje. */
export function updateAppSettings(userDataDir: string, patch: unknown): AppSettings {
  const parsedPatch = AppSettingsUpdateArgs.parse(patch);
  const next: AppSettings = { ...loadAppSettings(userDataDir), ...parsedPatch };
  saveAppSettings(userDataDir, next);
  return next;
}
