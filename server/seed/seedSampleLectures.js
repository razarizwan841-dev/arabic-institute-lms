// Sample Lectures Seeding Script (M6.11)
import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { envConfig } from '../config/env.js';
import { SampleLecture } from '../models/index.js';

const SAMPLE_LECTURES_DATA = [
  {
    level: 1,
    title: {
      en: 'Arabic Alphabet Basics',
      ur: 'عربی حروف کی بنیادیں',
      ar: 'الحروف العربية الأساسية'
    },
    description: {
      en: 'Learn the Arabic alphabet: letter shapes, pronunciation, and the first building blocks of reading.',
      ur: 'عربی حروف: حروف کی شکل، تلفظ اور پڑھنے کے بنیادی اجزاء سیکھیں۔',
      ar: 'تعلم الحروف العربية: أشكال الحروف والنطق والعناصر الأساسية للقراءة.'
    },
    videoUrl: 'https://www.youtube.com/watch?v=arabicAlphabet01',
    isPublic: true,
    order: 1
  },
  {
    level: 4,
    title: {
      en: 'Intermediate Grammar Preview',
      ur: 'متوسط عربی گرامر کا ایک مختصر جائزہ',
      ar: 'نظرة أولية إلى قواعد اللغة العربية المتوسطة'
    },
    description: {
      en: 'Preview of intermediate Arabic grammar: cases, morphology, and sentence structure.',
      ur: 'درمیانی عربی گرامر کا ایک مختصر جائزہ: حالات، صرف اور جملہ سازی۔',
      ar: 'نظرة إلى قواعد اللغة العربية المتوسطة: الحالات والصرف وبناء الجمل.'
    },
    videoUrl: 'https://www.youtube.com/watch?v=arabicGrammar04',
    isPublic: true,
    order: 2
  },
  {
    level: 7,
    title: {
      en: 'Advanced Texts Preview',
      ur: 'ایڈوانس عربی متون کا مختصر جائزہ',
      ar: 'نظرة إلى النصوص العربية المتقدمة'
    },
    description: {
      en: 'Preview of advanced Arabic texts: classical literature, rhetoric, and scholarly studies.',
      ur: 'ایڈوانس عربی متون کا مختصر جائزہ: کلاسیکی ادب، بلاغت اور علمی تحقیقات۔',
      ar: 'نظرة إلى النصوص العربية المتقدمة: الأدب والبلاغة والدراسات العلمية.'
    },
    videoUrl: 'https://www.youtube.com/watch?v=arabicTexts07',
    isPublic: true,
    order: 3
  }
];

async function seedSampleLectures() {
  console.log('[SEED SAMPLE LECTURES] Connecting to database...');
  await connectDB(envConfig.MONGODB_URI);

  for (const lectureData of SAMPLE_LECTURES_DATA) {
    const savedLecture = await SampleLecture.findOneAndUpdate(
      { 'title.en': lectureData.title.en },
      { $set: lectureData },
      { upsert: true, new: true }
    );
    console.log(
      `[SEED SAMPLE LECTURES] Upserted Lecture "${savedLecture.title.en}" ` +
      `(order: ${savedLecture.order}, isPublic: ${savedLecture.isPublic})`
    );
  }

  const totalLectures = await SampleLecture.countDocuments();
  console.log(`[SEED SAMPLE LECTURES] Total sample lectures in DB: ${totalLectures}`);

  await disconnectDB();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  seedSampleLectures()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[SEED SAMPLE LECTURES FATAL]', err);
      process.exit(1);
    });
}

export { seedSampleLectures, SAMPLE_LECTURES_DATA };
