// Assignment Model (TECHNICAL_STANDARDS.md section 4)
const mongoose = require('mongoose');
const { ASSIGNMENT_TARGET_TYPES, ASSIGNMENT_SUBMISSION_STATUS } = require('../config/constants');

const submissionSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    text: String,
    fileKey: String, // R2 storage key
    submittedAt: {
      type: Date,
      default: Date.now
    },
    status: {
      type: String,
      enum: Object.values(ASSIGNMENT_SUBMISSION_STATUS),
      default: ASSIGNMENT_SUBMISSION_STATUS.SUBMITTED
    },
    feedback: String,
    reviewedAt: Date
  },
  { _id: false }
);

const assignmentSchema = new mongoose.Schema(
  {
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    details: {
      type: String,
      required: true
    },
    targetType: {
      type: String,
      enum: Object.values(ASSIGNMENT_TARGET_TYPES),
      required: true
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },
    dueDate: {
      type: Date,
      required: true
    },
    fileKey: {
      type: String // Attachment file key in R2
    },
    submissions: [submissionSchema]
  },
  {
    timestamps: true
  }
);

// Indexes from TECHNICAL_STANDARDS.md section 4
assignmentSchema.index({ teacherId: 1, createdAt: -1 });
assignmentSchema.index({ targetType: 1, targetId: 1 });
assignmentSchema.index({ 'submissions.studentId': 1 });

const Assignment = mongoose.model('Assignment', assignmentSchema);

module.exports = Assignment;
