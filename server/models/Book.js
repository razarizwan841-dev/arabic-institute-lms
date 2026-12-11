// Book Model (TECHNICAL_STANDARDS.md section 4, R2-S1 storage status)
const mongoose = require('mongoose');
const { BOOK_STATUS } = require('../config/constants');

const bookSchema = new mongoose.Schema(
  {
    levelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Level',
      required: true
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    fileKey: {
      type: String,
      required: true // R2 file key
    },
    fileSize: {
      type: Number
    },
    isPublic: {
      type: Boolean,
      default: false
    },
    // R2-S1 – uploading -> ready | rejected (purane records default 'ready' se na tootein)
    status: {
      type: String,
      enum: Object.values(BOOK_STATUS),
      default: BOOK_STATUS.READY
    },
    // R2-S1 – hide karne ke liye alag boolean (status se mukhtalif)
    isHidden: {
      type: Boolean,
      default: false
    },
    // R2-S1 – legacy records ke liye optional
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false
    }
  },
  {
    timestamps: true
  }
);

// Indexes from TECHNICAL_STANDARDS.md section 4 (+ R2-S1 storage usage query)
bookSchema.index({ levelId: 1 });
bookSchema.index({ status: 1, isHidden: 1 });

const Book = mongoose.model('Book', bookSchema);

module.exports = Book;
