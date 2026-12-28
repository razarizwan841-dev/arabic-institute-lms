const SUPPORTED_LANGS = ['en', 'ur', 'ar'];

const formatDate = (date, lang = 'en') => {
  const parsedDate = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsedDate.getTime())) {
    return '';
  }
  const safeLang = SUPPORTED_LANGS.includes(lang) ? lang : 'en';
  try {
    return new Intl.DateTimeFormat(safeLang, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(parsedDate);
  } catch {
    const day = String(parsedDate.getDate());
    const month = String(parsedDate.getMonth() + 1);
    const year = String(parsedDate.getFullYear());
    return `${day}/${month}/${year}`;
  }
};

const formatTime = (date, lang = 'en') => {
  const parsedDate = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsedDate.getTime())) {
    return '';
  }
  const safeLang = SUPPORTED_LANGS.includes(lang) ? lang : 'en';
  try {
    return new Intl.DateTimeFormat(safeLang, {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(parsedDate);
  } catch {
    const hours = parsedDate.getHours();
    const minutes = String(parsedDate.getMinutes()).padStart(2, '0');
    const meridiem = hours >= 12 ? 'PM' : 'AM';
    const hours12 = hours % 12 === 0 ? 12 : hours % 12;
    return `${hours12}:${minutes} ${meridiem}`;
  }
};

export { formatDate, formatTime };
