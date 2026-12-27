import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const glossaryPath = path.join(root, 'src', 'i18n', 'portalGlossary.json');
const glossary = JSON.parse(fs.readFileSync(glossaryPath, 'utf8'));

const isLatinText = (s) => /[A-Za-z]/.test(String(s || ''));
const isEmpty = (s) => String(s ?? '').trim() === '';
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
for (const [key, entry] of Object.entries(glossary)) {
  if (!entry || typeof entry !== 'object') continue;
  const en = String(entry.en ?? '');
  for (const lang of ['ar', 'ur']) {
    const val = String(entry[lang] ?? '');
    if (isEmpty(val)) {
      problems.push({ lang, key, reason: 'empty' });
      continue;
    }
    if (val === en && isLatinText(en) && !isAllowedIdentical(en)) {
      problems.push({ lang, key, reason: 'same-as-en-latin' });
    }
  }
}

if (problems.length) {
  console.error(`check-i18n: FAILED (${problems.length} issue(s))`);
  for (const p of problems.slice(0, 200)) {
    console.error(`[i18n] missing/invalid ${p.lang}: ${p.key} (${p.reason})`);
  }
  if (problems.length > 200) console.error(`...and ${problems.length - 200} more`);
  process.exit(1);
}

console.log(`check-i18n: OK (${Object.keys(glossary).length} keys checked)`);
