/**
 * F7 testovi: WebDAV URL validacija (samo https://).
 * Pokretanje: npm run test:backup
 */
import assert from 'node:assert/strict';
import {
  BackupConfigureArgs,
  isHttpsWebdavUrl,
  WEBDAV_URL_ERROR,
} from '../src/shared/ipc.js';

let n = 0;
async function step(name: string, fn: () => void | Promise<void>) {
  await fn();
  console.log(`  ✓ ${++n}. ${name}`);
}

console.log('QPass — Backup testovi (F7)\n');

try {
  await step('https:// WebDAV URL prolazi validaciju (bez i s korisnikom)', () => {
    const bare = BackupConfigureArgs.parse({ webdavUrl: 'https://dav.example.com/qpass/vault.qpass' });
    assert.equal(bare.webdavUrl, 'https://dav.example.com/qpass/vault.qpass');

    const withUser = BackupConfigureArgs.parse({
      webdavUrl: 'https://dav.example.com/qpass/vault.qpass',
      webdavUser: 'korisnik',
    });
    assert.equal(withUser.webdavUser, 'korisnik');
  });

  await step('http:// WebDAV URL odbijen je jasnom porukom', () => {
    let err: unknown;
    try {
      BackupConfigureArgs.parse({ webdavUrl: 'http://dav.example.com/qpass/vault.qpass' });
    } catch (e) {
      err = e;
    }
    assert.ok(err, 'http:// URL mora biti odbijen');
    const text = err instanceof Error ? err.message : JSON.stringify(err);
    assert.ok(text.includes('https://'), `poruka mora spominjati https://: ${text}`);
    assert.ok(text.includes('http://'), `poruka mora spominjati http://: ${text}`);
    assert.ok(text.includes(WEBDAV_URL_ERROR), `poruka mora odgovarati WEBDAV_URL_ERROR: ${text}`);
  });

  await step('http:// WebDAV URL s korisnikom/lozinkom odbijen je', () => {
    assert.throws(() =>
      BackupConfigureArgs.parse({
        webdavUrl: 'http://dav.example.com/qpass/vault.qpass',
        webdavUser: 'korisnik',
      }),
    );
  });

  await step('Druge sheme i neispravni URL-ovi su odbijeni', () => {
    for (const bad of [
      'ftp://dav.example.com/vault.qpass',
      'file:///C:/vault.qpass',
      'javascript:alert(1)',
      'dav.example.com/vault.qpass',
      'nije url',
    ]) {
      assert.throws(() => BackupConfigureArgs.parse({ webdavUrl: bad }), `mora odbiti: ${bad}`);
    }
  });

  await step('isHttpsWebdavUrl: https prolazi, http i smeće ne', () => {
    assert.equal(isHttpsWebdavUrl('https://dav.example.com/vault.qpass'), true);
    assert.equal(isHttpsWebdavUrl('HTTPS://dav.example.com/vault.qpass'), true);
    assert.equal(isHttpsWebdavUrl('http://dav.example.com/vault.qpass'), false);
    assert.equal(isHttpsWebdavUrl('ftp://dav.example.com/vault.qpass'), false);
    assert.equal(isHttpsWebdavUrl(''), false);
    assert.equal(isHttpsWebdavUrl('nije url'), false);
  });

  await step('webdavUser bez WebDAV URL-a je odbijen; GitHub + https WebDAV zajedno prolaze', () => {
    assert.throws(() => BackupConfigureArgs.parse({ webdavUser: 'korisnik' }));
    const ok = BackupConfigureArgs.parse({
      githubOwner: 'reconnect-dev',
      githubRepo: 'qpass-vault-backup',
      githubPath: 'backups/vault.qpass',
      webdavUrl: 'https://dav.example.com/qpass/vault.qpass',
    });
    assert.equal(ok.githubOwner, 'reconnect-dev');
    assert.equal(ok.webdavUrl, 'https://dav.example.com/qpass/vault.qpass');
  });

  console.log('\nSvi Backup testovi prošli. ✔');
} catch (err) {
  console.error('\nBackup testovi nisu prošli:', err);
  process.exitCode = 1;
}
