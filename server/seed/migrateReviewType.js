// migrateReviewType.js — testimonial video support
// Purane Review records ke liye `type: 'text'` backfill karta hai.
// Sirf `type` set karta hai jab field missing/empty ho.
//
// Usage (server folder se):
//   node seed/migrateReviewType.js --dry-run   -> sirf counts, KOI write nahi
//   node seed/migrateReviewType.js             -> update likhta hai
import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { envConfig } from '../config/env.js';
import Review from '../models/Review.js';

async function migrateReviewType({ dryRun = false, ReviewModel = Review } = {}) {
  const filter = { $or: [{ type: { $exists: false } }, { type: null }, { type: '' }] };
  const docs = await ReviewModel.find(filter).select('_id type').lean();

  const counts = {
    scannedMissing: docs.length,
    toUpdate: docs.length,
    updated: 0,
  };

  if (!dryRun && docs.length > 0) {
    const operations = docs.map((doc) => ({
      updateOne: { filter: { _id: doc._id }, update: { $set: { type: 'text' } } },
    }));
    const res = await ReviewModel.collection.bulkWrite(operations, { ordered: false });
    counts.updated = Number(res?.modifiedCount || 0);
  }

  return counts;
}

function isDryRun(argv = process.argv) {
  return argv.includes('--dry-run') || argv.includes('--dryrun');
}

async function run() {
  const dryRun = isDryRun();
  console.log(`[REVIEW-TYPE] Starting${dryRun ? ' (dry-run: koi write nahi)' : ''}...`);
  await connectDB(envConfig.MONGODB_URI);
  const counts = await migrateReviewType({ dryRun });
  console.log(`[REVIEW-TYPE] missing type: ${counts.scannedMissing} | to update: ${counts.toUpdate}${dryRun ? '' : ` | updated: ${counts.updated}`}`);
  console.log(dryRun ? '[REVIEW-TYPE] Dry-run complete (0 writes).' : '[REVIEW-TYPE] Migration complete.');
  return counts;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run()
    .then(async () => {
      await disconnectDB();
      process.exit(0);
    })
    .catch((err) => {
      console.error('[REVIEW-TYPE FATAL]', err);
      process.exit(1);
    });
}

export { migrateReviewType, isDryRun };
export default migrateReviewType;
