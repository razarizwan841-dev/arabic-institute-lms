import { createContext, useContext, useState } from 'react';
import { t, tf } from '../i18n';

const LanguageContext = createContext(null);

const STORAGE_KEY = 'public_lang';
const SUPPORTED = ['en', 'ur', 'ar'];

const getInitialLang = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (SUPPORTED.includes(saved)) return saved;
    // Migrate legacy key (kept separate from portal_lang).
    const legacy = localStorage.getItem('lang');
    if (SUPPORTED.includes(legacy)) return legacy;
  } catch {
    // ignore
  }
  return 'en';
};

const LanguageContextProvider = ({ children }) => {
  const [lang, setLang] = useState(getInitialLang);

  const changeLanguage = (nextLang) => {
    const safe = SUPPORTED.includes(nextLang) ? nextLang : 'en';
    setLang(safe);
    try {
      localStorage.setItem(STORAGE_KEY, safe);
    } catch {
      // ignore
    }
  };

  const value = { lang, setLang: changeLanguage, t, tf };

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

const useLanguageContext = () => useContext(LanguageContext);

export { LanguageContext, LanguageContextProvider, useLanguageContext };
