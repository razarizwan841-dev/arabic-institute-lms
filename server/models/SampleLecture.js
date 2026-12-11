// SampleLecture Model (Naming Overrides & TECHNICAL_STANDARDS.md section 4)
const mongoose = require('mongoose');

const sampleLectureSchema = new mongoose.Schema(
  {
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
    videoUrl: {
      type: String,
      required: true // YouTube link
    },
    isPublic: {
      type: Boolean,
      default: true
    },
    order: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: true
  }
);

// Indexes from TECHNICAL_STANDARDS.md section 4
sampleLectureSchema.index({ isPublic: 1, order: 1 });

const SampleLecture = mongoose.model('SampleLecture', sampleLectureSchema);

module.exports = SampleLecture;
