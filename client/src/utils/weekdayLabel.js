const LOCALE_BY_LANG = {
  en: 'en-US',
  ur: 'ur-PK',
  ar: 'ar-SA',
};

const weekdayLabel = (dayIndex, lang = 'en', style = 'short') => {
  const index = Number(dayIndex);
  if (!Number.isInteger(index) || index < 0 || index > 6) return '';
  // 2023-01-01 is a Sunday; add dayIndex to get stable weekday names.
  const date = new Date(Date.UTC(2023, 0, 1 + index));
  const locale = LOCALE_BY_LANG[lang] || LOCALE_BY_LANG.en;
  return new Intl.DateTimeFormat(locale, { weekday: style, timeZone: 'UTC' }).format(date);
};

export { weekdayLabel };
