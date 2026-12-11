import { createContext, useContext, useEffect, useState } from 'react';
import { t, tf } from '../i18n';

const LanguageContext = createContext(null);

const getInitialLang = () => {
  const savedLang = localStorage.getItem('lang');
  if (savedLang === 'ur' || savedLang === 'ar') {
    return savedLang;
  }
  return 'en';
};

const LanguageContextProvider = ({ children }) => {
  const [lang, setLang] = useState(getInitialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
  }, [lang]);

  const changeLanguage = (nextLang) => {
    setLang(nextLang);
    localStorage.setItem('lang', nextLang);
  };

  const value = { lang, setLang: changeLanguage, t, tf };

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

const useLanguageContext = () => useContext(LanguageContext);

export { LanguageContext, LanguageContextProvider, useLanguageContext };
