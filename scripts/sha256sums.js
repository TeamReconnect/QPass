/**
 * QPass — electron-builder afterAllArtifactBuild hook.
 *
 * Writes SHA256SUMS.txt next to the build artifacts. The format is compatible
 * with `sha256sum -c`: one line per file, "<hex>  <file name>" (two spaces,
 * file name only, no path), sorted by file name. Helper files such as
 * .blockmap and .yml, directories, and SHA256SUMS.txt itself are excluded.
 */
'use strict';

const { createHash } = require('node:crypto');
const { readFile, readdir, stat, writeFile } = require('node:fs/promises');
const path = require('node:path');

const SUMS_FILENAME = 'SHA256SUMS.txt';

// Installers and distributable packages only; helper files (.blockmap, .yml,
// .json, .txt) are not included.
const ARTIFACT_EXTENSIONS = new Set([
  '.exe',
  '.msi',
  '.msix',
  '.appx',
  '.appxbundle',
  '.msixbundle',
  '.dmg',
  '.pkg',
  '.AppImage',
  '.deb',
  '.rpm',
  '.snap',
  '.zip',
  '.7z',
  '.gz',
]);

async function sha256File(filePath) {
  const hash = createHash('sha256');
  hash.update(await readFile(filePath));
  return hash.digest('hex');
}

async function collectArtifactPaths(buildResult) {
  const outDir = path.resolve(buildResult.outDir);
  const candidates = new Set();

  if (Array.isArray(buildResult.artifactPaths) && buildResult.artifactPaths.length > 0) {
    for (const artifact of buildResult.artifactPaths) {
      if (typeof artifact !== 'string' || artifact.length === 0) continue;
      candidates.add(path.isAbsolute(artifact) ? artifact : path.resolve(outDir, artifact));
    }
  } else {
    for (const name of await readdir(outDir)) {
      candidates.add(path.join(outDir, name));
    }
  }

  const files = [];
  for (const candidate of candidates) {
    const resolved = path.resolve(candidate);
    if (path.dirname(resolved) !== outDir) continue;
    const name = path.basename(resolved);
    if (name === SUMS_FILENAME) continue;
    if (!ARTIFACT_EXTENSIONS.has(path.extname(name))) continue;
    try {
      const info = await stat(resolved);
      if (!info.isFile()) continue;
    } catch {
      continue;
    }
    files.push({ name, path: resolved });
  }

  files.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return { outDir, files };
}

async function generateSha256Sums(buildResult) {
  const { outDir, files } = await collectArtifactPaths(buildResult);
  const lines = [];
  for (const file of files) {
    lines.push(`${await sha256File(file.path)}  ${file.name}`);
  }
  const sumsPath = path.join(outDir, SUMS_FILENAME);
  const content = lines.length > 0 ? `${lines.join('\n')}\n` : '';
  await writeFile(sumsPath, content, 'utf8');
  return sumsPath;
}

module.exports = async function afterAllArtifactBuild(buildResult) {
  const sumsPath = await generateSha256Sums(buildResult);
  return [sumsPath];
};

module.exports.generateSha256Sums = generateSha256Sums;
module.exports.SUMS_FILENAME = SUMS_FILENAME;
module.exports.ARTIFACT_EXTENSIONS = ARTIFACT_EXTENSIONS;
