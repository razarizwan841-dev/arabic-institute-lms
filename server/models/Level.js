// Level Model (Naming Overrides & TECHNICAL_STANDARDS.md)
const mongoose = require('mongoose');
const { LEVEL_CATEGORIES, COURSE_NAME } = require('../config/constants');

const lessonSchema = new mongoose.Schema(
  {
    lessonNumber: {
      type: Number,
      required: true
    },
    title: {
      en: { type: String, required: true },
      ur: { type: String, required: true },
      ar: { type: String, required: true }
    },
    description: String
  },
  { _id: false }
);

const chapterSchema = new mongoose.Schema(
  {
    chapterNumber: {
      type: Number,
      required: true
    },
    title: {
      en: { type: String, required: true },
      ur: { type: String, required: true },
      ar: { type: String, required: true }
    },
    lessons: [lessonSchema]
  },
  { _id: false }
);

const levelSchema = new mongoose.Schema(
  {
    course: {
      type: String,
      default: COURSE_NAME,
      required: true
    },
    number: {
      type: Number,
      required: true,
      unique: true,
      min: 1,
      max: 8
    },
    category: {
      type: String,
      enum: Object.values(LEVEL_CATEGORIES),
      required: true
    },
    fee: {
      type: Number,
      required: true
    },
    title: {
      en: { type: String, required: true },
      ur: { type: String, required: true },
      ar: { type: String, required: true }
    },
    description: {
      en: String,
      ur: String,
      ar: String
    },
    syllabus: [chapterSchema],
    isPublished: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

// Indexes from TECHNICAL_STANDARDS.md section 4
levelSchema.index({ category: 1, number: 1 });

const Level = mongoose.model('Level', levelSchema);

module.exports = Level;
