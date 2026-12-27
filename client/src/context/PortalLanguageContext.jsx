import { createContext, useContext, useState } from 'react';
import { t, tf } from '../i18n/portal.js';

const PortalLanguageContext = createContext(null);

const STORAGE_KEY = 'portal_lang';
const SUPPORTED = ['en', 'ur', 'ar'];

const getInitialLang = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (SUPPORTED.includes(saved)) return saved;
  } catch {
    // ignore
  }
  return 'en';
};

const PortalLanguageContextProvider = ({ children }) => {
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

  return <PortalLanguageContext.Provider value={value}>{children}</PortalLanguageContext.Provider>;
};

const usePortalLanguageContext = () => useContext(PortalLanguageContext);

export { PortalLanguageContext, PortalLanguageContextProvider, usePortalLanguageContext };
