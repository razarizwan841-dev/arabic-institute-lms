// scripts/checkI18n.js
// Chalane ka tarika: node scripts/checkI18n.js
// Galti par exit code 1 (build ruk jaye). Component mein hardcoded text ki jaanch agle step mein.
const fs = require('fs');
const path = require('path');

const glossaryPath = path.join(__dirname, '..', 'shared', 'glossary.json');
const glossary = JSON.parse(fs.readFileSync(glossaryPath, 'utf8'));

const errors = [];
const warnings = [];

const ARABIC_LETTERS_NOT_IN_URDU = /[يكه]/;     // ي ك ه (Urdu mein ی ک ہ hote hain)
const URDU_LETTERS_NOT_IN_ARABIC = /[یکہۓ]/;     // ی ک ہ ۓ (Arabic mein ي ك ه hote hain)
const ARABIC_SCRIPT = /[\u0600-\u06FF]/;
const STANDALONE_TASJEEL = /^تسجيل$/;  // sirf akela "تسجيل" mana hai ("تسجيل الحصة" theek hai)

const seen = { en: new Map(), ur: new Map(), ar: new Map() };

for (const [key, entry] of Object.entries(glossary)) {
  for (const lang of ['en', 'ur', 'ar']) {
    const value = entry[lang];
    if (!value || !value.trim()) {
      errors.push(`${key}: ${lang} value khali hai`);
      continue;
    }
    if (seen[lang].has(value)) {
      errors.push(`${key} aur ${seen[lang].get(value)} ek hi ${lang} lafz use karte hain: "${value}"`);
    } else {
      seen[lang].set(value, key);
    }
  }
  if (entry.ur && !ARABIC_SCRIPT.test(entry.ur)) errors.push(`${key}: ur mein Urdu harf nahi`);
  if (entry.ar && !ARABIC_SCRIPT.test(entry.ar)) errors.push(`${key}: ar mein Arabic harf nahi`);
  if (entry.ur && ARABIC_LETTERS_NOT_IN_URDU.test(entry.ur)) errors.push(`${key}: ur mein Arabic huroof: "${entry.ur}"`);
  if (entry.ar && URDU_LETTERS_NOT_IN_ARABIC.test(entry.ar)) errors.push(`${key}: ar mein Urdu huroof: "${entry.ar}"`);
  if (entry.ar && STANDALONE_TASJEEL.test(entry.ar)) errors.push(`${key}: ar mein akela "تسجيل" (poora jumla likhein)`);
  if (/^(student|teacher)\./.test(key) && (!entry.ur_female || !entry.ar_female)) {
    warnings.push(`${key}: female shakl abhi nahi`);
  }
}

warnings.forEach((w) => console.warn('WARN ', w));
errors.forEach((e) => console.error('ERROR', e));
console.log(`Keys: ${Object.keys(glossary).length}, errors: ${errors.length}, warnings: ${warnings.length}`);
process.exit(errors.length ? 1 : 0);
