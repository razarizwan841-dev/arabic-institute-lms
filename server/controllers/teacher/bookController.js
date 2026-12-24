// Teacher Book Controller (R2-S1 direct R2 upload, teacher-owned books)
// Flow same as admin: presign -> browser PUT (R2) -> confirm (HEAD + magic bytes) -> ready
import Book from '../../models/Book.js';
import AppError from '../../utils/AppError.js';
import r2Service from '../../services/r2Service.js';
import * as usageService from '../../services/usageService.js';
import { serializeBook, presignBookCore, confirmBookCore } from '../bookShared.js';

function assertTeacherOwnsBook(book, userId) {
  if (!book) {
    throw new AppError('NOT_FOUND', 'Book not found', 404);
  }
  if (!book.uploadedBy || String(book.uploadedBy) !== String(userId)) {
    throw new AppError('FORBIDDEN', 'You do not have permission to manage this book', 403);
  }
}

// POST /api/teacher/books/presign
async function presignBook(req, res) {
  return presignBookCore(req, res);
}

// POST /api/teacher/books/confirm
async function confirmBook(req, res) {
  return confirmBookCore(req, res);
}

// GET /api/teacher/books – only own books (including hidden)
async function listBooks(req, res) {
  const books = await Book.find({ uploadedBy: req.user._id })
    .sort({ createdAt: -1 })
    .populate('levelId', 'number')
    .lean();

  res.status(200).json({
    data: books.map((book) => serializeBook(book, book.levelId ? book.levelId.number : null))
  });
}

// DELETE /api/teacher/books/:id – only own book
async function deleteBook(req, res) {
  const book = await Book.findById(req.params.id);
  assertTeacherOwnsBook(book, req.user._id);

  await r2Service.deleteObject(book.fileKey);
  await Book.deleteOne({ _id: book._id });

  await usageService.incrementClassA();

  res.status(200).json({
    data: { id: book._id, deleted: true }
  });
}

// PATCH /api/teacher/books/:id/hidden – only own book
async function setHidden(req, res) {
  const { isHidden } = req.body || {};
  if (typeof isHidden !== 'boolean') {
    throw new AppError('VALIDATION', 'isHidden must be boolean', 400, [
      { field: 'isHidden', message: 'Required' }
    ]);
  }

  const book = await Book.findById(req.params.id);
  assertTeacherOwnsBook(book, req.user._id);

  book.isHidden = isHidden;
  await book.save();
  await book.populate('levelId', 'number');

  res.status(200).json({
    data: serializeBook(book, book.levelId ? book.levelId.number : null)
  });
}

export {
  presignBook,
  confirmBook,
  listBooks,
  deleteBook,
  setHidden
};
