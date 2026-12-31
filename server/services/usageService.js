// R2 free-tier usage aur gates (STORAGE_SPEC.md section 5 & API_CONTRACT.md)
// Storage % = ready + visible books ka total fileSize / free storage.
// Class A = har successful presign/confirm/delete par atomic $inc (mahina).
// Class B = har signed GET URL issue par atomic $inc (roz).
import Book from '../models/Book.js';
import Review from '../models/Review.js';
import Counter from '../models/Counter.js';
import AppError from '../utils/AppError.js';
import { envConfig } from '../config/env.js';
import { USAGE_LEVELS, BOOK_STATUS } from '../config/constants.js';
import { getMonthString } from '../utils/dates.js';

const GIGABYTE = 1024 * 1024 * 1024;

function numberOr(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

// Limits envConfig se (test isay mutate kar ke thresholds set kar sakta hai)
function getLimits() {
  return {
    storageBytes: numberOr(envConfig.R2_FREE_STORAGE_GB, 10) * GIGABYTE,
    classA: numberOr(envConfig.R2_CLASS_A_FREE, 1000000),
    classB: numberOr(envConfig.R2_CLASS_B_FREE, 10000000),
    warnPercent: numberOr(envConfig.R2_WARN_PERCENT, 80),
    blockPercent: numberOr(envConfig.R2_BLOCK_PERCENT, 90)
  };
}

function toPercent(used, limit) {
  if (!limit || limit <= 0) return 0;
  const percent = (Number(used || 0) / limit) * 100;
  return Math.min(100, Math.round(percent * 10) / 10);
}

function levelFor(percent, limits) {
  if (percent >= limits.blockPercent) return USAGE_LEVELS.BLOCK;
  if (percent >= limits.warnPercent) return USAGE_LEVELS.WARNING;
  return USAGE_LEVELS.OK;
}

function getDayString(date = new Date()) {
  const d = new Date(date);
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${d.getUTCFullYear()}-${month}-${day}`;
}

function classAKey() {
  return `r2-class-a-${getMonthString()}`;
}

function classBKey() {
  return `r2-class-b-${getDayString()}`;
}

async function getCounterValue(key) {
  const doc = await Counter.findById(key).lean();
  return Number(doc && doc.sequenceValue) || 0;
}

async function incrementCounter(key, by = 1) {
  const doc = await Counter.findByIdAndUpdate(
    key,
    { $inc: { sequenceValue: by } },
    { new: true, upsert: true }
  );
  return Number(doc && doc.sequenceValue) || 0;
}

// Storage: sirf ready aur visible books count hoti hain (legacy records bhi)
async function getStorageUsage() {
  const limits = getLimits();
  const result = await Book.aggregate([
    {
      $match: {
        isHidden: { $ne: true },
        status: { $nin: [BOOK_STATUS.UPLOADING, BOOK_STATUS.REJECTED] }
      }
    },
    { $group: { _id: null, total: { $sum: '$fileSize' } } }
  ]);

  const usedBytes = Number(result[0] && result[0].total) || 0;
  const percent = toPercent(usedBytes, limits.storageBytes);

  return {
    usedBytes,
    limitBytes: Math.round(limits.storageBytes),
    percent,
    level: levelFor(percent, limits)
  };
}

async function getClassAUsage() {
  const limits = getLimits();
  const used = await getCounterValue(classAKey());
  const percent = toPercent(used, limits.classA);

  return {
    used,
    limit: Math.round(limits.classA),
    percent,
    level: levelFor(percent, limits),
    period: getMonthString()
  };
}

async function getClassBUsage() {
  const limits = getLimits();
  const used = await getCounterValue(classBKey());
  const percent = toPercent(used, limits.classB);

  return {
    used,
    limit: Math.round(limits.classB),
    percent,
    level: levelFor(percent, limits),
    period: getDayString(),
    source: 'cloudflare-verify'
  };
}

async function getUsageSnapshot() {
  const [storage, classA, classB] = await Promise.all([
    getStorageUsage(),
    getClassAUsage(),
    getClassBUsage()
  ]);
  return { storage, classA, classB };
}

// Naye uploads par gate: storage ya Class A block par 403/429. Delete hamesha allowed.
async function assertUploadAllowed() {
  const [storage, classA] = await Promise.all([getStorageUsage(), getClassAUsage()]);

  if (storage.level === USAGE_LEVELS.BLOCK) {
    throw new AppError(
      'STORAGE_BLOCKED',
      'Storage free limit khatam ho gayi hai – pehle kuch books delete karein',
      403
    );
  }

  if (classA.level === USAGE_LEVELS.BLOCK) {
    throw new AppError(
      'UPLOAD_LIMIT_REACHED',
      'Cloudflare R2 Class A operations limit aa gayi hai, thodi der baad try karein',
      429
    );
  }

  return { storage, classA };
}

// Signed GET URL issue karne se pehle Class B gate (90% par band)
async function assertSignedUrlAllowed() {
  const classB = await getClassBUsage();

  if (classB.level === USAGE_LEVELS.BLOCK) {
    throw new AppError(
      'SIGNED_URL_PAUSED',
      'Book downloads abhi ke liye rok diye gaye hain, thodi der baad try karein',
      429
    );
  }

  return classB;
}

function incrementClassA() {
  return incrementCounter(classAKey());
}

function incrementClassB() {
  return incrementCounter(classBKey());
}



async function getVideoUsage() {
  const limits = getLimits();
  const maxCount = numberOr(envConfig.VIDEO_MAX_COUNT, 60);
  const maxBytes = numberOr(envConfig.VIDEO_MAX_BYTES, 4 * 1024 * 1024 * 1024);
  const warnPercent = numberOr(envConfig.R2_WARN_PERCENT, 80);
  const blockPercent = numberOr(envConfig.R2_BLOCK_PERCENT, 90);

  const result = await Review.aggregate([
    { $match: { type: 'video', videoProvider: 'r2', videoKey: { $exists: true, $nin: ['', null] } } },
    { $group: { _id: null, count: { $sum: 1 }, bytes: { $sum: { $ifNull: ['$sizeBytes', 0] } } } }
  ]);
  const count = Number(result[0]?.count || 0);
  const bytes = Number(result[0]?.bytes || 0);
  const countPercent = toPercent(count, maxCount);
  const bytesPercent = toPercent(bytes, maxBytes);
  const percent = Math.max(countPercent, bytesPercent);
  const warn = percent >= warnPercent;
  const blocked = percent >= blockPercent;
  return {
    count,
    maxCount: Math.round(maxCount),
    bytes,
    maxBytes: Math.round(maxBytes),
    countPercent,
    bytesPercent,
    percent,
    warn,
    blocked,
  };
}

async function assertVideoUploadAllowed() {
  // Existing global gates
  const usage = await assertUploadAllowed();
  const video = await getVideoUsage();
  if (video.blocked) {
    throw new AppError(
      'VIDEO_LIMIT_REACHED',
      'Video testimonial limit aa gayi hai �?" pehle kuch videos delete karein',
      403
    );
  }
  return { ...usage, video };
}
export {
  classAKey,
  classBKey,
  getLimits,
  getStorageUsage,
  getClassAUsage,
  getClassBUsage,
  getUsageSnapshot,
  assertUploadAllowed,
  assertSignedUrlAllowed,
  incrementClassA,
  incrementClassB,
  getVideoUsage,
  assertVideoUploadAllowed
};
