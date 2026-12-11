// Recording Model (Naming Overrides & TECHNICAL_STANDARDS.md section 4)
const mongoose = require('mongoose');

const recordingSchema = new mongoose.Schema(
  {
    batchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Batch',
      required: true
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    classDate: {
      type: Date,
      required: true
    },
    driveFileId: {
      type: String,
      select: false // Never returned in public or student responses
    },
    durationMinutes: {
      type: Number
    },
    fileSizeBytes: {
      type: Number
    },
    isVisible: {
      type: Boolean,
      default: true
    },
    status: {
      type: String,
      enum: ['ready', 'needs_compression'],
      default: 'ready'
    }
  },
  {
    timestamps: true
  }
);

// Indexes from TECHNICAL_STANDARDS.md section 4
recordingSchema.index({ batchId: 1, classDate: -1 });

const Recording = mongoose.model('Recording', recordingSchema);

module.exports = Recording;
