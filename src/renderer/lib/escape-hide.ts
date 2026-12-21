/**
 * N21 — čista odluka što Escape radi u glavnom prozoru.
 *
 * Escape skriva prozor u tray samo kad nema otvorenog modala, forme zapisa
 * (EntryEditor) ni aktivnog unosa u tekstualno polje; inače se ne radi ništa
 * (ponašanje kao dosad).
 */
export interface EscapeContext {
  key: string;
  hasModal: boolean;
  hasEntryForm: boolean;
  isEditable: boolean;
  repeat?: boolean;
}

export type EscapeAction = 'hide' | 'ignore';

export function decideEscapeAction(ctx: EscapeContext): EscapeAction {
  if (ctx.key !== 'Escape' || ctx.repeat) return 'ignore';
  if (ctx.hasModal || ctx.hasEntryForm || ctx.isEditable) return 'ignore';
  return 'hide';
}

/** Aktivni element je polje za unos (input, textarea, select ili contenteditable). */
export function isEditableElement(el: unknown): boolean {
  if (!el || typeof el !== 'object') return false;
  const candidate = el as { tagName?: unknown; isContentEditable?: unknown };
  if (typeof candidate.tagName === 'string') {
    const tag = candidate.tagName.toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  }
  return candidate.isContentEditable === true;
}
