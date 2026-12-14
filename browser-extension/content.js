/**
 * QPass Bridge — content script.
 *
 * Minimalna, neinvazivna integracija:
 *  - pronalazi polja za prijavu na trenutnoj stranici,
 *  - na zahtjev (klik u popup-u) pita most za zapise za trenutnu domenu,
 *  - popunjava JEDAN odabrani zapis; nikad ne popunjava automatski bez
 *    eksplicitne korisničke radnje.
 *
 * Lozinka se postavlja izravno u DOM polje i ne ostaje u nikakvoj varijabli
 * na `window`-u niti se šalje bilo kamo osim natrag u polje.
 */

const QPASS_ATTR = 'data-qpass-filled';

/** @returns {{user: HTMLInputElement|null, pass: HTMLInputElement|null}} */
function findLoginFields() {
  const passwords = Array.from(document.querySelectorAll('input[type="password"]')).filter(
    (el) => !el.disabled && el.offsetParent !== null,
  );
  const pass = passwords[0] ?? null;

  let user = null;
  if (pass) {
    // Najbliži tekstualni input PRIJE polja za lozinku u istom formu.
    const form = pass.form ?? document;
    const inputs = Array.from(form.querySelectorAll('input')).filter((el) => {
      const t = (el.getAttribute('type') ?? 'text').toLowerCase();
      return (t === 'text' || t === 'email' || t === 'tel') && !el.disabled;
    });
    const idx = inputs.findIndex((el) => el.compareDocumentPosition(pass) & Node.DOCUMENT_POSITION_FOLLOWING);
    user = idx > 0 ? inputs[idx - 1] : inputs[0] ?? null;
  }
  return { user, pass };
}

/** Postavlja vrijednost tako da React/Vue kontrolirani inputi registriraju promjenu. */
function setNativeValue(el, value) {
  const proto = Object.getPrototypeOf(el);
  const desc = Object.getOwnPropertyDescriptor(proto, 'value');
  if (desc && desc.set) desc.set.call(el, value);
  else el.value = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

/** @param {{username: string, password: string}} entry */
function fillEntry(entry) {
  const { user, pass } = findLoginFields();
  if (!pass) return { ok: false, error: 'Nema polja za lozinku na ovoj stranici.' };
  if (user && entry.username) setNativeValue(user, entry.username);
  setNativeValue(pass, entry.password);
  pass.setAttribute(QPASS_ATTR, '1');
  return { ok: true };
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || typeof msg !== 'object') return false;

  if (msg.type === 'QPASS_PING') {
    const { pass } = findLoginFields();
    sendResponse({ ok: true, hasPasswordField: pass !== null });
    return false;
  }

  if (msg.type === 'QPASS_FILL' && msg.entry) {
    sendResponse(fillEntry(msg.entry));
    return false;
  }

  return false;
});
