import Book from '../models/Book.js';
import Level from '../models/Level.js';
import AppError from '../utils/AppError.js';
import r2Service from '../services/r2Service.js';
import * as usageService from '../services/usageService.js';
import { detectFileType } from '../utils/fileCheck.js';
import { BOOK_STATUS, BOOK_MAX_BYTES, BOOK_MAX_MB } from '../config/constants.js';

// Response mein kabhi fileKey nahi (sirf id/title/status)
function serializeBook(book, levelNumber) {
  return {
    id: book._id,
    title: book.title,
    levelId: book.levelId,
    levelNumber: levelNumber ?? null,
    fileSize: Number(book.fileSize) || 0,
    isPublic: !!book.isPublic,
    isHidden: !!book.isHidden,
    status: book.status || BOOK_STATUS.READY,
    createdAt: book.createdAt
  };
}

function parseIsPublic(value) {
  return value === true || value === 'true';
}

async function requireLevel(levelId, details) {
  if (!levelId) {
    throw new AppError('VALIDATION', 'levelId is required', 400, details);
  }
  const level = await Level.findById(levelId);
  if (!level) {
    throw new AppError('NOT_FOUND', 'Level not found', 404);
  }
  return level;
}

async function presignBookCore(req, res) {
  const { levelId, title, isPublic, sizeBytes } = req.body || {};

  const level = await requireLevel(levelId, [{ field: 'levelId', message: 'Required' }]);
  if (!title || String(title).trim() === '') {
    throw new AppError('VALIDATION', 'title is required', 400, [
      { field: 'title', message: 'Required' }
    ]);
  }

  const size = Number(sizeBytes);
  if (!Number.isFinite(size) || size <= 0) {
    throw new AppError('VALIDATION', 'sizeBytes is required', 400, [
      { field: 'sizeBytes', message: 'Required' }
    ]);
  }
  if (size > BOOK_MAX_BYTES) {
    throw new AppError('FILE_TOO_LARGE', `Book PDF max ${BOOK_MAX_MB} MB ho sakta hai`, 413);
  }

  // Gates: storage >= block (403) ya Class A >= block (429)
  const usage = await usageService.assertUploadAllowed();

  const uploadKey = r2Service.generateRandomKey('books', 'pdf');
  const putUrl = await r2Service.getPresignedPutUrl(uploadKey, {
    contentType: 'application/pdf',
    contentLength: size,
    expiresIn: 300
  });

  // Har successful presign Class A operation hai
  await usageService.incrementClassA();

  res.status(201).json({
    data: {
      uploadKey: putUrl.key || uploadKey,
      url: putUrl.url,
      expiresIn: Number(putUrl.expiresIn) || 300,
      levelId: level._id,
      isPublic: parseIsPublic(isPublic),
      usage: {
        storage: { percent: usage.storage.percent, level: usage.storage.level },
        classA: { percent: usage.classA.percent, level: usage.classA.level }
      }
    }
  });
}

async function confirmBookCore(req, res) {
  const { uploadKey, levelId, title, isPublic } = req.body || {};

  if (!uploadKey || typeof uploadKey !== 'string') {
    throw new AppError('VALIDATION', 'uploadKey is required', 400, [
      { field: 'uploadKey', message: 'Required' }
    ]);
  }
  const level = await requireLevel(levelId, [{ field: 'levelId', message: 'Required' }]);
  if (!title || String(title).trim() === '') {
    throw new AppError('VALIDATION', 'title is required', 400, [
      { field: 'title', message: 'Required' }
    ]);
  }

  const head = await r2Service.headObject(uploadKey);
  if (!head || head.exists === false) {
    throw new AppError('NOT_FOUND', 'Uploaded file not found, upload dobara karein', 404);
  }

  const uploadedSize = Number(head.contentLength) || 0;
  if (uploadedSize > BOOK_MAX_BYTES) {
    throw new AppError('FILE_TOO_LARGE', `Book PDF max ${BOOK_MAX_MB} MB ho sakta hai`, 413);
  }

  const contentType = String(head.contentType || '');
  if (contentType && !contentType.toLowerCase().includes('pdf')) {
    throw new AppError('FILE_TYPE_NOT_ALLOWED', 'Only PDF files are allowed', 415);
  }

  const book = await Book.create({
    levelId,
    title: String(title).trim(),
    fileKey: uploadKey,
    fileSize: uploadedSize,
    isPublic: parseIsPublic(isPublic),
    status: BOOK_STATUS.UPLOADING,
    uploadedBy: req.user && req.user._id ? req.user._id : undefined
  });

  // Magic bytes check (pehle 16 bytes) – galat file to reject + R2 se delete
  const bytes = await r2Service.getObjectBytes(uploadKey);
  const fileType = detectFileType(bytes);

  if (!fileType || fileType.ext !== 'pdf') {
    book.status = BOOK_STATUS.REJECTED;
    await book.save();
    await r2Service.deleteObject(uploadKey);
    throw new AppError('FILE_REJECTED', 'File rejected: PDF magic bytes nahi mile', 422);
  }

  book.status = BOOK_STATUS.READY;
  await book.save();

  await usageService.incrementClassA();

  res.status(201).json({
    data: serializeBook(book, level.number)
  });
}

export {
  serializeBook,
  parseIsPublic,
  requireLevel,
  presignBookCore,
  confirmBookCore
};
