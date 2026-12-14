/**
 * Portable USB način rada (QPass).
 *
 * Detekcija se MORA izvesti prije app.whenReady():
 *  - `portable.flag` datoteka uz izvršnu datoteku, ili
 *  - `vault-data` mapa uz izvršnu datoteku.
 *
 * U portable modu userData se preusmjerava u lokalnu mapu pored aplikacije
 * (nema tragova na računalu domaćinu) i biometrijsko spremanje se onemogućuje.
 */
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { app } from 'electron';

export interface PortableInfo {
  enabled: boolean;
  dir: string | null;
}

let cached: PortableInfo | null = null;

function exeDir(): string {
  return dirname(app.getPath('exe'));
}

export function detectPortable(): PortableInfo {
  if (cached) return cached;
  const flag = join(exeDir(), 'portable.flag');
  const dataDir = join(exeDir(), 'vault-data');
  const enabled = existsSync(flag) || existsSync(dataDir);
  cached = { enabled, dir: enabled ? dataDir : null };
  return cached;
}

/** Poziva se prije app.whenReady(); vraća stvarno korištenu userData mapu. */
export function applyPortableMode(): PortableInfo {
  const info = detectPortable();
  if (info.enabled && info.dir) {
    mkdirSync(info.dir, { recursive: true });
    app.setPath('userData', info.dir);
  }
  return info;
}

/** Biometrija je u portable modu onemogućena (ključ ne smije ostati na host računalu). */
export function biometricsAllowed(): boolean {
  return !detectPortable().enabled;
}
