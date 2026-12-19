// migrateReviewStatus.js – STEP REVIEWS-STATUS
// Purane Review records ke liye naya `status` field fill karta hai.
// Public site waise bhi sirf `isApprovedForSite` dekhti hai, isliye ye script
// sirf `status` set karti hai — koi aur field nahi badalti.
//
// Derivation (purane data ke liye):
//   isApprovedForSite true                      -> 'approved'
//   false + updatedAt > createdAt               -> 'hidden'  (admin ne action liya tha)
//   false + kabhi update nahi (updatedAt<=created) -> 'pending'
//
// Usage (server folder se):
//   node seed/migrateReviewStatus.js --dry-run   -> sirf counts, KOI write nahi
//   node seed/migrateReviewStatus.js             -> update likhta hai
import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { envConfig } from '../config/env.js';
import Review from '../models/Review.js';

const REVIEW_STATUS = Object.freeze({
  PENDING: 'pending',
  APPROVED: 'approved',
  HIDDEN: 'hidden'
});

// Pure helper (unit-tested) – kisi bhi legacy review doc se naya status.
function deriveStatusFromLegacy(review = {}) {
  if (review.isApprovedForSite === true) return REVIEW_STATUS.APPROVED;
  const created = Date.parse(review.createdAt || '');
  const updated = Date.parse(review.updatedAt || '');
  if (!Number.isNaN(created) && !Number.isNaN(updated) && updated > created) {
    return REVIEW_STATUS.HIDDEN;
  }
  return REVIEW_STATUS.PENDING;
}

// Scan -> plan -> (write). Dry-run par sirf counts return hote hain.
// .lean() isliye taaki mongoose defaults doc par chup-chaap na lag jayen
// (legacy docs mein status field hi nahi hoti).
async function migrateReviewStatus({ dryRun = false, ReviewModel = Review } = {}) {
  const docs = await ReviewModel.find({})
    .select('_id status isApprovedForSite createdAt updatedAt')
    .lean();

  const counts = {
    scanned: docs.length,
    alreadyCorrect: 0,
    toUpdate: 0,
    approved: 0,
    hidden: 0,
    pending: 0
  };
  const operations = [];

  for (const doc of docs) {
    const status = deriveStatusFromLegacy(doc);
    if (doc.status === status) {
      counts.alreadyCorrect += 1;
      continue;
    }
    counts.toUpdate += 1;
    counts[status] += 1;
    operations.push({
      updateOne: { filter: { _id: doc._id }, update: { $set: { status } } }
    });
  }

  if (!dryRun && operations.length > 0) {
    // Native bulkWrite (mongoose nahi) – warna mongoose `updatedAt` ko khud
    // bump kar deta hai aur migration idempotent nahi rehti (pending doc
    // agli baar "hidden" derive hota). Migration sirf `status` set karti hai.
    await ReviewModel.collection.bulkWrite(operations, { ordered: false });
  }

  return counts;
}

function isDryRun(argv = process.argv) {
  return argv.includes('--dry-run') || argv.includes('--dryrun');
}

async function run() {
  const dryRun = isDryRun();
  console.log(`[REVIEW-STATUS] Starting${dryRun ? ' (dry-run: koi write nahi)' : ''}...`);
  await connectDB(envConfig.MONGODB_URI);
  const counts = await migrateReviewStatus({ dryRun });
  console.log(
    `[REVIEW-STATUS] scanned: ${counts.scanned} | already correct: ${counts.alreadyCorrect} | to update: ${counts.toUpdate}`
  );
  console.log(
    `[REVIEW-STATUS] -> approved: ${counts.approved}, hidden: ${counts.hidden}, pending: ${counts.pending}`
  );
  console.log(dryRun ? '[REVIEW-STATUS] Dry-run complete (0 writes).' : '[REVIEW-STATUS] Migration complete.');
  return counts;
}

// syncIndexes.js wahi guard pattern – import par run na ho.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run()
    .then(async () => {
      await disconnectDB();
      process.exit(0);
    })
    .catch((err) => {
      console.error('[REVIEW-STATUS FATAL]', err);
      process.exit(1);
    });
}

export { REVIEW_STATUS, deriveStatusFromLegacy, migrateReviewStatus, isDryRun };
export default migrateReviewStatus;
