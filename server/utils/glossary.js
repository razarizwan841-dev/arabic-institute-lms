// Glossary helper to read shared/glossary.json (TECHNICAL_STANDARDS.md section 2)
const fs = require('fs');
const path = require('path');

let cachedGlossary = null;

function loadGlossary() {
  if (cachedGlossary) {
    return cachedGlossary;
  }
  const glossaryPath = path.resolve(__dirname, '../../shared/glossary.json');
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

module.exports = {
  loadGlossary,
  getTerm
};
