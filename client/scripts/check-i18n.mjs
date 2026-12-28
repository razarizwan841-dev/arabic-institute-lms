import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const glossaryFiles = [
  path.join(root, 'src', 'i18n', 'portalGlossary.json'),
  path.join(root, 'src', 'i18n', 'glossary.json'),
];

const isLatinText = (s) => /[A-Za-z]/.test(String(s || ''));
const isEmpty = (s) => String(s ?? '').trim() === '';
const hasArabicScript = (s) => /[\u0600-\u06FF]/.test(String(s || ''));
const hasQuestionMarksCorruption = (s) => /\?{3,}/.test(String(s || ''));
// Allow values that are intentionally identical across languages (emails, urls, pure symbols/numbers/placeholders)
const isAllowedIdentical = (s) => {
  const v = String(s || '').trim();
  if (!v) return false;
  if (/^[\W\d_]+$/.test(v)) return true; // numbers/symbols only
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return true; // email
  if (/^https?:\/\//i.test(v)) return true; // url
  return false;
};

const problems = [];
let totalKeys = 0;

for (const glossaryPath of glossaryFiles) {
  if (!fs.existsSync(glossaryPath)) continue;
  const glossary = JSON.parse(fs.readFileSync(glossaryPath, 'utf8'));
  const rel = path.relative(root, glossaryPath).replace(/\\/g, '/');
  totalKeys += Object.keys(glossary).length;

  for (const [key, entry] of Object.entries(glossary)) {
    if (!entry || typeof entry !== 'object') continue;
    const en = String(entry.en ?? '');
    for (const lang of ['ar', 'ur']) {
      const val = String(entry[lang] ?? '');
      if (isEmpty(val)) {
        problems.push({ file: rel, lang, key, reason: 'empty' });
        continue;
      }
      if (hasQuestionMarksCorruption(val)) {
        problems.push({ file: rel, lang, key, reason: 'question-marks-corruption' });
        continue;
      }
      if (val === en && isLatinText(en) && !isAllowedIdentical(en)) {
        problems.push({ file: rel, lang, key, reason: 'same-as-en-latin' });
      }
      // ar/ur must contain Arabic-script characters unless it's an allowed identical (number/symbol/email/url)
      if (!hasArabicScript(val) && !isAllowedIdentical(val)) {
        problems.push({ file: rel, lang, key, reason: 'missing-arabic-script' });
      }
    }
  }
}

if (problems.length) {
  console.error(`check-i18n: FAILED (${problems.length} issue(s))`);
  for (const p of problems.slice(0, 200)) {
    console.error(`[i18n] ${p.file} ${p.lang} ${p.key} (${p.reason})`);
  }
  if (problems.length > 200) console.error(`...and ${problems.length - 200} more`);
  process.exit(1);
}

console.log(`check-i18n: OK (${totalKeys} keys checked across ${glossaryFiles.length} files)`);
