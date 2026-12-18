/**
 * N15 testovi: About dostupan s lock screena (link "O aplikaciji · Pomoć · EULA"),
 * uklonjen iz sidebara otključanog sefa, gumb "Natrag" vraća na lock screen,
 * drag & drop .qpass na lock screenu ostaje netaknut, i18n parnost 5 jezika.
 * Pokretanje: npm run test:about
 */
import assert from 'node:assert/strict';
import { access, readdir, readFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DICTS, LANGS, translate, type I18nKey } from '../src/renderer/i18n.js';
import { resolveAppDocFile } from '../src/main/app-doc.js';
import { APP_DOC_LANGS } from '../src/shared/ipc.js';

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

await step('N18: HELP i EULA postoje samo na HR i EN; de/fr/it appDoc vraća engleski, hr hrvatski', async () => {
  const removed = [
    'EULA_DE.md', 'EULA_FR.md', 'EULA_IT.md',
    'HELP_DE.md', 'HELP_FR.md', 'HELP_IT.md',
    'docs/README.de.md', 'docs/README.fr.md', 'docs/README.it.md',
  ];
  // Obrisane datoteke ne smiju postojati.
  for (const gone of removed) {
    await assert.rejects(access(gone), `${gone} mora biti obrisan`);
  }
  const enEula = await read('EULA.md');
  const hrEula = await read('EULA_HR.md');
  assert.ok(enEula.startsWith('# QPass — License Notice and Disclaimer'), 'EULA.md je engleska');
  assert.ok(hrEula.startsWith('# QPass — Obavijest o licenci i odricanje odgovornosti'), 'EULA_HR.md je hrvatska');
  const enHelp = await read('HELP.md');
  const hrHelp = await read('HELP_HR.md');
  assert.ok(enHelp.startsWith('# QPass — Help and Security Tips'), 'HELP.md je engleski');
  assert.ok(hrHelp.startsWith('# QPass — Pomoć i sigurnosni savjeti'), 'HELP_HR.md je hrvatski');

  // appDoc razrješavanje po jeziku: hr → HR datoteka, svi ostali (en, de, fr, it) → engleska.
  for (const kind of ['eula', 'help'] as const) {
    const enFile = kind === 'eula' ? 'EULA.md' : 'HELP.md';
    const hrFile = kind === 'eula' ? 'EULA_HR.md' : 'HELP_HR.md';
    const enContent = kind === 'eula' ? enEula : enHelp;
    const hrContent = kind === 'eula' ? hrEula : hrHelp;
    assert.equal(resolveAppDocFile(kind, 'hr'), hrFile, `${kind}: hr → ${hrFile}`);
    assert.equal(await read(resolveAppDocFile(kind, 'hr')), hrContent, `${kind}: hr vraća hrvatski sadržaj`);
    for (const lang of ['en', 'de', 'fr', 'it'] as const) {
      assert.equal(resolveAppDocFile(kind, lang), enFile, `${kind}: ${lang} → ${enFile}`);
      assert.equal(
        await read(resolveAppDocFile(kind, lang)),
        enContent,
        `${kind}: ${lang} appDoc vraća engleski sadržaj`,
      );
    }
    for (const lang of APP_DOC_LANGS) {
      await access(resolveAppDocFile(kind, lang));
    }
  }

  // Main koristi fallback funkciju; README/HELP/EULA ne sadrže reference na obrisane datoteke.
  const main = await read('src/main/index.ts');
  assert.ok(main.includes('resolveAppDocFile(a.kind, a.lang)'), 'main koristi resolveAppDocFile');
  for (const doc of ['README.md', 'docs/README.hr.md', 'HELP.md', 'HELP_HR.md', 'EULA.md', 'EULA_HR.md']) {
    const text = await read(doc);
    for (const gone of removed) {
      assert.ok(!text.includes(gone), `${doc} ne smije sadržavati ${gone}`);
    }
    if (doc === 'README.md' || doc === 'docs/README.hr.md') {
      // README ne smije tvrditi da dokumentacija postoji na DE/FR/IT.
      assert.ok(!/Deutsch|Français|Italiano|njemačk|francus|talijan/i.test(text), `${doc}: nema tvrdnji o DE/FR/IT dokumentaciji`);
    }
  }
  // EULA/HELP HR datoteke ostaju u paketu (globovi u electron-builder.yml).
  const yml = await read('electron-builder.yml');
  assert.ok(yml.includes('- EULA.md') && yml.includes('- EULA_*.md'), 'electron-builder uključuje EULA.md i EULA_*.md');
  assert.ok(yml.includes('- HELP.md') && yml.includes('- HELP_*.md'), 'electron-builder uključuje HELP.md i HELP_*.md');

  // Statička provjera cijelog repoa: nema referenci na uklonjene datoteke (osim ovog testa).
  const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
  const SKIP_DIRS = new Set(['node_modules', 'dist', 'release', '.git', '.agent', '.workbuddy-ai', 'assets', 'scripts']);
  const TEXT_EXT = new Set(['.md', '.ts', '.tsx', '.js', '.cjs', '.mjs', '.json', '.yml', '.yaml', '.html', '.css', '.txt']);
  const selfPath = fileURLToPath(import.meta.url);
  const hits: string[] = [];
  async function walk(dir: string): Promise<void> {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name) || entry.name.startsWith('release')) continue;
        await walk(join(dir, entry.name));
      } else if (entry.isFile()) {
        const full = join(dir, entry.name);
        if (full === selfPath || entry.name === 'package-lock.json') continue;
        if (!TEXT_EXT.has(extname(entry.name))) continue;
        const text = await readFile(full, 'utf8');
        for (const gone of removed) {
          if (text.includes(gone)) hits.push(`${full.replace(ROOT + '\\', '').replace(ROOT + '/', '')}: ${gone}`);
        }
      }
    }
  }
  await walk(ROOT);
  assert.deepEqual(hits, [], `reference na uklonjene datoteke: ${hits.join(', ')}`);
});

await step('D3: SECURITY.md (EN) i SECURITY_HR.md (HR) bez DE/FR/IT; dokumentacija i paket ih uključuju', async () => {
  const en = await read('SECURITY.md');
  const hr = await read('SECURITY_HR.md');
  assert.ok(en.startsWith('# QPass — Security Policy'), 'SECURITY.md je engleski');
  assert.ok(hr.startsWith('# QPass — Sigurnosna politika'), 'SECURITY_HR.md je hrvatski');
  for (const gone of ['Teil 3', 'Partie 4', 'Parte 5', 'Sicherheitsrichtlinie', 'Politique de sécurité', 'Politica di sicurezza']) {
    assert.ok(!en.includes(gone), `SECURITY.md ne smije sadržavati: ${gone}`);
    assert.ok(!hr.includes(gone), `SECURITY_HR.md ne smije sadržavati: ${gone}`);
  }
  assert.ok(!/Deutsch|Français|Italiano|njemačk|francus|talijan/i.test(en + hr), 'politika nema DE/FR/IT sadržaja');
  assert.ok(hr.includes('Last synced with QPass v1.2.2'), 'HR politika ima oznaku usklađenosti');
  assert.ok(en.includes('7 days') && en.includes('90 days'), 'EN politika: potvrda u 7 dana, 90 dana otkrivanja');
  assert.ok(hr.includes('7 dana') && hr.includes('90 dana'), 'HR politika: potvrda u 7 dana, 90 dana otkrivanja');
  assert.ok(en.includes('no independent security audit') && hr.includes('nije obavljena'), 'nije obavljena neovisna revizija');
  assert.ok(en.includes('local-only') && hr.includes('samo lokalno'), 'zero-knowledge definiran kao lokalno');

  const yml = await read('electron-builder.yml');
  assert.ok(yml.includes('- SECURITY.md') && yml.includes('- SECURITY_*.md'), 'electron-builder uključuje SECURITY.md i SECURITY_*.md');

  for (const doc of ['README.md', 'docs/README.hr.md', 'HELP.md', 'HELP_HR.md', 'PRIVACY.md']) {
    const text = await read(doc);
    assert.ok(text.includes('SECURITY_HR.md'), `${doc} upućuje na SECURITY_HR.md`);
  }
  const README_EN = await read('README.md');
  const README_HR = await read('docs/README.hr.md');
  assert.ok(README_EN.includes('(./SECURITY_HR.md)'), 'EN README linka HR politiku');
  assert.ok(README_HR.includes('(../SECURITY_HR.md)'), 'HR README linka HR politiku');

  // Nijedan dokument ne smije upućivati na nepostojeće jezične inačice politike.
  for (const gone of ['SECURITY_DE.md', 'SECURITY_FR.md', 'SECURITY_IT.md']) {
    for (const doc of ['README.md', 'docs/README.hr.md', 'HELP.md', 'HELP_HR.md', 'PRIVACY.md', 'EULA.md', 'EULA_HR.md', 'SECURITY.md', 'SECURITY_HR.md']) {
      const text = await read(doc);
      assert.ok(!text.includes(gone), `${doc} ne smije sadržavati ${gone}`);
    }
  }
});

console.log('\nSvi N15 testovi prošli. ✔');
