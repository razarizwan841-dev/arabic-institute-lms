// STEP EMAIL-S1: strict email rules — server copy: server/validators/emailValidator.js (same structure rules)
// Rules: local [A-Za-z0-9._%+-] (shuru/end par dot nahi, ".." nahi), exactly ek '@',
// domain labels [A-Za-z0-9-] ('-' se shuru/khatam na ho) + kam az kam ek dot,
// TLD [A-Za-z]{2,24}, total length <= 254,
// gmail.com / googlemail.com ke alawa koi gmail domain nahi.
// STEP EMAIL-S2/S3: common domain typos (TYPO_DOMAINS map) reject hote hain aur
// form par "Did you mean <local>@<correct>?" suggestion dikhti hai (one-click accept).

const EMAIL_REGEX =
  /^(?=.{1,254}$)(?!\.)(?!.*\.\.)[A-Za-z0-9._%+-]+(?<!\.)@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,24}$/;

const ALLOWED_GMAIL_DOMAINS = ['gmail.com', 'googlemail.com'];

// STEP EMAIL-S3: common email domain typos -> correct target (exact match, case-insensitive).
// SYNC NOTE: ye list server/shared/emailTypos.js ki inline copy hai (client ESM, server CJS —
// direct import practical nahi). Dono lists hamesha same rakhni hain — keys + values.
// gmail.com (15), googlemail.com (6), yahoo.com (7), hotmail.com (8), outlook.com (8) = 44 keys.
const TYPO_DOMAINS = {
  // --- gmail.com (EMAIL-S2 ke 10 + EMAIL-S3 expansion) ---
  'ragmail.com': 'gmail.com',
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'gmsil.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.comm': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmaik.com': 'gmail.com',
  'gamail.com': 'gmail.com',
  'gmaiil.com': 'gmail.com',
  'gmaol.com': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'gmil.com': 'gmail.com',

  // --- googlemail.com ---
  'googlemai.com': 'googlemail.com',
  'googlmail.com': 'googlemail.com',
  'googelmail.com': 'googlemail.com',
  'googlemail.co': 'googlemail.com',
  'googlemail.con': 'googlemail.com',
  'googlemail.comm': 'googlemail.com',

  // --- yahoo.com ---
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'yahhoo.com': 'yahoo.com',
  'yhoo.com': 'yahoo.com',
  'yahoo.co': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'yahoo.comm': 'yahoo.com',

  // --- hotmail.com ---
  'hotmial.com': 'hotmail.com',
  'hotmai.com': 'hotmail.com',
  'hotmal.com': 'hotmail.com',
  'hoymail.com': 'hotmail.com',
  'hotmil.com': 'hotmail.com',
  'hotmail.co': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
  'hotmail.comm': 'hotmail.com',

  // --- outlook.com ---
  'outlok.com': 'outlook.com',
  'outloo.com': 'outlook.com',
  'otlook.com': 'outlook.com',
  'oulook.com': 'outlook.com',
  'ooutlook.com': 'outlook.com',
  'outlook.co': 'outlook.com',
  'outlook.con': 'outlook.com',
  'outlook.comm': 'outlook.com'
};

const isGmailDomain = (domain) => {
  const firstLabel = domain.split('.')[0];
  return (
    firstLabel === 'gmail' ||
    firstLabel === 'googlemail' ||
    domain.endsWith('.gmail.com') ||
    domain.endsWith('.googlemail.com')
  );
};

const isValidEmail = (value) => {
  if (typeof value !== 'string') return false;
  const email = value.trim();
  if (!EMAIL_REGEX.test(email)) return false;
  const domain = email.slice(email.lastIndexOf('@') + 1).toLowerCase();
  if (Object.hasOwn(TYPO_DOMAINS, domain)) return false;
  return !(isGmailDomain(domain) && !ALLOWED_GMAIL_DOMAINS.includes(domain));
};

// Typo domain par corrected email (e.g. riz@gmial.com -> riz@gmail.com,
// riz@yaho.com -> riz@yahoo.com)
// STEP EMAIL-S3: pehle TYPO_DOMAINS map se exact match (case-insensitive),
// warna EMAIL-S1 gmail-like fallback
const emailTypoSuggestion = (value) => {
  if (typeof value !== 'string') return null;
  const email = value.trim();
  const at = email.lastIndexOf('@');
  if (at <= 0) return null;
  const local = email.slice(0, at);
  if (local.includes('@')) return null;
  const domain = email.slice(at + 1).toLowerCase();
  // Object.hasOwn guard — prototype keys (constructor/toString) se false suggestion nahi
  if (Object.hasOwn(TYPO_DOMAINS, domain)) return `${local}@${TYPO_DOMAINS[domain]}`;
  if (ALLOWED_GMAIL_DOMAINS.includes(domain)) return null;
  if (isGmailDomain(domain)) {
    return `${local}@gmail.com`;
  }
  return null;
};

// Forms ke liye: error message return karo (suggestion ke sath) ya null agar valid ho
const emailValidationError = (value, t) => {
  const tr = typeof t === 'function' ? t : null;
  if (typeof value !== 'string' || !value.trim()) return tr ? tr('public.form.emailRequired') : 'Email is required';
  if (isValidEmail(value)) return null;
  const suggestion = emailTypoSuggestion(value);
  if (suggestion) {
    return tr ? tr('public.form.emailInvalidSuggestion', { suggestion }) : `Email is not valid. Did you mean ${suggestion}?`;
  }
  return tr ? tr('public.form.emailInvalid') : 'Email is not valid';
};

export { isValidEmail, emailTypoSuggestion, emailValidationError, TYPO_DOMAINS };
