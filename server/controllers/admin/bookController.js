// Admin Book Controller (API_CONTRACT.md section 6, R2-S1 direct R2 upload)
// Flow: presign -> browser PUT (R2) -> confirm (HEAD + magic bytes) -> ready
import Book from '../../models/Book.js';
import AppError from '../../utils/AppError.js';
import r2Service from '../../services/r2Service.js';
import * as usageService from '../../services/usageService.js';
import { BOOK_STATUS } from '../../config/constants.js';
import { serializeBook, presignBookCore, confirmBookCore } from '../bookShared.js';

// POST /api/admin/books/presign – gate check + presigned PUT URL (300s)
async function presignBook(req, res) {
  return presignBookCore(req, res);
}

// POST /api/admin/books/:id/confirm – HEAD size/type -> magic bytes -> ready | rejected
async function confirmBook(req, res) {
  return confirmBookCore(req, res);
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

export {
  presignBook,
  confirmBook,
  listBooks,
  deleteBook,
  setHidden
};
