// EMAIL-S1: shared strict email rule (server side).
// Client copy: client/src/utils/validators.js — dono ka rule same hona chahiye.
// (server/validators/common.js sirf isi file ka alias hai.)
// EMAIL-S2/EMAIL-S3: common domain typos (TYPO_DOMAINS, source: server/shared/emailTypos.js)
// reject + zod error par suggestion message. Client par isi list ki copy hai (sync note wahan).
const { z } = require('zod');
const { TYPO_DOMAINS } = require('../shared/emailTypos');

const EMAIL_MAX_LENGTH = 254;

// local part: allowed chars, shuru/end par dot nahi, ".." nahi
// domain: labels '-' se shuru/khatam nahi, kam az kam ek dot, TLD [A-Za-z]{2,24}
// total length <= 254
const EMAIL_REGEX =
  /^(?=.{1,254}$)(?!\.)(?!.*\.\.)[A-Za-z0-9._%+-]+(?<!\.)@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,24}$/;

// Typo domains reject (suggestion ke liye) — gmail/googlemail/yahoo/hotmail/outlook ke typos
const TYPO_DOMAIN_KEYS = new Set(Object.keys(TYPO_DOMAINS));
// Legacy alias (EMAIL-S2) — ab ye sabhi providers ke typo keys contain karta hai
const GMAIL_TYPO_DOMAINS = TYPO_DOMAIN_KEYS;
const ALLOWED_GMAIL_DOMAINS = new Set(['gmail.com', 'googlemail.com']);
const EMAIL_INVALID_MESSAGE = 'Email is not valid';

const isGmailLikeDomain = (domain) => {
  const firstLabel = domain.split('.')[0];
  return (
    firstLabel === 'gmail' ||
    firstLabel === 'googlemail' ||
    domain.endsWith('.gmail.com') ||
    domain.endsWith('.googlemail.com')
  );
};

const isRejectedEmailDomain = (domain) => {
  const normalized = domain.toLowerCase();
  // STEP EMAIL-S2/EMAIL-S3: puri typo list (TYPO_DOMAINS ke keys) reject
  if (TYPO_DOMAIN_KEYS.has(normalized)) {
    return true;
  }
  // gmail.com / googlemail.com ke alawa koi bhi gmail domain reject
  return isGmailLikeDomain(normalized) && !ALLOWED_GMAIL_DOMAINS.has(normalized);
};

function isValidEmail(value) {
  if (typeof value !== 'string') {
    return false;
  }
  const email = value.trim();
  if (!email) {
    return false;
  }
  const at = email.lastIndexOf('@');
  if (at <= 0) {
    return false;
  }
  return EMAIL_REGEX.test(email) && !isRejectedEmailDomain(email.slice(at + 1));
}

// Typo domain par corrected email (e.g. riz@gmial.com -> riz@gmail.com,
// riz@yaho.com -> riz@yahoo.com)
// STEP EMAIL-S3: pehle TYPO_DOMAINS map se exact match (case-insensitive),
// warna EMAIL-S1 gmail-like fallback
function emailTypoSuggestion(value) {
  if (typeof value !== 'string') {
    return null;
  }
  const email = value.trim();
  const at = email.lastIndexOf('@');
  if (at <= 0) {
    return null;
  }
  const local = email.slice(0, at);
  const domain = email.slice(at + 1).toLowerCase();
  // Object.hasOwn guard — prototype keys (constructor/toString) se false suggestion nahi
  if (Object.hasOwn(TYPO_DOMAINS, domain)) {
    return `${local}@${TYPO_DOMAINS[domain]}`;
  }
  if (ALLOWED_GMAIL_DOMAINS.has(domain)) {
    return null;
  }
  if (isGmailLikeDomain(domain)) {
    return `${local}@${domain.startsWith('googlemail') ? 'googlemail.com' : 'gmail.com'}`;
  }
  return null;
}

// zod suggestion message ke liye: sirf TYPO_DOMAINS ka exact match
// (EMAIL-S1 gmail-like fallback message ko nahi badalta)
function typoDomainSuggestion(value) {
  if (typeof value !== 'string') {
    return null;
  }
  const email = value.trim();
  const at = email.lastIndexOf('@');
  if (at <= 0) {
    return null;
  }
  const local = email.slice(0, at);
  if (!local || local.includes('@')) {
    return null;
  }
  const domain = email.slice(at + 1).toLowerCase();
  return Object.hasOwn(TYPO_DOMAINS, domain) ? `${local}@${TYPO_DOMAINS[domain]}` : null;
}

// zod schema — sab email fields isi se guzrenge (required + strict rule)
function emailSchema(options = {}) {
  const {
    required = true,
    message = EMAIL_INVALID_MESSAGE,
    requiredMessage = 'Email is required',
    path = ['email']
  } = options;

  const base = z.string({
    required_error: requiredMessage,
    invalid_type_error: requiredMessage
  });
  const withTrim = base.trim();
  const schema = required ? withTrim.min(1, requiredMessage) : withTrim.optional();

  // STEP EMAIL-S2: typo domain par dynamic suggestion message
  // ('Email is not valid. Did you mean riz@gmail.com?'),
  // baaki invalid emails par wahi EMAIL-S1 message
  return schema.superRefine((value, ctx) => {
    if (value === undefined || isValidEmail(value)) {
      return;
    }
    const suggestion = typoDomainSuggestion(value);
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: suggestion ? `${message}. Did you mean ${suggestion}?` : message,
      path
    });
  });
}

// Convenience: default required email field
const emailField = emailSchema();

module.exports = {
  EMAIL_MAX_LENGTH,
  EMAIL_REGEX,
  EMAIL_INVALID_MESSAGE,
  TYPO_DOMAIN_KEYS,
  GMAIL_TYPO_DOMAINS,
  isValidEmail,
  emailTypoSuggestion,
  emailSchema,
  emailField
};
