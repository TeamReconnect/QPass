/**
 * QPass Bridge — popup logika.
 * Traži zapise za aktivni tab, prikazuje ih i popunjava na klik.
 * Sve mrežne pozive obavlja background service worker.
 */

const listEl = document.getElementById('list');
const msgEl = document.getElementById('msg');
const configEl = document.getElementById('config');
const toggleEl = document.getElementById('toggle');
const portEl = document.getElementById('port');
const tokenEl = document.getElementById('token');
const saveEl = document.getElementById('save');

/** @param {string} text @param {'ok'|'err'|''} kind */
function showMsg(text, kind = '') {
  msgEl.textContent = text;
  msgEl.className = `msg ${kind}`;
}

async function activeHostname() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.url) return null;
  try {
    const url = new URL(tab.url);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.hostname;
  } catch {
    return null;
  }
}

async function fillActiveTab(entry) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    showMsg('Nema aktivnog taba.', 'err');
    return;
  }
  try {
    const res = await chrome.tabs.sendMessage(tab.id, { type: 'QPASS_FILL', entry });
    if (res?.ok) {
      showMsg('Popunjeno.', 'ok');
      setTimeout(() => window.close(), 500);
    } else {
      showMsg(res?.error ?? 'Popunjavanje nije uspjelo.', 'err');
    }
  } catch {
    showMsg('Osvježite stranicu i pokušajte ponovno.', 'err');
  }
}

/** @param {{id:string,title:string,username:string,password:string}} entry */
function renderEntry(entry) {
  const el = document.createElement('div');
  el.className = 'entry';
  const left = document.createElement('div');
  const name = document.createElement('div');
  name.className = 'name';
  name.textContent = entry.title;
  const user = document.createElement('div');
  user.className = 'user';
  user.textContent = entry.username || '(bez korisnika)';
  left.append(name, user);
  el.append(left);
  el.addEventListener('click', () => void fillActiveTab(entry));
  return el;
}

async function load() {
  listEl.replaceChildren();
  const hostname = await activeHostname();
  if (!hostname) {
    showMsg('Ova stranica ne podržava popunjavanje.', 'err');
    return;
  }

  const res = await chrome.runtime.sendMessage({ type: 'QPASS_MATCH', hostname });
  if (!res?.ok) {
    showMsg(res?.error ?? 'Most nije dostupan.', 'err');
    configEl.classList.remove('hidden');
    return;
  }
  if (res.entries.length === 0) {
    showMsg(`Nema zapisa za ${hostname}.`, '');
    return;
  }
  showMsg(`${res.entries.length} zapis(a) za ${hostname}.`, 'ok');
  for (const e of res.entries) listEl.append(renderEntry(e));
}

toggleEl.addEventListener('click', () => configEl.classList.toggle('hidden'));

saveEl.addEventListener('click', async () => {
  const port = Number(portEl.value);
  const token = tokenEl.value.trim();
  if (!Number.isInteger(port) || port <= 0 || port > 65535 || !token) {
    showMsg('Unesite ispravan port i token.', 'err');
    return;
  }
  const res = await chrome.runtime.sendMessage({ type: 'QPASS_SAVE_CONFIG', config: { port, token } });
  if (res?.ok) {
    showMsg('Veza spremljena.', 'ok');
    configEl.classList.add('hidden');
    void load();
  } else {
    showMsg(res?.error ?? 'Spremanje nije uspjelo.', 'err');
  }
});

void load();
