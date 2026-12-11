const MONTHS = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
  ur: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نومبر', 'ديسمبر'],
};

const SUPPORTED_LANGS = ['en', 'ur', 'ar'];

const getMonthName = (lang, monthIndex) => {
  const months = MONTHS[lang] || MONTHS.en;
  return months[monthIndex];
};

const formatDate = (date, lang = 'en') => {
  const parsedDate = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsedDate.getTime())) {
    return '';
  }
  const safeLang = SUPPORTED_LANGS.includes(lang) ? lang : 'en';
  const monthName = getMonthName(safeLang, parsedDate.getMonth());
  const day = String(parsedDate.getDate());
  const year = String(parsedDate.getFullYear());
  return `${day} ${monthName} ${year}`;
};

const formatTime = (date) => {
  const parsedDate = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsedDate.getTime())) {
    return '';
  }
  const hours = parsedDate.getHours();
  const minutes = String(parsedDate.getMinutes()).padStart(2, '0');
  const meridiem = hours >= 12 ? 'PM' : 'AM';
  const hours12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hours12}:${minutes} ${meridiem}`;
};

export { formatDate, formatTime };
