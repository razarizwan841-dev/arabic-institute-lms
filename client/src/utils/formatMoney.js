const SUPPORTED_LANGS = ['en', 'ur', 'ar'];

const formatMoney = (amount, lang = 'en') => {
  const value = Number(amount);
  const safeAmount = Number.isFinite(value) ? value : 0;
  const formattedAmount = safeAmount.toLocaleString('en-US');
  const safeLang = SUPPORTED_LANGS.includes(lang) ? lang : 'en';
  if (safeLang === 'ur') {
    return `${formattedAmount} روپے`;
  }
  if (safeLang === 'ar') {
    return `${formattedAmount} روبية باكستانية`;
  }
  return `Rs ${formattedAmount}`;
};

export { formatMoney };
