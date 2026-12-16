// Glossary helper to read shared/glossary.json (TECHNICAL_STANDARDS.md section 2)
import fs from 'fs';
import { fileURLToPath } from 'node:url';

let cachedGlossary = null;

function loadGlossary() {
  if (cachedGlossary) {
    return cachedGlossary;
  }
  const glossaryPath = fileURLToPath(new URL('../../shared/glossary.json', import.meta.url));
  try {
    const rawData = fs.readFileSync(glossaryPath, 'utf8');
    cachedGlossary = JSON.parse(rawData);
    return cachedGlossary;
  } catch (error) {
    console.error(`[GLOSSARY ERROR] Failed to read ${glossaryPath}: ${error.message}`);
    return {};
  }
}

function getTerm(key, lang = 'en', gender = 'male') {
  const glossary = loadGlossary();
  const entry = glossary[key];
  if (!entry) {
    return key;
  }

  if (gender === 'female') {
    if (lang === 'ur' && entry.ur_female) {
      return entry.ur_female;
    }
    if (lang === 'ar' && entry.ar_female) {
      return entry.ar_female;
    }
  }

  return entry[lang] || entry.en || key;
}

export {
  loadGlossary,
  getTerm
};
