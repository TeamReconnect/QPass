/**
 * SHA256SUMS testovi: electron-builder afterAllArtifactBuild hook.
 *
 *  - hook nad privremenim artefaktima daje očekivane SHA-256 sažetke
 *  - format je "<hex>  <ime datoteke>" (sha256sum -c), imena bez putanje, sortirano
 *  - SHA256SUMS.txt, .blockmap i .yml pomoćne datoteke nisu uključeni
 *  - hook vraća putanju novonastale SHA256SUMS.txt datoteke
 *  - electron-builder.yml koristi hook
 *
 * Pokretanje: npm run test:sha256sums
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const hook = require('../scripts/sha256sums.js') as {
  (buildResult: { outDir: string; artifactPaths: string[] }): Promise<string[]>;
  SUMS_FILENAME: string;
  generateSha256Sums: (buildResult: { outDir: string; artifactPaths: string[] }) => Promise<string>;
};

let n = 0;
async function step(name: string, fn: () => Promise<void> | void) {
  const t = performance.now();
  await fn();
  console.log(`  ✓ ${++n}. ${name} (${Math.round(performance.now() - t)} ms)`);
}

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const sha256 = (data: Buffer | string) => createHash('sha256').update(data).digest('hex');

console.log('QPass — SHA256SUMS testovi\n');

await step('Hook generira SHA256SUMS.txt s očekivanim sažetcima, sortirano i bez pomoćnih datoteka', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'qpass-sha256sums-'));
  try {
    const portable = Buffer.from('portable-binary-content');
    const installer = Buffer.from('nsis-installer-content');
    const msix = Buffer.from('msix-package-content');
    const blockmap = Buffer.from('blockmap-helper');
    const yml = Buffer.from('version: 1.2.2\n');
    const staleSums = Buffer.from('stale sums file\n');

    const files: Record<string, Buffer> = {
      'QPass-1.2.2-portable.exe': portable,
      'QPass-1.2.2-x64.exe': installer,
      'QPass-1.2.2-x64.msix': msix,
      'QPass-1.2.2-x64.exe.blockmap': blockmap,
      'latest.yml': yml,
      'builder-debug.yml': yml,
      'SHA256SUMS.txt': staleSums,
    };
    for (const [name, content] of Object.entries(files)) {
      await writeFile(join(dir, name), content);
    }

    const artifactPaths = Object.keys(files).map((name) => join(dir, name));
    const returned = await hook({ outDir: dir, artifactPaths });
    const expectedPath = join(dir, 'SHA256SUMS.txt');
    assert.deepEqual(returned, [expectedPath], 'hook vraća putanju SHA256SUMS.txt');

    const content = await readFile(expectedPath, 'utf8');
    const expected = [
      `${sha256(portable)}  QPass-1.2.2-portable.exe`,
      `${sha256(installer)}  QPass-1.2.2-x64.exe`,
      `${sha256(msix)}  QPass-1.2.2-x64.msix`,
      '',
    ].join('\n');
    assert.equal(content, expected, 'točan sadržaj i sortiranje');
    assert.ok(content.endsWith('\n'), 'završava novim redom');
    assert.ok(!content.includes('blockmap'), 'blockmap nije uključen');
    assert.ok(!content.includes('latest.yml') && !content.includes('builder-debug.yml'), 'yml nije uključen');
    assert.ok(!content.includes('SHA256SUMS.txt'), 'SHA256SUMS.txt ne uključuje sam sebe');
    assert.ok(!content.includes(dir) && !content.includes('\\'), 'imena bez putanje');
    for (const line of content.trimEnd().split('\n')) {
      assert.match(line, /^[0-9a-f]{64}  [^/\\]+$/, `format retka: ${line}`);
    }

    // Opcionalna provjera stvarnim sha256sum -c alatom (GNU coreutils).
    const check = spawnSync('sha256sum', ['-c', 'SHA256SUMS.txt'], { cwd: dir, encoding: 'utf8' });
    if (!(check.error && (check.error as NodeJS.ErrnoException).code === 'ENOENT')) {
      assert.equal(check.status, 0, `sha256sum -c: ${check.stderr || check.stdout}`);
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

await step('Hook s samo MSIX artefaktom uključuje samo MSIX i ne uključuje SHA256SUMS.txt', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'qpass-sha256sums-'));
  try {
    const msix = Buffer.from('only-msix');
    const blockmap = Buffer.from('blockmap');
    await writeFile(join(dir, 'QPass-1.2.2-x64.msix'), msix);
    await writeFile(join(dir, 'QPass-1.2.2-x64.msix.blockmap'), blockmap);
    await writeFile(join(dir, 'SHA256SUMS.txt'), 'stale');

    const artifactPaths = [
      join(dir, 'QPass-1.2.2-x64.msix'),
      join(dir, 'QPass-1.2.2-x64.msix.blockmap'),
      join(dir, 'SHA256SUMS.txt'),
    ];
    const sumsPath = await hook.generateSha256Sums({ outDir: dir, artifactPaths });
    assert.equal(sumsPath, join(dir, 'SHA256SUMS.txt'));
    const content = await readFile(sumsPath, 'utf8');
    assert.equal(content, `${sha256(msix)}  QPass-1.2.2-x64.msix\n`);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

await step('electron-builder.yml poziva hook scripts/sha256sums.js', async () => {
  const yml = (await readFile(join(ROOT, 'electron-builder.yml'), 'utf8')).replace(/\r\n/g, '\n');
  assert.match(yml, /^afterAllArtifactBuild: \.\/scripts\/sha256sums\.js$/m, 'afterAllArtifactBuild hook');
  const pkg = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
  assert.ok(pkg.scripts['test:sha256sums'], 'npm script test:sha256sums');
  assert.ok(pkg.scripts.test.includes('test:sha256sums'), 'test:sha256sums uključen u npm test');
});

console.log(`\nSve provjere prošle (${n} koraka).`);
