/**
 * N15 testovi: About dostupan s lock screena (link "O aplikaciji · Pomoć · EULA"),
 * uklonjen iz sidebara otključanog sefa, gumb "Natrag" vraća na lock screen,
 * drag & drop .qpass na lock screenu ostaje netaknut, i18n parnost 5 jezika.
 * Pokretanje: npm run test:about
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DICTS, LANGS, translate, type I18nKey } from '../src/renderer/i18n.js';

let n = 0;
async function step(name: string, fn: () => Promise<void> | void) {
  const t = performance.now();
  await fn();
  console.log(`  ✓ ${++n}. ${name} (${Math.round(performance.now() - t)} ms)`);
}

console.log('QPass — N15 testovi (About s lock screena)\n');

const read = (p: string) => readFile(p, 'utf8');

await step('i18n parnost: svi jezici imaju iste ključeve i prijevode za About/Back', () => {
  const baseKeys = Object.keys(DICTS.hr).sort();
  for (const lang of LANGS) {
    assert.deepEqual(Object.keys(DICTS[lang]).sort(), baseKeys, `${lang}: skup ključeva mora biti jednak`);
  }
  const keys: I18nKey[] = [
    'about.tabAbout',
    'about.tabHelp',
    'about.tabEula',
    'about.back',
    'about.lockLinksLabel',
  ];
  for (const lang of LANGS) {
    for (const key of keys) {
      const text = translate(lang, key);
      assert.ok(text.length > 0, `${lang}: ${key} ne smije biti prazan`);
      assert.notEqual(text, key, `${lang}: ${key} mora biti preveden`);
    }
  }
});

await step('About gumb "Natrag" i oznaka linkova razlikuju se po jezicima', () => {
  const backs = new Set(LANGS.map((l) => translate(l, 'about.back')));
  assert.equal(backs.size, LANGS.length, 'svaki jezik ima svoj prijevod za Natrag');
  const labels = new Set(LANGS.map((l) => translate(l, 'about.lockLinksLabel')));
  assert.equal(labels.size, LANGS.length, 'svaki jezik ima svoj aria-label za linkove');
});

await step('sidebar otključanog sefa više nema stavku About', async () => {
  const vaultView = await read('src/renderer/components/VaultView.tsx');
  const types = await read('src/renderer/types.ts');
  assert.equal(vaultView.includes('AboutView'), false, 'VaultView ne smije uvoziti/prikazivati AboutView');
  assert.equal(vaultView.includes("setView('about')"), false, 'sidebar ne smije imati gumb About');
  assert.equal(vaultView.includes("view === 'about'"), false, 'VaultView ne smije renderirati About');
  assert.equal(vaultView.includes('O aplikaciji'), false, 'sidebar ne smije sadržavati tekst O aplikaciji');
  assert.ok(vaultView.includes("setView('vault')") && vaultView.includes("setView('settings')"), 'ostale stavke sidebara ostaju');
  assert.ok(!types.includes("'about'"), 'View tip više ne uključuje about');
});

await step('lock screen nudi linkove O aplikaciji · Pomoć · EULA koji otvaraju About', async () => {
  const lock = await read('src/renderer/components/LockScreen.tsx');
  assert.ok(lock.includes('onOpenAbout'), 'LockScreen prima onOpenAbout');
  assert.ok(lock.includes("onOpenAbout('about')"), 'link O aplikaciji');
  assert.ok(lock.includes("onOpenAbout('help')"), 'link Pomoć');
  assert.ok(lock.includes("onOpenAbout('eula')"), 'link EULA');
  assert.ok(lock.includes("t('about.tabAbout')") && lock.includes("t('about.tabHelp')") && lock.includes("t('about.tabEula')"), 'nazivi linkova su lokalizirani');
  assert.ok(lock.includes('lock-about-links'), 'linkovi imaju vlastiti kontejner ispod kartice');
  assert.ok(lock.includes("t('about.lockLinksLabel')"), 'aria-label linkova je lokaliziran');
  const unlockEnd = lock.indexOf('drop-hint');
  const linksAt = lock.indexOf('lock-about-links');
  assert.ok(linksAt > 0 && linksAt < unlockEnd, 'linkovi su iznad drop-hint retka, ispod kartice');
});

await step('lock screen i dalje prihvaća drag & drop .qpass datoteke', async () => {
  const lock = await read('src/renderer/components/LockScreen.tsx');
  for (const token of [
    'onDrop={onDrop}',
    'onDragEnter=',
    'onDragOver=',
    'onDragLeave=',
    'function onDrop',
    'VAULT_EXTENSIONS',
    'window.qvault.pathForFile(file)',
    'drop-overlay',
  ]) {
    assert.ok(lock.includes(token), `LockScreen mora zadržati: ${token}`);
  }
  const rootAt = lock.indexOf('className={`lock-screen');
  const dropAt = lock.indexOf('onDrop={onDrop}');
  const linksAt = lock.indexOf('lock-about-links');
  assert.ok(rootAt >= 0 && dropAt > rootAt && linksAt > dropAt, 'drop handler je na korijenu lock screena, linkovi su unutar njega');
});

await step('AboutView čuva sadržaj (kartice, jezik) i dodaje gumb Natrag kad je zadan onBack', async () => {
  const about = await read('src/renderer/components/AboutView.tsx');
  for (const token of [
    "t('about.tabAbout')",
    "t('about.tabHelp')",
    "t('about.tabEula')",
    "t('about.language')",
    'setLang(',
    'window.qvault.appInfo()',
    'window.qvault',
    '.appDoc(',
    'initialTab',
    'onBack',
    "t('about.back')",
  ]) {
    assert.ok(about.includes(token), `AboutView mora sadržavati: ${token}`);
  }
});

await step('App povezuje lock screen → About → Natrag na lock screen', async () => {
  const app = await read('src/renderer/App.tsx');
  assert.ok(app.includes("import { AboutView, type AboutTab }"), 'App uvozi AboutView');
  assert.ok(app.includes("lockedPage === 'about'"), 'App prikazuje About dok je sef zaključan');
  assert.ok(app.includes('onBack={() => setLockedPage(\'lock\')}'), 'Natrag vraća na lock screen');
  assert.ok(app.includes('onOpenAbout={(tab) =>'), 'LockScreen dobiva onOpenAbout');
  assert.ok(app.includes('initialTab={aboutTab}'), 'About se otvara na odabranoj kartici');
  assert.ok(app.includes("setLockedPage('lock')"), 'zaključavanje resetira prikaz na lock screen');
});

console.log('\nSvi N15 testovi prošli. ✔');
