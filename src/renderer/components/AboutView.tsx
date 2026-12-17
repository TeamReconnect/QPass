import { useEffect, useState } from 'react';
import { LANGS, LANG_LABELS, setLang, type Lang } from '../i18n.js';
import { useI18n } from '../useI18n.js';
import { Markdown } from './Markdown.js';

export type AboutTab = 'about' | 'help' | 'eula';

interface Props {
  /** Početna kartica (npr. kad se About otvori linkom s lock screena). */
  initialTab?: AboutTab;
  /** Ako je zadan, prikazuje se gumb "Natrag" (povratak na lock screen). */
  onBack?: () => void;
}

export function AboutView({ initialTab = 'about', onBack }: Props) {
  const { t, lang } = useI18n();
  const [info, setInfo] = useState<{ name: string; version: string; author: string; portable: boolean } | null>(null);
  const [tab, setTab] = useState<AboutTab>(initialTab);
  const [doc, setDoc] = useState<{ tab: 'help' | 'eula'; lang: Lang; content: string } | null>(null);
  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);

  useEffect(() => {
    window.qvault.appInfo().then((r) => r.ok && setInfo(r.data));
  }, []);

  useEffect(() => {
    if (tab === 'about') return;
    let alive = true;
    setDocLoading(true);
    setDocError(null);
    setDoc(null);
    window.qvault
      .appDoc(tab, lang)
      .then((r) => {
        if (!alive) return;
        if (r.ok) {
          setDoc({ tab, lang, content: r.data.content });
        } else {
          setDocError(r.error || t('about.loadError'));
        }
        setDocLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setDocError(t('about.loadError'));
        setDocLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [tab, lang, t]);

  return (
    <div className={onBack ? 'content about-standalone' : 'content'}>
      <div className="about">
        {onBack && (
          <div className="about-back">
            <button type="button" className="btn small" onClick={onBack}>
              ← {t('about.back')}
            </button>
          </div>
        )}
        <div className="about-toolbar">
          <div className="about-tabs">
            <button className={tab === 'about' ? 'active' : ''} onClick={() => setTab('about')}>
              {t('about.tabAbout')}
            </button>
            <button className={tab === 'help' ? 'active' : ''} onClick={() => setTab('help')}>
              {t('about.tabHelp')}
            </button>
            <button className={tab === 'eula' ? 'active' : ''} onClick={() => setTab('eula')}>
              {t('about.tabEula')}
            </button>
          </div>
          <label className="about-lang">
            <span>{t('about.language')}</span>
            <select value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
              {LANGS.map((l) => (
                <option key={l} value={l}>
                  {LANG_LABELS[l]}
                </option>
              ))}
            </select>
          </label>
        </div>

        {tab === 'about' && (
          <div className="about-intro">
            <h2>
              Q<span style={{ color: 'var(--accent)' }}>Pass</span>
            </h2>
            <div className="author-big">Autor: Reconnect Dev</div>
            <div className="meta">
              {t('about.tagline')}
              <br />
              {t('about.crypto')}
              <br />
              {t('about.formatPrefix')} <code>.qpass</code> {t('about.formatCompat')} <code>.qvault</code>{' '}
              {t('about.and')} <code>.recdat</code>).
              <br />
              {t('about.versionPrefix')} v{info?.version ?? '…'}
              {info?.portable ? ` | ${t('about.portableOn')}` : ''}
            </div>
            <div className="meta">
              {t('about.autotypePrefix')} <code>Ctrl+Alt+A</code> {t('about.autotypeSuffix')}
              <br />
              {t('about.biometrics')}
            </div>
            <div className="meta">
              {t('about.licensePrefix')} <code>MIT</code> {t('about.licenseSuffix')}
              <br />
              {t('about.buildPrefix')} <code>README.md</code>).
            </div>
            <div className="security-tip">
              <strong>{t('about.tipTitle')}</strong>
              <p>{t('about.tipBody')}</p>
              <p>
                {t('about.detailsPrefix')} <code>HELP.md</code> · {t('about.securityModel')}{' '}
                <code>SECURITY.md</code>.
              </p>
            </div>
          </div>
        )}

        {tab !== 'about' && (
          <div className="about-doc">
            {docLoading && <div className="meta">{t('about.loading')}</div>}
            {docError && <div className="md-error">{docError}</div>}
            {doc && doc.tab === tab && doc.lang === lang && <Markdown source={doc.content} />}
          </div>
        )}
      </div>
    </div>
  );
}
