// Level Seeding Script: 3 Sample Levels (M6.6b)
import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { envConfig } from '../config/env.js';
import { Level } from '../models/index.js';
import { LEVEL_CATEGORIES, COURSE_NAME } from '../config/constants.js';

const LEVELS_DATA = [
  {
    course: COURSE_NAME,
    number: 1,
    category: LEVEL_CATEGORIES.BASIC,
    fee: 5000,
    title: {
      en: 'Basic',
      ur: 'بنیادی',
      ar: 'أساسي'
    },
    description: {
      en: 'Foundational Arabic basics: letters, vocabulary, and simple sentences.',
      ur: 'بنیادی عربی: حروف، بنیادی الفاظ اور سادہ جملے۔',
      ar: 'العربية الأساسية: الحروف والمفردات والجمل البسيطة.'
    },
    syllabus: [],
    isPublished: true
  },
  {
    course: COURSE_NAME,
    number: 4,
    category: LEVEL_CATEGORIES.INTERMEDIATE,
    fee: 6000,
    title: {
      en: 'Intermediate',
      ur: 'متوسط',
      ar: 'متوسط'
    },
    description: {
      en: 'Intermediate Arabic: grammar, morphology, syntax, and classical texts.',
      ur: 'متوسط عربی: گرامر، صرف، نحو اور کلاسیکی متون۔',
      ar: 'العربية المتوسطة: النحو والصرف والجمل والنصوص التراثية.'
    },
    syllabus: [],
    isPublished: true
  },
  {
    course: COURSE_NAME,
    number: 7,
    category: LEVEL_CATEGORIES.ADVANCED,
    fee: 7000,
    title: {
      en: 'Advanced',
      ur: 'ایڈوانس',
      ar: 'متقدم'
    },
    description: {
      en: 'Advanced Arabic: literature, rhetoric, and scholarly studies.',
      ur: 'ایڈوانس عربی: ادب، بلاغت اور علمی تحقیق۔',
      ar: 'العربية المتقدمة: الأدب والبلاغة والبحث العلمي.'
    },
    syllabus: [],
    isPublished: true
  }
];

async function seedLevels() {
  console.log('[SEED LEVELS] Connecting to database...');
  await connectDB(envConfig.MONGODB_URI);

  for (const levelData of LEVELS_DATA) {
    const savedLevel = await Level.findOneAndUpdate(
      { number: levelData.number },
      { $set: levelData },
      { upsert: true, new: true }
    );
    console.log(`[SEED LEVELS] Seeded Level ${savedLevel.number} (${savedLevel.category}) - ${savedLevel.title.en}`);
  }

  console.log('[SEED LEVELS] All sample levels successfully seeded.');
  await disconnectDB();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  seedLevels()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[SEED LEVELS FATAL]', err);
      process.exit(1);
    });
}

export { seedLevels, LEVELS_DATA };
