// AdmissionInquiry Model (Naming Overrides & TECHNICAL_STANDARDS.md section 4)
const mongoose = require('mongoose');
const { ADMISSION_INQUIRY_STATUS } = require('../config/constants');
const { isValidEmail, EMAIL_REGEX, EMAIL_INVALID_MESSAGE } = require('../validators/emailValidator');

const admissionInquirySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    phone: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      // STEP EMAIL-S1: strict rule (gmail.com/googlemail.com ke alawa koi gmail domain nahi)
      match: [EMAIL_REGEX, EMAIL_INVALID_MESSAGE],
      validate: {
        validator: (value) => isValidEmail(value),
        message: 'Email is not valid'
      }
    },
    selectedLevel: {
      type: Number,
      min: 1,
      max: 8
    },
    batchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Batch'
    },
    status: {
      type: String,
      enum: Object.values(ADMISSION_INQUIRY_STATUS),
      default: ADMISSION_INQUIRY_STATUS.NEW,
      required: true
    },
    notes: {
      type: String
    }
  },
  {
    timestamps: true
  }
);

// Indexes from TECHNICAL_STANDARDS.md section 4
admissionInquirySchema.index({ status: 1, createdAt: -1 });
admissionInquirySchema.index({ batchId: 1 });

const AdmissionInquiry = mongoose.model('AdmissionInquiry', admissionInquirySchema);

module.exports = AdmissionInquiry;
