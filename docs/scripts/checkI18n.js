// scripts/checkI18n.js
// Chalane ka tarika: node docs/scripts/checkI18n.js
// Galti par exit code 1 (build ruk jaye). Component mein hardcoded text ki jaanch agle step mein.
const fs = require('fs');
const path = require('path');

const errors = [];
const warnings = [];

const ARABIC_LETTERS_NOT_IN_URDU = /[ىي]/;     // ي ى (Urdu mein ی ے hote hain)
const URDU_LETTERS_NOT_IN_ARABIC = /[ےکگپ]/;     // ے ک گ پ (Arabic mein ي ك ... hote hain)
const ARABIC_SCRIPT = /[\u0600-\u06FF]/;
const LATIN_SCRIPT = /[A-Za-z]/;
const STANDALONE_TASJEEL = /^تسجيل$/;  // sirf akela "تسجيل" mana hai ("تسجيل الحصة" theek hai)

function checkGlossary(glossaryPath, langs, options = {}) {
  if (!fs.existsSync(glossaryPath)) {
    warnings.push(`Skipped missing glossary: ${glossaryPath}`);
    return 0;
  }
  const glossary = JSON.parse(fs.readFileSync(glossaryPath, 'utf8'));
  const seen = {};
  for (const lang of langs) seen[lang] = new Map();

  for (const [key, entry] of Object.entries(glossary)) {
    if (key.startsWith('_')) continue; // meta keys like _review
    for (const lang of langs) {
      const value = entry[lang];
      if (!value || !String(value).trim()) {
        errors.push(`${path.basename(glossaryPath)} ${key}: ${lang} value khali hai`);
        continue;
      }
      if (seen[lang].has(value) && options.duplicateCheck !== false) {
        // duplicate values across different keys can be intentional; keep as warning for 4-lang portal
        const msg = `${path.basename(glossaryPath)} ${key} aur ${seen[lang].get(value)} ek hi ${lang} lafz use karte hain: "${value}"`;
        if (options.duplicatesAsWarnings) warnings.push(msg);
        else errors.push(msg);
      } else {
        seen[lang].set(value, key);
      }
    }

    if (entry.ur && !ARABIC_SCRIPT.test(entry.ur)) errors.push(`${path.basename(glossaryPath)} ${key}: ur mein Urdu harf nahi`);
    if (entry.ar && !ARABIC_SCRIPT.test(entry.ar)) errors.push(`${path.basename(glossaryPath)} ${key}: ar mein Arabic harf nahi`);
    if (entry['ur-roman'] && ARABIC_SCRIPT.test(entry['ur-roman'])) errors.push(`${path.basename(glossaryPath)} ${key}: ur-roman mein Arabic/Urdu script nahi honi chahiye`);
    if (entry['ur-roman'] && !LATIN_SCRIPT.test(entry['ur-roman'])) errors.push(`${path.basename(glossaryPath)} ${key}: ur-roman mein Latin text hona chahiye`);
    if (entry.ur && ARABIC_LETTERS_NOT_IN_URDU.test(entry.ur)) errors.push(`${path.basename(glossaryPath)} ${key}: ur mein Arabic huroof: "${entry.ur}"`);
    if (entry.ar && URDU_LETTERS_NOT_IN_ARABIC.test(entry.ar)) errors.push(`${path.basename(glossaryPath)} ${key}: ar mein Urdu huroof: "${entry.ar}"`);
    if (entry.ar && STANDALONE_TASJEEL.test(entry.ar)) errors.push(`${path.basename(glossaryPath)} ${key}: ar mein akela "تسجيل" (poora jumla likhein)`);
    if (/^(student|teacher)\./.test(key) && (!entry.ur_female || !entry.ar_female)) {
      warnings.push(`${path.basename(glossaryPath)} ${key}: female shakl abhi nahi`);
    }
  }

  return Object.keys(glossary).filter((k) => !k.startsWith('_')).length;
}

const mainGlossary = path.join(__dirname, '..', 'shared', 'glossary.json');
const portalGlossary = path.join(__dirname, '..', '..', 'client', 'src', 'i18n', 'portalGlossary.json');

const mainKeys = checkGlossary(mainGlossary, ['en', 'ur', 'ar']);
const portalKeys = checkGlossary(portalGlossary, ['en', 'ur', 'ar'], { duplicatesAsWarnings: true });

warnings.forEach((w) => console.warn('WARN ', w));
errors.forEach((e) => console.error('ERROR', e));
console.log(`Keys: main=${mainKeys}, portal=${portalKeys}, errors: ${errors.length}, warnings: ${warnings.length}`);
process.exit(errors.length ? 1 : 0);
