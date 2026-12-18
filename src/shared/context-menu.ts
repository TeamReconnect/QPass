/**
 * N16 — kontekstni izbornik za polja za unos (main proces) i njegove oznake.
 *
 * Modul je čist (bez Electron importa) da bi bio testabilan u Node testovima.
 * Oznake su iste kao u renderer i18n rječniku (DICTS) — renderer ih uvozi i
 * ugrađuje u svoj rječnik, pa su svi jezici i parnost pokriveni na jednom mjestu.
 */
export const UI_LANGS = ['hr', 'en', 'de', 'fr', 'it'] as const;
export type UiLang = (typeof UI_LANGS)[number];

export type ContextMenuLabelKey =
  | 'contextMenu.cut'
  | 'contextMenu.copy'
  | 'contextMenu.paste'
  | 'contextMenu.selectAll';

export const CONTEXT_MENU_LABELS: Record<UiLang, Record<ContextMenuLabelKey, string>> = {
  hr: {
    'contextMenu.cut': 'Izreži',
    'contextMenu.copy': 'Kopiraj',
    'contextMenu.paste': 'Zalijepi',
    'contextMenu.selectAll': 'Odaberi sve',
  },
  en: {
    'contextMenu.cut': 'Cut',
    'contextMenu.copy': 'Copy',
    'contextMenu.paste': 'Paste',
    'contextMenu.selectAll': 'Select all',
  },
  de: {
    'contextMenu.cut': 'Ausschneiden',
    'contextMenu.copy': 'Kopieren',
    'contextMenu.paste': 'Einfügen',
    'contextMenu.selectAll': 'Alles auswählen',
  },
  fr: {
    'contextMenu.cut': 'Couper',
    'contextMenu.copy': 'Copier',
    'contextMenu.paste': 'Coller',
    'contextMenu.selectAll': 'Tout sélectionner',
  },
  it: {
    'contextMenu.cut': 'Taglia',
    'contextMenu.copy': 'Copia',
    'contextMenu.paste': 'Incolla',
    'contextMenu.selectAll': 'Seleziona tutto',
  },
};

/** Tekstualna polja za unos — za njih se prikazuje kontekstni izbornik. */
const EDITABLE_TEXT_CONTROLS = new Set([
  'input-text',
  'input-password',
  'input-search',
  'input-email',
  'input-url',
  'input-telephone',
  'text-area',
]);

export interface ContextMenuInfo {
  isEditable: boolean;
  formControlType: string;
  editFlags: {
    canCut: boolean;
    canCopy: boolean;
    canPaste: boolean;
    canSelectAll: boolean;
  };
}

export interface ContextMenuItem {
  role: 'cut' | 'copy' | 'paste' | 'selectAll';
  label: string;
  enabled: boolean;
}

export function isEditableTextField(
  params: Pick<ContextMenuInfo, 'isEditable' | 'formControlType'>,
): boolean {
  return params.isEditable && EDITABLE_TEXT_CONTROLS.has(params.formControlType);
}

/**
 * Gradi izbornik cut / copy / paste / selectAll za tekstualno polje.
 * Maskirano polje lozinke (input-password): cut i copy su onemogućeni
 * (Chromium ih ionako blokira); paste i selectAll ostaju dostupni.
 * Za sve što nije tekstualno polje za unos vraća prazan niz (izbornik se ne prikazuje).
 */
export function buildContextMenuTemplate(params: ContextMenuInfo, lang: UiLang): ContextMenuItem[] {
  if (!isEditableTextField(params)) return [];
  const labels = CONTEXT_MENU_LABELS[lang];
  const isPassword = params.formControlType === 'input-password';
  return [
    { role: 'cut', label: labels['contextMenu.cut'], enabled: !isPassword && params.editFlags.canCut },
    { role: 'copy', label: labels['contextMenu.copy'], enabled: !isPassword && params.editFlags.canCopy },
    { role: 'paste', label: labels['contextMenu.paste'], enabled: params.editFlags.canPaste },
    { role: 'selectAll', label: labels['contextMenu.selectAll'], enabled: params.editFlags.canSelectAll },
  ];
}

/** Jezik izbornika iz OS locale-a (npr. 'de-DE' -> 'de'); nepoznat -> 'hr'. */
export function langFromLocale(locale: string | null | undefined): UiLang {
  const prefix = (locale ?? '').toLowerCase().split('-')[0] ?? '';
  return (UI_LANGS as readonly string[]).includes(prefix) ? (prefix as UiLang) : 'hr';
}
