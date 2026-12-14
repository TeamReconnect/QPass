import { useEffect, useMemo, useState } from 'react';
import { getLang, makeI18n, subscribeLang, type I18n, type Lang } from './i18n.js';

/** Reaktivni prijevod (hr, en, de, fr, it) za TOTP / 2FA uvoz. */
export function useI18n(): I18n {
  const [lang, setLangState] = useState<Lang>(() => getLang());
  useEffect(() => subscribeLang(() => setLangState(getLang())), []);
  return useMemo(() => makeI18n(lang), [lang]);
}
