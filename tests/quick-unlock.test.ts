/**
 * N8/F2 testovi: "Brzo otključavanje (Windows račun)" — platformski nazivi,
 * upozorenje u UI-ju, zadano isključeno stanje i i18n stringovi u svih 5 jezika.
 * Pokretanje: npm run test:quick-unlock
 */
import assert from 'node:assert/strict';
import {
  QUICK_UNLOCK_DESC_KEY,
  QUICK_UNLOCK_TITLE_KEY,
  quickUnlockButtonKey,
  quickUnlockVariant,
  shouldShowQuickUnlock,
} from '../src/renderer/lib/quick-unlock.js';
import { DICTS, LANGS, type I18nKey } from '../src/renderer/i18n.js';

let n = 0;
async function step(name: string, fn: () => Promise<void> | void) {
  const t = performance.now();
  await fn();
  console.log(`  ✓ ${++n}. ${name} (${Math.round(performance.now() - t)} ms)`);
}

async function main() {
  console.log('N8/F2 — Brzo otključavanje (Windows račun)');

  await step('platforma → varijanta (win32/macOS/ostalo)', () => {
    assert.equal(quickUnlockVariant('win32'), 'win');
    assert.equal(quickUnlockVariant('darwin'), 'mac');
    assert.equal(quickUnlockVariant('linux'), 'other');
    assert.equal(quickUnlockVariant(''), 'other');
  });

  await step('gumb na ekranu za otključavanje: Windows/ostalo generički, macOS Touch ID', () => {
    assert.equal(quickUnlockButtonKey('win32'), 'quickUnlock.button');
    assert.equal(quickUnlockButtonKey('linux'), 'quickUnlock.button');
    assert.equal(quickUnlockButtonKey('darwin'), 'quickUnlock.buttonMac');
  });

  await step('zadano isključeno: gumb se prikazuje samo kad je značajka dostupna I izričito omogućena', () => {
    assert.equal(shouldShowQuickUnlock(null), false);
    assert.equal(shouldShowQuickUnlock(undefined), false);
    // novo računalo / svježa instalacija: dostupno, ali spremnik ne postoji → isključeno
    assert.equal(shouldShowQuickUnlock({ available: true, enabled: false }), false);
    assert.equal(shouldShowQuickUnlock({ available: false, enabled: true }), false);
    assert.equal(shouldShowQuickUnlock({ available: true, enabled: true }), true);
  });

  await step('svi quickUnlock ključevi postoje i nisu prazni u svih 5 jezika', () => {
    const keys: I18nKey[] = [
      ...Object.values(QUICK_UNLOCK_TITLE_KEY),
      ...Object.values(QUICK_UNLOCK_DESC_KEY),
      'quickUnlock.enabled',
      'quickUnlock.disabled',
      'quickUnlock.enable',
      'quickUnlock.disable',
      'quickUnlock.unavailable',
      'quickUnlock.portable',
      'quickUnlock.button',
      'quickUnlock.buttonMac',
      'quickUnlock.unlocking',
      'quickUnlock.unlockFailed',
    ];
    for (const lang of LANGS) {
      for (const key of keys) {
        assert.ok(key in DICTS[lang], `nedostaje ${lang}:${key}`);
        assert.ok(DICTS[lang][key].trim().length > 0, `prazan prijevod ${lang}:${key}`);
      }
    }
  });

  await step('Windows naziv i opis ne tvrde Windows Hello ni biometriju; opis sadrži DPAPI upozorenje', () => {
    for (const lang of LANGS) {
      const title = DICTS[lang][QUICK_UNLOCK_TITLE_KEY.win];
      assert.equal(/hello|biometr/i.test(title), false, `${lang}: naziv ne smije tvrditi Hello/biometriju`);
      assert.equal(/windows/i.test(title), true, `${lang}: naziv mora označiti Windows račun`);
      const desc = DICTS[lang][QUICK_UNLOCK_DESC_KEY.win];
      assert.equal(/dpapi/i.test(desc), true, `${lang}: opis mora objasniti DPAPI zaštitu`);
      assert.equal(desc.length > 80, true, `${lang}: upozorenje mora biti dovoljno jasno`);
    }
  });

  await step('about.biometrics u svih 5 jezika ne spominje Windows Hello kao značajku', () => {
    for (const lang of LANGS) {
      const text = DICTS[lang]['about.biometrics'];
      assert.equal(/hello/i.test(text), false, `${lang}: about.biometrics ne smije tvrditi Windows Hello`);
      assert.equal(/otključavanje|unlock|entsperr|déverrouillage|sblocco/i.test(text), true, `${lang}: mora opisati brzo otključavanje`);
    }
  });

  await step('prijevodi naziva/opisa su međusobno različiti (svaki jezik ima svoj tekst)', () => {
    const winTitles = new Set(LANGS.map((l) => DICTS[l][QUICK_UNLOCK_TITLE_KEY.win]));
    assert.equal(winTitles.size, LANGS.length);
    const winDescs = new Set(LANGS.map((l) => DICTS[l][QUICK_UNLOCK_DESC_KEY.win]));
    assert.equal(winDescs.size, LANGS.length);
  });

  console.log(`\nSvi N8/F2 testovi prošli (${n}).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
