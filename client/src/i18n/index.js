import glossary from './glossary.json';

const SUPPORTED_LANGS = ['en', 'ur', 'ar'];

const interpolate = (text, params) => {
  if (!params || typeof params !== 'object' || Array.isArray(params)) return String(text ?? '');
  return String(text ?? '').replace(/\{(\w+)\}/g, (match, name) => {
    if (Object.prototype.hasOwnProperty.call(params, name)) return String(params[name]);
    return match;
  });
};

const resolveText = (key, lang, gender, params) => {
  const entry = glossary[key];
  if (!entry) {
    return interpolate(key, params);
  }
  const safeLang = SUPPORTED_LANGS.includes(lang) ? lang : 'en';
  let text = entry[safeLang];
  if (gender === 'female') {
    const femaleText = entry[`${safeLang}_female`];
    text = femaleText || text || entry.en;
  }
  if (!text) {
    text = entry.en;
  }
  return interpolate(text || key, params);
};

const t = (key, lang = 'en', params) => {
  // Support t(key, params) or t(key, lang, params)
  if (lang && typeof lang === 'object' && !Array.isArray(lang)) {
    return resolveText(key, 'en', null, lang);
  }
  return resolveText(key, lang, null, params);
};

const tf = (key, lang = 'en', gender = null, params) => {
  // Support tf(key, lang, gender, params)
  if (gender && typeof gender === 'object' && !Array.isArray(gender)) {
    return resolveText(key, lang, null, gender);
  }
  return resolveText(key, lang, gender, params);
};

export { t, tf };
