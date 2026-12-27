import { useContext, useCallback } from 'react';
import { t as tPublic, tf as tfPublic } from '../i18n';
import { LanguageContext } from '../context/LanguageContext';
import { PortalLanguageContext } from '../context/PortalLanguageContext';

const useTranslate = () => {
  const portal = useContext(PortalLanguageContext);
  const pub = useContext(LanguageContext);
  const context = portal || pub;
  const lang = context?.lang || 'en';
  const tFn = context?.t || tPublic;
  const tfFn = context?.tf || tfPublic;

  const translate = useCallback(
    (key, genderOrParams, params) => {
      if (genderOrParams && typeof genderOrParams === 'object' && !Array.isArray(genderOrParams)) {
        // t(key, {n: 1})
        return tFn(key, lang, genderOrParams);
      }
      if (typeof genderOrParams === 'string') {
        // t(key, 'female') or t(key, 'female', {n})
        return tfFn(key, lang, genderOrParams, params);
      }
      return tFn(key, lang, params);
    },
    [lang, tFn, tfFn],
  );

  // Backward compatible: supports both `const t = useTranslate()` and `const { t, lang } = useTranslate()`.
  translate.t = translate;
  translate.lang = lang;
  return translate;
};

export { useTranslate };
