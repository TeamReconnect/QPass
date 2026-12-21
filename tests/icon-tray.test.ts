/**
 * N17 testovi: ikona (SVG izvor, PNG 16/24/32, multi-size .ico) i tray izbornik.
 *
 *  - statička provjera da ikone postoje, da PNG-ovi imaju tražene dimenzije
 *    i da .ico sadrži veličine 16, 24, 32, 48, 64, 128, 256
 *  - i18n parnost tray stringova u 5 jezika
 *  - tray izbornik sadrži točno tri stavke (Otvori QPass, Zaključaj sef, Izlaz)
 *  - statička provjera main procesa: Tray referenca, tooltip "QPass", klik/dvoklik,
 *    uništenje pri izlasku, ikona na BrowserWindow, N21 minimize/close ponašanje
 *    (minimize u tray, X zatvara osim uz opciju closeToTray)
 *  - statička provjera electron-builder konfiguracije (ikona + asarUnpack + npmRebuild)
 *
 * Pokretanje: npm run test:icon-tray
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { UI_LANGS } from '../src/shared/context-menu.js';
import {
  TRAY_LABELS,
  TRAY_TOOLTIP,
  buildTrayMenuTemplate,
  type TrayAction,
} from '../src/shared/tray.js';
import { DICTS, LANGS, translate, type I18nKey } from '../src/renderer/i18n.js';

let n = 0;
async function step(name: string, fn: () => Promise<void> | void) {
  const t = performance.now();
  await fn();
  console.log(`  ✓ ${++n}. ${name} (${Math.round(performance.now() - t)} ms)`);
}

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p: string) => readFile(join(ROOT, p), 'utf8');
const readBytes = (p: string) => readFile(join(ROOT, p));
const PNG_SIZES = [16, 24, 32, 48, 64, 128, 256];
const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256];

function pngDimensions(buf: Buffer): { width: number; height: number } {
  assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'PNG signature');
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function icoEntries(buf: Buffer): Array<{ width: number; height: number; bitCount: number; bytes: number; offset: number }> {
  assert.equal(buf.readUInt16LE(0), 0, 'ICO reserved');
  assert.equal(buf.readUInt16LE(2), 1, 'ICO type = icon');
  const count = buf.readUInt16LE(4);
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const o = 6 + i * 16;
    const w = buf.readUInt8(o) || 256;
    const h = buf.readUInt8(o + 1) || 256;
    out.push({
      width: w,
      height: h,
      bitCount: buf.readUInt16LE(o + 6),
      bytes: buf.readUInt32LE(o + 8),
      offset: buf.readUInt32LE(o + 12),
    });
  }
  return out;
}

console.log('QPass — N17 testovi (ikona i tray)\n');

await step('Izvor ikone (SVG) postoji i originalan je (bez vanjskih referenci)', async () => {
  const svg = await read('assets/icon.svg');
  assert.ok(svg.includes('<svg'), 'SVG korijen');
  assert.ok(svg.includes('viewBox="0 0 256 256"'), 'viewBox 256');
  assert.ok(svg.includes('url(#shield)'), 'štit');
  assert.ok(svg.includes('ellipse'), 'orbitalne putanje');
  assert.ok(!/href\s*=\s*["']https?:/i.test(svg), 'nema vanjskih referenci');
  assert.ok(!/url\(\s*["']?https?:/i.test(svg), 'nema vanjskih URL-ova');
});

await step('PNG ikone postoje za 16/24/32 (tray) i ostale veličine, s točnim dimenzijama', async () => {
  for (const size of PNG_SIZES) {
    const buf = await readBytes(`assets/icons/${size}.png`);
    const dim = pngDimensions(buf);
    assert.equal(dim.width, size, `${size}.png širina`);
    assert.equal(dim.height, size, `${size}.png visina`);
    assert.ok(buf.length > 100, `${size}.png nije prazan`);
  }
});

await step('.ico sadrži tražene veličine 16, 24, 32, 48, 64, 128, 256', async () => {
  const buf = await readBytes('assets/icon.ico');
  const entries = icoEntries(buf);
  assert.deepEqual(
    entries.map((e) => e.width).sort((a, b) => a - b),
    [...ICO_SIZES].sort((a, b) => a - b),
    'veličine u ICO',
  );
  for (const e of entries) {
    assert.equal(e.height, e.width, `kvadratna veličina ${e.width}`);
    assert.equal(e.bitCount, 32, `${e.width}: 32-bit`);
    assert.ok(e.bytes > 0, `${e.width}: podaci`);
    assert.ok(e.offset + e.bytes <= buf.length, `${e.width}: granice datoteke`);
  }
  const pngEntry = entries.find((e) => e.width === 256);
  assert.ok(pngEntry, '256 zapis postoji');
  assert.equal(
    buf.subarray(pngEntry!.offset, pngEntry!.offset + 8).toString('hex'),
    '89504e470d0a1a0a',
    '256 zapis je PNG',
  );
});

await step('i18n parnost: svi jezici imaju iste ključeve i tray stringove u 5 jezika', () => {
  const baseKeys = Object.keys(DICTS.hr).sort();
  for (const lang of LANGS) {
    assert.deepEqual(Object.keys(DICTS[lang]).sort(), baseKeys, `${lang}: skup ključeva`);
    for (const key of Object.keys(TRAY_LABELS.hr) as (keyof typeof TRAY_LABELS.hr)[]) {
      assert.ok(key in DICTS[lang], `${lang}: nedostaje ${key}`);
      assert.equal(DICTS[lang][key as I18nKey], TRAY_LABELS[lang][key], `${lang}:${key}`);
      assert.ok(DICTS[lang][key as I18nKey].trim().length > 0, `prazan prijevod ${lang}:${key}`);
      assert.equal(translate(lang, key as I18nKey), TRAY_LABELS[lang][key]);
    }
  }
  assert.deepEqual([...UI_LANGS].sort(), [...LANGS].sort(), 'jezici trayja odgovaraju UI jezicima');
  assert.equal(TRAY_TOOLTIP, 'QPass');
  // Hrvatski je zadani: provjeri očekivane stringove.
  assert.deepEqual(TRAY_LABELS.hr, {
    'tray.open': 'Otvori QPass',
    'tray.lock': 'Zaključaj sef',
    'tray.quit': 'Izlaz',
  });
});

await step('Tray izbornik sadrži točno tri stavke i svaka poziva svoju akciju', () => {
  for (const lang of LANGS) {
    const calls: TrayAction[] = [];
    const template = buildTrayMenuTemplate(TRAY_LABELS[lang], {
      open: () => calls.push('open'),
      lock: () => calls.push('lock'),
      quit: () => calls.push('quit'),
    });
    assert.equal(template.length, 3, `${lang}: tri stavke`);
    assert.deepEqual(template.map((i) => i.id), ['open', 'lock', 'quit']);
    assert.deepEqual(
      template.map((i) => i.label),
      [TRAY_LABELS[lang]['tray.open'], TRAY_LABELS[lang]['tray.lock'], TRAY_LABELS[lang]['tray.quit']],
    );
    for (const item of template) item.click();
    assert.deepEqual(calls, ['open', 'lock', 'quit']);
  }
});

await step('Main proces: Tray referenca, tooltip, klik/dvoklik, ikona prozora i uništenje pri izlasku', async () => {
  const src = await read('src/main/index.ts');
  assert.match(src, /let tray: Tray \| null = null;/, 'tray referenca na modulu');
  assert.match(src, /tray = new Tray\(loadTrayIcon\(\)\)/, 'Tray se kreira');
  assert.match(src, /tray\.setToolTip\(TRAY_TOOLTIP\)/, 'tooltip "QPass"');
  assert.match(src, /tray\.on\('click', \(\) => showMainWindow\(\)\)/, 'klik otvara prozor');
  assert.match(src, /tray\.on\('double-click', \(\) => showMainWindow\(\)\)/, 'dvoklik otvara prozor');
  assert.match(src, /icon: windowIconPath\(\),/, 'ikona na BrowserWindow');
  assert.match(src, /process\.platform === 'win32' \? assetPath\('icon\.ico'\)/, 'ico za Windows');
  assert.match(src, /createTray\(\);/, 'createTray u whenReady');
  assert.match(src, /uiLang = a\.lang;\s*\n\s*refreshTrayMenu\(\);/, 'jezik osvježava izbornik trayja');
  assert.match(src, /before-quit[\s\S]*?tray\?\.destroy\(\);\s*\n\s*tray = null;/, 'tray se uništava pri izlasku');
  assert.match(src, /lock: \(\) => \{ vault\.lock\('manual'\); \}/, 'Zaključaj sef zaključava sef');
  assert.match(src, /quit: \(\) => \{ app\.quit\(\); \}/, 'Izlaz zatvara aplikaciju');
  assert.match(src, /window-all-closed[\s\S]*?app\.quit\(\)/, 'zatvaranje zadnjeg prozora i dalje izlazi iz aplikacije');
  // N21: minimize skriva u tray, X poštuje opciju closeToTray i bez nje zatvara aplikaciju.
  assert.match(src, /win\.on\('minimize',[\s\S]*?requestWindowAction\('minimize'\)/, 'minimize skriva u tray');
  assert.match(src, /win\.on\('close',[\s\S]*?decideWindowAction\('close'/, 'X poštuje odluku closeToTray');
  assert.match(src, /win\.on\('close',[\s\S]*?e\.preventDefault\(\)/, 'X se blokira kad skriva u tray');
  assert.match(src, /function hideMainWindowToTray[\s\S]*?win\.hide\(\)/, 'skrivanje u tray koristi win.hide()');
  assert.match(src, /function showMainWindow[\s\S]*?win\.restore\(\)[\s\S]*?win\.show\(\)[\s\S]*?win\.focus\(\)/, 'vraćanje prozora: restore + show + focus');
});

await step('electron-builder: ikona (exe/installer/portable), asarUnpack za nativne module i npmRebuild', async () => {
  const yml = (await read('electron-builder.yml')).replace(/\r\n/g, '\n');
  assert.match(yml, /^npmRebuild: false$/m, 'npmRebuild: false');
  assert.match(yml, /^win:\n(?:.*\n)*?  icon: assets\/icon\.ico$/m, 'win.icon');
  assert.match(yml, /installerIcon: assets\/icon\.ico/, 'NSIS installerIcon');
  assert.match(yml, /uninstallerIcon: assets\/icon\.ico/, 'NSIS uninstallerIcon');
  assert.match(yml, /installerHeaderIcon: assets\/icon\.ico/, 'NSIS installerHeaderIcon');
  assert.match(yml, /- assets\/\*\*\/\*/, 'assets u paketu');
  for (const mod of [
    'node_modules/get-windows/**',
    'node_modules/@nut-tree-fork/libnut-win32/**',
    'node_modules/koffi/**',
    'node_modules/@koromix/koffi-win32-x64/**',
  ]) {
    assert.ok(yml.includes(`- ${mod}`), `asarUnpack: ${mod}`);
  }
});

console.log(`\nSve provjere prošle (${n} koraka).`);
