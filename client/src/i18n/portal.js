// REVIEW: Portal i18n strings are provisional. Please review Urdu/Arabic translations with a native speaker.
import glossary from './portalGlossary.json';
import publicGlossary from './glossary.json';

const SUPPORTED_LANGS = ['en', 'ur', 'ar'];

const warnMissing = (key, lang) => {
  if (import.meta.env.DEV) {
    console.warn(`[portal-i18n] Missing "${key}" for lang "${lang}", falling back to English.`);
  }
};

const humanizeKey = (key) => {
  const raw = String(key || '').split('.').pop() || String(key || '');
  const spaced = raw
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
  if (!spaced) return '—';
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
};

const interpolate = (text, params) => {
  if (!params || typeof params !== 'object') return text;
  return String(text).replace(/\{(\w+)\}/g, (match, name) => {
    if (Object.prototype.hasOwnProperty.call(params, name)) return String(params[name]);
    return match;
  });
};

const _warnedLang = new Set();
const warnMissingLang = (key, lang) => {
  if (!import.meta.env.DEV) return;
  const id = `${lang}:${key}`;
  if (_warnedLang.has(id)) return;
  _warnedLang.add(id);
  console.warn(`[i18n] missing ${lang}: ${key}`);
};

const resolveText = (key, lang, gender, params) => {
  const entry = glossary[key] || publicGlossary[key];
  if (!entry) {
    if (import.meta.env.DEV) {
      console.warn(`[portal-i18n] Missing key "${key}".`);
    }
    return interpolate(humanizeKey(key), params);
  }
  if (import.meta.env.DEV) {
    if (!entry.ar || String(entry.ar).trim() === '') warnMissingLang(key, 'ar');
    if (!entry.ur || String(entry.ur).trim() === '') warnMissingLang(key, 'ur');
  }
  const safeLang = SUPPORTED_LANGS.includes(lang) ? lang : 'en';
  let text = entry[safeLang];
  if (gender === 'female') {
    const femaleText = entry[`${safeLang}_female`];
    text = femaleText || text;
  }
  if (!text) {
    if (safeLang !== 'en') warnMissing(key, safeLang);
    text = entry.en;
  }
  const resolved = text || entry.en || humanizeKey(key);
  return interpolate(resolved, params);
};

const t = (key, lang = 'en', params) => resolveText(key, lang, null, params);

const tf = (key, lang = 'en', gender = null, params) => resolveText(key, lang, gender, params);

export { t, tf };
