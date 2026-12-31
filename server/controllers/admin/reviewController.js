// Admin Review Controller
import Review from '../../models/Review.js';
import AppError from '../../utils/AppError.js';
import r2Service from '../../services/r2Service.js';
import * as usageService from '../../services/usageService.js';
import { envConfig } from '../../config/env.js';
import { isAllowedVideoType } from '../../utils/fileCheck.js';

const ALLOWED_VIDEO_TYPES = new Map([
  ['video/mp4', 'mp4'],
  ['video/webm', 'webm'],
  ['video/quicktime', 'mov'],
]);

function getVideoMaxBytes() {
  const mb = Number(envConfig.VIDEO_MAX_FILE_MB) || 30;
  return mb * 1024 * 1024;
}

function normalizeContentType(value) {
  return String(value || '').split(';')[0].trim().toLowerCase();
}

function extForContentType(contentType) {
  return ALLOWED_VIDEO_TYPES.get(normalizeContentType(contentType)) || null;
}

function assertAllowedVideoContentType(contentType) {
  const normalized = normalizeContentType(contentType);
  if (!ALLOWED_VIDEO_TYPES.has(normalized)) {
    throw new AppError('FILE_TYPE_NOT_ALLOWED', 'Only mp4, webm, or mov video files are allowed', 415);
  }
  return normalized;
}

async function listReviews(req, res) {
  const reviews = await Review.find().sort({ createdAt: -1 });
  res.status(200).json({ data: reviews });
}

async function approveReview(req, res) {
  const review = await Review.findByIdAndUpdate(
    req.params.id,
    { status: 'approved', isApprovedForSite: true },
    { new: true }
  );
  if (!review) {
    throw new AppError('NOT_FOUND', 'Review not found', 404);
  }
  res.status(200).json({ data: review });
}

async function hideReview(req, res) {
  const review = await Review.findByIdAndUpdate(
    req.params.id,
    { status: 'hidden', isApprovedForSite: false },
    { new: true }
  );
  if (!review) {
    throw new AppError('NOT_FOUND', 'Review not found', 404);
  }
  res.status(200).json({ data: review });
}

// GET /api/admin/reviews/video/usage
async function getVideoUsage(req, res) {
  const usage = await usageService.getVideoUsage();
  res.status(200).json({
    data: {
      count: usage.count,
      maxCount: usage.maxCount,
      bytes: usage.bytes,
      maxBytes: usage.maxBytes,
      warn: usage.warn,
      blocked: usage.blocked,
    }
  });
}

// POST /api/admin/reviews/video/presign
async function presignVideoReview(req, res) {
  const { contentType, sizeBytes } = req.body || {};
  const normalizedType = assertAllowedVideoContentType(contentType);

  const size = Number(sizeBytes);
  if (!Number.isFinite(size) || size <= 0) {
    throw new AppError('VALIDATION', 'sizeBytes is required', 400, [
      { field: 'sizeBytes', message: 'Required' }
    ]);
  }
  const maxBytes = getVideoMaxBytes();
  if (size > maxBytes) {
    throw new AppError('FILE_TOO_LARGE', `Video max ${Math.round(maxBytes / (1024 * 1024))} MB ho sakta hai`, 413);
  }

  // Existing global gates + video quota gate
  const usage = await usageService.assertVideoUploadAllowed();

  const ext = extForContentType(normalizedType) || 'mp4';
  const uploadKey = r2Service.generateRandomKey('review-videos', ext);
  const putUrl = await r2Service.getPresignedPutUrl(uploadKey, {
    contentType: normalizedType,
    contentLength: size,
    expiresIn: 300
  });

  await usageService.incrementClassA();

  res.status(201).json({
    data: {
      uploadKey: putUrl.key || uploadKey,
      url: putUrl.url,
      expiresIn: Number(putUrl.expiresIn) || 300,
      usage: {
        storage: { percent: usage.storage.percent, level: usage.storage.level },
        classA: { percent: usage.classA.percent, level: usage.classA.level },
      },
      videoUsage: {
        count: usage.video.count,
        maxCount: usage.video.maxCount,
        bytes: usage.video.bytes,
        maxBytes: usage.video.maxBytes,
        warn: usage.video.warn,
        blocked: usage.video.blocked,
      },
      warn: usage.video.warn,
    }
  });
}

// POST /api/admin/reviews/video/confirm
async function confirmVideoReview(req, res) {
  const { uploadKey, studentName, caption, levelLabel, contentType, sizeBytes, durationSeconds } = req.body || {};

  if (!uploadKey || typeof uploadKey !== 'string') {
    throw new AppError('VALIDATION', 'uploadKey is required', 400, [
      { field: 'uploadKey', message: 'Required' }
    ]);
  }
  const safeName = String(studentName || '').trim();
  if (!safeName) {
    throw new AppError('VALIDATION', 'studentName is required', 400, [
      { field: 'studentName', message: 'Required' }
    ]);
  }

  const normalizedType = assertAllowedVideoContentType(contentType);
  const maxBytes = getVideoMaxBytes();
  const declaredSize = Number(sizeBytes);
  if (!Number.isFinite(declaredSize) || declaredSize <= 0) {
    throw new AppError('VALIDATION', 'sizeBytes is required', 400, [
      { field: 'sizeBytes', message: 'Required' }
    ]);
  }
  if (declaredSize > maxBytes) {
    throw new AppError('FILE_TOO_LARGE', `Video max ${Math.round(maxBytes / (1024 * 1024))} MB ho sakta hai`, 413);
  }

  // Re-check quota/gates at confirm time too
  await usageService.assertVideoUploadAllowed();

  const head = await r2Service.headObject(uploadKey);
  if (!head || head.exists === false) {
    throw new AppError('NOT_FOUND', 'Uploaded file not found, upload dobara karein', 404);
  }

  const uploadedSize = Number(head.contentLength) || 0;
  if (uploadedSize <= 0) {
    throw new AppError('VALIDATION', 'Uploaded file is empty', 400);
  }
  if (uploadedSize > maxBytes) {
    await r2Service.deleteObject(uploadKey);
    throw new AppError('FILE_TOO_LARGE', `Video max ${Math.round(maxBytes / (1024 * 1024))} MB ho sakta hai`, 413);
  }

  const headType = normalizeContentType(head.contentType);
  if (headType && !ALLOWED_VIDEO_TYPES.has(headType)) {
    await r2Service.deleteObject(uploadKey);
    throw new AppError('FILE_TYPE_NOT_ALLOWED', 'Only mp4, webm, or mov video files are allowed', 415);
  }

  const bytes = await r2Service.getObjectBytes(uploadKey, 16);
  if (!isAllowedVideoType(bytes)) {
    await r2Service.deleteObject(uploadKey);
    throw new AppError('FILE_REJECTED', 'File rejected: video signature verify nahi hui', 422);
  }

  const safeDuration = Math.max(0, Math.floor(Number(durationSeconds) || 0));

  const review = await Review.create({
    type: 'video',
    videoProvider: 'r2',
    videoKey: uploadKey,
    videoUrl: '',
    mimeType: headType || normalizedType,
    sizeBytes: uploadedSize,
    durationSeconds: safeDuration,
    studentName: safeName,
    caption: String(caption || '').trim(),
    comment: String(caption || '').trim(),
    levelLabel: String(levelLabel || '').trim(),
    rating: 5,
    isApprovedForSite: true,
    status: 'approved',
  });

  await usageService.incrementClassA();

  res.status(201).json({ data: review });
}

// DELETE /api/admin/reviews/:id
async function deleteReview(req, res) {
  const review = await Review.findById(req.params.id);
  if (!review) {
    throw new AppError('NOT_FOUND', 'Review not found', 404);
  }

  if (review.type === 'video' && review.videoProvider === 'r2' && review.videoKey) {
    await r2Service.deleteObject(review.videoKey);
  }

  await Review.deleteOne({ _id: review._id });
  await usageService.incrementClassA();

  res.status(200).json({ data: { id: review._id, deleted: true } });
}

export {
  listReviews,
  approveReview,
  hideReview,
  getVideoUsage,
  presignVideoReview,
  confirmVideoReview,
  deleteReview
};
