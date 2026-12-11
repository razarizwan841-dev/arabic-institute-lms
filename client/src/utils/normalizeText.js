const DIACRITICS_PATTERN = /[\u064B-\u065F\u0670]/g;
const ALEF_PATTERN = /[\u0622\u0623\u0671]/g;

const BASE_CHAR_MAP = [
  ['ك', 'ک'],
  ['ه', 'ہ'],
  ['ي', 'ی'],
];

const normalizeText = (text) => {
  if (typeof text !== 'string') {
    return '';
  }
  let normalized = text.replace(DIACRITICS_PATTERN, '');
  normalized = normalized.replace(ALEF_PATTERN, '\u0627');
  BASE_CHAR_MAP.forEach(([fromChar, toChar]) => {
    normalized = normalized.split(fromChar).join(toChar);
  });
  return normalized.trim().toLowerCase();
};

export { normalizeText };
