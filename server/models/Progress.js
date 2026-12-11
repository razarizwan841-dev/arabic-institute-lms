// Progress Model (TECHNICAL_STANDARDS.md section 4)
const mongoose = require('mongoose');

const completedLessonSchema = new mongoose.Schema(
  {
    chapterNumber: { type: Number, required: true },
    lessonNumber: { type: Number, required: true },
    completedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const progressSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    levelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Level',
      required: true
    },
    completedLessons: [completedLessonSchema]
  },
  {
    timestamps: true
  }
);

// Indexes from TECHNICAL_STANDARDS.md section 4
progressSchema.index({ studentId: 1, levelId: 1 }, { unique: true });

const Progress = mongoose.model('Progress', progressSchema);

module.exports = Progress;
