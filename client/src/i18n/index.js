import glossary from './glossary.json';

const SUPPORTED_LANGS = ['en', 'ur', 'ar'];

const resolveText = (key, lang, gender) => {
  const entry = glossary[key];
  if (!entry) {
    return key;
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
  return text || key;
};

const t = (key, lang = 'en') => resolveText(key, lang);

const tf = (key, lang = 'en', gender = null) => resolveText(key, lang, gender);

export { t, tf };
