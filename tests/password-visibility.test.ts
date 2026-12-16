/**
 * N14 testovi: prikaz/skrivanje lozinke u formi zapisa (čista funkcija stanja)
 * i parnost i18n ključeva u svih 5 jezika.
 * Pokretanje: npm run test:password-visibility
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  INITIAL_PASSWORD_VISIBLE,
  reducePasswordVisibility,
  type PasswordVisibilityEvent,
} from '../src/renderer/lib/password-visibility.js';
import { DICTS, LANGS, translate } from '../src/renderer/i18n.js';

let n = 0;
async function step(name: string, fn: () => Promise<void> | void) {
  const t = performance.now();
  await fn();
  console.log(`  ✓ ${++n}. ${name} (${Math.round(performance.now() - t)} ms)`);
}

console.log('QPass — N14 testovi (prikaz/skrivanje lozinke)\n');

await step('Lozinka je po defaultu skrivena', () => {
  assert.equal(INITIAL_PASSWORD_VISIBLE, false);
});

await step('Toggle mijenja vidljivost u oba smjera', () => {
  assert.equal(reducePasswordVisibility(false, 'toggle'), true);
  assert.equal(reducePasswordVisibility(true, 'toggle'), false);
});

await step('Generiraj uvijek prikaže lozinku', () => {
  assert.equal(reducePasswordVisibility(false, 'generate'), true);
  assert.equal(reducePasswordVisibility(true, 'generate'), true);
});

await step('Zatvaranje, zaključavanje i blur sakrivaju lozinku', () => {
  const hideEvents: PasswordVisibilityEvent[] = ['close', 'lock', 'blur'];
  for (const ev of hideEvents) {
    assert.equal(reducePasswordVisibility(true, ev), false, `${ev} mora sakriti`);
    assert.equal(reducePasswordVisibility(false, ev), false, `${ev} ostaje sakriveno`);
  }
});

await step('Stanje prikaza nije perzistirano i forma je povezana na sve okidače', async () => {
  const helper = await readFile('src/renderer/lib/password-visibility.ts', 'utf8');
  const editor = await readFile('src/renderer/components/EntryEditor.tsx', 'utf8');
  for (const src of [helper, editor]) {
    assert.equal(src.includes('localStorage'), false, 'prikaz se ne smije spremati u localStorage');
    assert.equal(src.includes('sessionStorage'), false, 'prikaz se ne smije spremati u sessionStorage');
  }
  assert.ok(editor.includes('reducePasswordVisibility'), 'editor koristi čistu funkciju stanja');
  assert.ok(editor.includes("addEventListener('blur'"), 'blur sakriva lozinku');
  assert.ok(editor.includes('onLocked'), 'lock sakriva lozinku');
  assert.ok(editor.includes('hideAndClose'), 'zatvaranje sakriva lozinku');
  assert.ok(editor.includes("type={showPassword ? 'text' : 'password'}"), 'input mijenja type');
  assert.ok(editor.includes('entry.showPassword') && editor.includes('entry.hidePassword'), 'gumb je lokaliziran');
});

await step('i18n parnost: svi jezici imaju iste ključeve i prijevod za prikaži/sakrij', () => {
  const baseKeys = Object.keys(DICTS.hr).sort();
  for (const lang of LANGS) {
    assert.deepEqual(Object.keys(DICTS[lang]).sort(), baseKeys, `${lang}: skup ključeva mora biti jednak`);
    for (const key of ['entry.showPassword', 'entry.hidePassword'] as const) {
      const text = translate(lang, key);
      assert.ok(text.length > 0, `${lang}: ${key} ne smije biti prazan`);
      assert.notEqual(text, key, `${lang}: ${key} mora biti preveden`);
    }
    assert.notEqual(
      translate(lang, 'entry.showPassword'),
      translate(lang, 'entry.hidePassword'),
      `${lang}: prikaži i sakrij moraju biti različiti`,
    );
  }
});

console.log('\nSvi N14 testovi prošli. ✔');
