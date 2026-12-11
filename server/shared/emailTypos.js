// STEP EMAIL-S3: common email domain typos — server ki single source of truth.
// Format rules (regex/gmail-domain) server/validators/emailValidator.js mein hain, yeh sirf list hai.
//
// SYNC NOTE (client): client/src/utils/validators.js mein TYPO_DOMAINS ki inline copy hai —
// client ESM hai aur server CJS, direct import practical nahi. Dono lists hamesha same rakhni hain
// (keys + values), warna client/server par alag suggestions reject ho sakte hain.
//
// Structure: typo domain (lowercase) -> correct target domain.
// Har provider ke typos apne original par map hote hain (gmail/googlemail/yahoo/hotmail/outlook).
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

module.exports = { TYPO_DOMAINS };
