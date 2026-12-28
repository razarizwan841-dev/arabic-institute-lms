const SUPPORTED_LANGS = ['en', 'ur', 'ar'];
const LOCALE_MAP = { en: 'en-PK', ur: 'ur-PK', ar: 'ar' };

const formatMoney = (amount, lang = 'en') => {
  const value = Number(amount);
  const safeAmount = Number.isFinite(value) ? value : 0;
  const safeLang = SUPPORTED_LANGS.includes(lang) ? lang : 'en';
  return new Intl.NumberFormat(LOCALE_MAP[safeLang] || 'en-PK', {
    style: 'currency',
    currency: 'PKR',
    maximumFractionDigits: 0,
  }).format(safeAmount);
};

export { formatMoney };
