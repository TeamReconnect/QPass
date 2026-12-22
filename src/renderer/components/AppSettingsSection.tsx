import { useEffect, useState } from 'react';
import { validateAutoTypeShortcut } from '../../shared/autotype-shortcut.js';
import { DEFAULT_APP_SETTINGS } from '../../shared/app-settings.js';
import type { AppSettings, AutoTypeShortcutInfo } from '../../shared/ipc.js';
import { LANGS, LANG_LABELS, setLang, type Lang } from '../i18n.js';
import { useI18n } from '../useI18n.js';

/**
 * N22 — "Postavke aplikacije" na lock screenu.
 *
 * Prikazuje isključivo postavke spremljene IZVAN sefa (jezik, Auto-Type prečac,
 * tray ponašanje). Sigurnosne postavke sefa (auto-lock, brisanje međuspremnika,
 * lock pri spavanju) ostaju u Postavkama otključanog sefa i ovdje se ne čitaju.
 */
const SHORTCUT_ERROR_KEYS = {
  'modifier-required': 'appSettings.shortcutModifierRequired',
  'ctrl-alt-delete': 'appSettings.shortcutCtrlAltDelete',
  invalid: 'appSettings.shortcutInvalid',
} as const;

export function AppSettingsSection() {
  const { t, lang } = useI18n();
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [autoType, setAutoType] = useState<AutoTypeShortcutInfo | null>(null);
  const [shortcutDraft, setShortcutDraft] = useState('');
  const [shortcutError, setShortcutError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void window.qvault.appSettingsGet().then((r) => {
      if (alive && r.ok) setSettings(r.data.settings);
    });
    void window.qvault.autotypeConfig().then((r) => {
      if (!alive || !r.ok) return;
      setAutoType(r.data);
      setShortcutDraft(r.data.shortcut);
    });
    const off = window.qvault.onAutoTypeStatus((info) => setAutoType(info));
    return () => {
      alive = false;
      off();
    };
  }, []);

  async function updateSettings(patch: Partial<AppSettings>): Promise<void> {
    const r = await window.qvault.appSettingsUpdate(patch);
    if (r.ok) setSettings(r.data.settings);
  }

  async function applyShortcut(): Promise<void> {
    const validation = validateAutoTypeShortcut(shortcutDraft);
    if (!validation.ok) {
      setShortcutError(t(SHORTCUT_ERROR_KEYS[validation.code]));
      return;
    }
    setShortcutError(null);
    const r = await window.qvault.autotypeConfigure({ shortcut: validation.value });
    if (!r.ok) {
      setShortcutError(r.error);
      return;
    }
    setAutoType(r.data);
    setShortcutDraft(r.data.shortcut);
  }

  function statusMessage(info: AutoTypeShortcutInfo): string {
    if (info.status === 'registered') {
      return t('appSettings.shortcutActive', { shortcut: info.shortcut });
    }
    if (info.status === 'taken') {
      return t('appSettings.shortcutTakenStatus', { shortcut: info.shortcut });
    }
    return info.message || t('appSettings.shortcutError');
  }

  const statusLabel =
    autoType?.status === 'registered'
      ? t('appSettings.statusActive')
      : autoType?.status === 'taken'
        ? t('appSettings.statusTaken')
        : t('appSettings.statusError');

  return (
    <details className="lock-app-settings">
      <summary>{t('appSettings.title')}</summary>
      <div className="lock-app-settings-body">
        <div className="meta">{t('appSettings.outsideVaultNote')}</div>

        <label className="lock-setting-row">
          <span>{t('about.language')}</span>
          <select value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
            {LANGS.map((l) => (
              <option key={l} value={l}>
                {LANG_LABELS[l]}
              </option>
            ))}
          </select>
        </label>

        <div className="lock-setting-block">
          <div className="lock-setting-row">
            <span>{t('appSettings.shortcutLabel')}</span>
          </div>
          <div className="lock-shortcut-row">
            <input
              list="qpass-lock-autotype-presets"
              value={shortcutDraft}
              onChange={(e) => setShortcutDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void applyShortcut();
              }}
              placeholder="Ctrl+Alt+A"
              aria-label={t('appSettings.shortcutLabel')}
            />
            <datalist id="qpass-lock-autotype-presets">
              {(autoType?.presets ?? []).map((preset) => (
                <option key={preset} value={preset} />
              ))}
            </datalist>
            <button type="button" className="btn small" onClick={() => void applyShortcut()}>
              {t('appSettings.apply')}
            </button>
          </div>
          <div className="meta">{t('appSettings.shortcutHint')}</div>
          {shortcutError && (
            <div className="meta" style={{ color: 'var(--warn)' }} role="alert">
              {shortcutError}
            </div>
          )}
          {autoType && (
            <div
              className="meta"
              style={{ color: autoType.status === 'registered' ? 'var(--accent-2)' : 'var(--warn)' }}
              role="status"
            >
              <span className={`badge ${autoType.status === 'registered' ? 'ok' : ''}`}>{statusLabel}</span>{' '}
              {statusMessage(autoType)}
            </div>
          )}
        </div>

        <label className="lock-check-row">
          <input
            type="checkbox"
            checked={settings.closeToTray}
            onChange={(e) => void updateSettings({ closeToTray: e.target.checked })}
          />
          <span>{t('appSettings.closeToTray')}</span>
        </label>
        <label className="lock-check-row">
          <input
            type="checkbox"
            checked={settings.lockOnHideToTray}
            onChange={(e) => void updateSettings({ lockOnHideToTray: e.target.checked })}
          />
          <span>{t('appSettings.lockOnHideToTray')}</span>
        </label>
      </div>
    </details>
  );
}
