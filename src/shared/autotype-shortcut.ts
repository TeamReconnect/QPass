/**
 * N22 — validacija globalnog Auto-Type prečaca (čista logika bez Node/Electron).
 *
 * Pravila: barem jedan modifikator (Ctrl/Alt/Shift/…), završna tipka je slovo,
 * broj ili F1–F12, a Ctrl+Alt+Delete je izričito zabranjen.
 */
export type AutoTypeShortcutErrorCode = 'modifier-required' | 'ctrl-alt-delete' | 'invalid';

export type AutoTypeShortcutValidation =
  | { ok: true; value: string }
  | { ok: false; code: AutoTypeShortcutErrorCode };

const MODIFIERS = new Set([
  'cmdorctrl',
  'commandorcontrol',
  'ctrl',
  'control',
  'alt',
  'shift',
  'cmd',
  'command',
  'super',
  'meta',
]);

const ACCELERATOR_RE =
  /^(?:(?:CmdOrCtrl|CommandOrControl|Ctrl|Control|Alt|Shift|Cmd|Command|Super|Meta)\+){1,4}(?:[A-Za-z]|\d|F(?:[1-9]|1[0-2]))$/;

export function validateAutoTypeShortcut(raw: string): AutoTypeShortcutValidation {
  const value = raw.trim();
  if (value.length === 0) return { ok: false, code: 'invalid' };

  const parts = value.split('+');
  const key = parts[parts.length - 1] ?? '';
  const modifiers = parts.slice(0, -1);
  const normalized = modifiers.map((m) => m.toLowerCase());

  if (modifiers.length === 0 || normalized.some((m) => !MODIFIERS.has(m))) {
    return { ok: false, code: 'modifier-required' };
  }

  const hasCtrl = normalized.some((m) => m === 'ctrl' || m === 'control' || m === 'cmdorctrl' || m === 'commandorcontrol');
  const hasAlt = normalized.includes('alt');
  const isDelete = key.toLowerCase() === 'delete' || key.toLowerCase() === 'del';
  if (isDelete && hasCtrl && hasAlt) return { ok: false, code: 'ctrl-alt-delete' };

  if (!ACCELERATOR_RE.test(value)) return { ok: false, code: 'invalid' };
  return { ok: true, value };
}
