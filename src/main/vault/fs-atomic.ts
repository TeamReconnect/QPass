/**
 * Atomično spremanje: tmp datoteka -> fsync -> rename.
 * Prekid napajanja ili rušenje aplikacije nikad ne ostavlja napola zapisan sef.
 * Retry petlja pokriva Windows/OneDrive/Dropbox koji kratko zaključavaju datoteke.
 */
import { copyFile, mkdir, open, rename, rm } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { randomBytes } from '../crypto/random.js';

const RETRYABLE = new Set(['EPERM', 'EBUSY', 'EACCES']);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function renameWithRetry(from: string, to: string, attempts = 6): Promise<void> {
  for (let i = 0; ; i++) {
    try {
      await rename(from, to);
      return;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code ?? '';
      if (!RETRYABLE.has(code) || i >= attempts - 1) throw err;
      await sleep(50 * 2 ** i);
    }
  }
}

export async function writeFileAtomic(target: string, data: Uint8Array, keepBackup = true): Promise<void> {
  const dir = dirname(target);
  await mkdir(dir, { recursive: true });
  const tmp = join(dir, `.${basename(target)}.${Buffer.from(randomBytes(6)).toString('hex')}.tmp`);

  const fh = await open(tmp, 'wx', 0o600);
  try {
    await fh.writeFile(data);
    await fh.sync();
  } finally {
    await fh.close();
  }

  try {
    if (keepBackup) {
      await copyFile(target, `${target}.bak`).catch((e: NodeJS.ErrnoException) => {
        if (e.code !== 'ENOENT') throw e;
      });
    }
    await renameWithRetry(tmp, target);
  } catch (err) {
    await rm(tmp, { force: true });
    throw err;
  }
}
