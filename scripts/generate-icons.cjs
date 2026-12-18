/**
 * QPass — generator ikona iz izvornog SVG-a.
 * Autor: Reconnect Dev
 *
 * Izvor: assets/icon.svg
 * Izlaz: assets/icons/{16,24,32,48,64,128,256}.png i assets/icon.ico
 *        (multi-size: 16, 24, 32, 48, 64, 128, 256; 256 je PNG, ostali su 32-bit BMP).
 *
 * Skripta se pokreće kroz Electron (nema dodatnih ovisnosti):
 *   npm run icons
 * Electron renderira SVG u offscreen prozoru, a ICO se sastavlja u čistom Nodeu.
 */
const { app, BrowserWindow } = require('electron');
const { mkdir, readFile, writeFile } = require('node:fs/promises');
const { dirname, join } = require('node:path');

const ROOT = join(__dirname, '..');
const SVG_PATH = join(ROOT, 'assets', 'icon.svg');
const ICON_DIR = join(ROOT, 'assets', 'icons');
const ICO_PATH = join(ROOT, 'assets', 'icon.ico');
const SIZES = [16, 24, 32, 48, 64, 128, 256];

/** 32-bit BMP (DIB) zapis za ICO: BITMAPINFOHEADER + BGRA odozdo prema gore + AND maska. */
function rgbaToIcoDib(rgba, size) {
  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0); // biSize
  header.writeInt32LE(size, 4); // biWidth
  header.writeInt32LE(size * 2, 8); // biHeight (XOR + AND)
  header.writeUInt16LE(1, 12); // biPlanes
  header.writeUInt16LE(32, 14); // biBitCount
  header.writeUInt32LE(0, 16); // biCompression = BI_RGB
  const xorSize = size * size * 4;
  const andRowBytes = Math.ceil(size / 32) * 4;
  const andSize = andRowBytes * size;
  header.writeUInt32LE(xorSize + andSize, 20); // biSizeImage

  const xor = Buffer.alloc(xorSize);
  for (let y = 0; y < size; y += 1) {
    const srcRow = (size - 1 - y) * size * 4;
    for (let x = 0; x < size; x += 1) {
      const si = srcRow + x * 4;
      const di = (y * size + x) * 4;
      xor[di] = rgba[si + 2]; // B
      xor[di + 1] = rgba[si + 1]; // G
      xor[di + 2] = rgba[si]; // R
      xor[di + 3] = rgba[si + 3]; // A
    }
  }

  const and = Buffer.alloc(andSize);
  for (let y = 0; y < size; y += 1) {
    const srcRow = (size - 1 - y) * size * 4;
    const row = y * andRowBytes;
    for (let x = 0; x < size; x += 1) {
      if (rgba[srcRow + x * 4 + 3] < 128) and[row + (x >> 3)] |= 0x80 >> (x & 7);
    }
  }
  return Buffer.concat([header, xor, and]);
}

/** Sastavlja multi-size ICO (PNG za 256, DIB za manje veličine). */
function buildIco(entries) {
  const dir = Buffer.alloc(6 + entries.length * 16);
  dir.writeUInt16LE(0, 0); // reserved
  dir.writeUInt16LE(1, 2); // type = icon
  dir.writeUInt16LE(entries.length, 4);
  let offset = dir.length;
  entries.forEach((entry, i) => {
    const o = 6 + i * 16;
    const dim = entry.size >= 256 ? 0 : entry.size;
    dir.writeUInt8(dim, o);
    dir.writeUInt8(dim, o + 1);
    dir.writeUInt8(0, o + 2);
    dir.writeUInt8(0, o + 3);
    dir.writeUInt16LE(1, o + 4); // planes
    dir.writeUInt16LE(32, o + 6); // bit count
    dir.writeUInt32LE(entry.data.length, o + 8);
    dir.writeUInt32LE(offset, o + 12);
    offset += entry.data.length;
  });
  return Buffer.concat([dir, ...entries.map((e) => e.data)]);
}

async function renderSvgToPngs(svgText) {
  const win = new BrowserWindow({
    show: false,
    width: 300,
    height: 300,
    webPreferences: { offscreen: true, backgroundThrottling: false },
  });
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent('<!doctype html><html><body></body></html>'));
  const svgUrl = 'data:image/svg+xml;base64,' + Buffer.from(svgText, 'utf8').toString('base64');
  const results = await win.webContents.executeJavaScript(
    `(async () => {
      const img = new Image();
      img.src = ${JSON.stringify(svgUrl)};
      await img.decode();
      const sizes = ${JSON.stringify(SIZES)};
      const out = {};
      for (const size of sizes) {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;
        out[size] = {
          png: canvas.toDataURL('image/png').split(',')[1],
          rgba: size <= 128 ? Array.from(data) : null,
        };
      }
      return out;
    })()`,
  );
  return results;
}

app.whenReady().then(async () => {
  try {
    const svgText = await readFile(SVG_PATH, 'utf8');
    const rendered = await renderSvgToPngs(svgText);
    await mkdir(ICON_DIR, { recursive: true });
    const entries = [];
    for (const size of SIZES) {
      const png = Buffer.from(rendered[size].png, 'base64');
      await writeFile(join(ICON_DIR, `${size}.png`), png);
      const data = size >= 256 ? png : rgbaToIcoDib(rendered[size].rgba, size);
      entries.push({ size, data });
      console.log(`  ✓ assets/icons/${size}.png (${png.length} B)`);
    }
    const ico = buildIco(entries);
    await writeFile(ICO_PATH, ico);
    console.log(`  ✓ assets/icon.ico (${ico.length} B; veličine: ${SIZES.join(', ')})`);
    for (const w of BrowserWindow.getAllWindows()) w.destroy();
    app.exit(0);
  } catch (err) {
    console.error('Generiranje ikona nije uspjelo:', err);
    app.exit(1);
  }
});
