// Admin Book Controller (API_CONTRACT.md section 6, R2-S1 direct R2 upload)
// Flow: presign -> browser PUT (R2) -> confirm (HEAD + magic bytes) -> ready
const Book = require('../../models/Book');
const Level = require('../../models/Level');
const AppError = require('../../utils/AppError');
const r2Service = require('../../services/r2Service');
const usageService = require('../../services/usageService');
const { detectFileType } = require('../../utils/fileCheck');
const { BOOK_STATUS, BOOK_MAX_BYTES, BOOK_MAX_MB } = require('../../config/constants');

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

// POST /api/admin/books/presign – gate check + presigned PUT URL (300s)
async function presignBook(req, res) {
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

// POST /api/admin/books/:id/confirm – HEAD size/type -> magic bytes -> ready | rejected
async function confirmBook(req, res) {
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

// GET /api/admin/books?levelId= – list (fileKey kabhi nahi)
async function listBooks(req, res) {
  const { levelId } = req.query || {};
  const filter = {};
  if (levelId) {
    filter.levelId = levelId;
  }

  const books = await Book.find(filter)
    .sort({ createdAt: -1 })
    .populate('levelId', 'number')
    .lean();

  res.status(200).json({
    data: books.map((book) => serializeBook(book, book.levelId ? book.levelId.number : null))
  });
}

// DELETE /api/admin/books/:id – R2 object delete, phir DB record (gate kabhi nahi)
async function deleteBook(req, res) {
  const book = await Book.findById(req.params.id);
  if (!book) {
    throw new AppError('NOT_FOUND', 'Book not found', 404);
  }

  await r2Service.deleteObject(book.fileKey);
  await Book.deleteOne({ _id: book._id });

  await usageService.incrementClassA();

  res.status(200).json({
    data: { id: book._id, deleted: true }
  });
}

// PATCH /api/admin/books/:id/hidden – { isHidden } (status se alag)
async function setHidden(req, res) {
  const { isHidden } = req.body || {};
  if (typeof isHidden !== 'boolean') {
    throw new AppError('VALIDATION', 'isHidden must be boolean', 400, [
      { field: 'isHidden', message: 'Required' }
    ]);
  }

  const book = await Book.findByIdAndUpdate(
    req.params.id,
    { isHidden },
    { new: true }
  ).populate('levelId', 'number');

  if (!book) {
    throw new AppError('NOT_FOUND', 'Book not found', 404);
  }

  res.status(200).json({
    data: serializeBook(book, book.levelId ? book.levelId.number : null)
  });
}

module.exports = {
  presignBook,
  confirmBook,
  listBooks,
  deleteBook,
  setHidden
};
