import { useContext, useCallback } from 'react';
import { t, tf } from '../i18n';
import { LanguageContext } from '../context/LanguageContext';

const useTranslate = () => {
  const context = useContext(LanguageContext);
  const lang = context?.lang || 'en';

  const translate = useCallback(
    (key, gender) => (gender ? tf(key, lang, gender) : t(key, lang)),
    [lang],
  );

  return translate;
};

export { useTranslate };
