// Student Book Controller (API_CONTRACT.md section 3, R2-S1 direct R2 download)
const Book = require('../../models/Book');
const Batch = require('../../models/Batch');
const Level = require('../../models/Level');
const AppError = require('../../utils/AppError');
const r2Service = require('../../services/r2Service');
const usageService = require('../../services/usageService');
const { BOOK_STATUS } = require('../../config/constants');

async function resolveStudentLevelId(student) {
  if (student.batchId) {
    const batch = await Batch.findById(student.batchId).select('levelId').lean();
    if (batch && batch.levelId) {
      return batch.levelId;
    }
  }

  const number = student.confirmedLevel || student.requestedLevel;
  if (!number) return null;

  const level = await Level.findOne({ number }).select('_id').lean();
  return level ? level._id : null;
}

function serializeBook(book) {
  return {
    id: book._id,
    title: book.title,
    levelId: book.levelId,
    fileSize: Number(book.fileSize) || 0,
    isPublic: !!book.isPublic,
    createdAt: book.createdAt
  };
}

// GET /api/student/books – sirf apni level ki ya public, ready aur visible (fileKey kabhi nahi)
async function listBooks(req, res) {
  const levelId = await resolveStudentLevelId(req.user);

  const visibility = [{ isPublic: true }];
  if (levelId) {
    visibility.push({ levelId });
  }

  const books = await Book.find({
    status: BOOK_STATUS.READY,
    isHidden: { $ne: true },
    $or: visibility
  })
    .sort({ createdAt: -1 })
    .select('levelId title fileSize isPublic createdAt')
    .lean();

  res.status(200).json({
    data: books.map(serializeBook)
  });
}

// GET /api/student/books/:id/download
async function downloadBook(req, res) {
  const book = await Book.findById(req.params.id);
  if (!book) {
    throw new AppError('NOT_FOUND', 'Book not found', 404);
  }

  // Ready aur visible hona zaroori hai (uploading/rejected/hidden -> 404)
  if (book.status !== BOOK_STATUS.READY || book.isHidden) {
    throw new AppError('NOT_FOUND', 'This book is not available right now', 404);
  }

  if (!book.isPublic) {
    const levelId = await resolveStudentLevelId(req.user);
    if (!levelId || String(levelId) !== String(book.levelId)) {
      throw new AppError('FORBIDDEN', 'This book is not available for your level', 403);
    }
  }

  // Class B gate: 90% par signed URL issue ruk jata hai (429)
  await usageService.assertSignedUrlAllowed();
  await usageService.incrementClassB();

  // Chhoti expiry (300s, max 600s)
  const url = await r2Service.getPresignedGetUrl(book.fileKey, 300);

  // Never return fileKey; only the signed (or stubbed) URL.
  res.status(200).json({
    data: { url }
  });
}

module.exports = {
  listBooks,
  downloadBook
};
