// User Model (TECHNICAL_STANDARDS.md & AUTH_OTP_SPEC.md)
const mongoose = require('mongoose');
const { ROLES, ACCOUNT_STATUS, CLASS_MODES, GENDERS, LANGUAGES } = require('../config/constants');
const { isValidEmail, EMAIL_REGEX, EMAIL_INVALID_MESSAGE } = require('../validators/emailValidator');

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      // STEP EMAIL-S1: strict rule (gmail.com/googlemail.com ke alawa koi gmail domain nahi)
      match: [EMAIL_REGEX, EMAIL_INVALID_MESSAGE],
      validate: {
        validator: (value) => isValidEmail(value),
        message: 'Email is not valid'
      }
    },
    role: {
      type: String,
      enum: Object.values(ROLES),
      default: ROLES.STUDENT,
      required: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    phone: {
      type: String,
      trim: true
    },
    gender: {
      type: String,
      enum: Object.values(GENDERS)
    },
    country: {
      type: String,
      default: 'Pakistan',
      trim: true
    },
    timezone: {
      type: String,
      default: 'Asia/Karachi',
      trim: true
    },
    preferredLanguage: {
      type: String,
      enum: Object.values(LANGUAGES),
      default: LANGUAGES.UR
    },
    accountStatus: {
      type: String,
      enum: Object.values(ACCOUNT_STATUS),
      default: ACCOUNT_STATUS.ACTIVE,
      required: true
    },
    emailVerified: {
      type: Boolean,
      default: true // Email verified by OTP signup
    },
    isLocked: {
      type: Boolean,
      default: false
    },
    nextFeeDueDate: {
      type: Date
    },
    lastReminderSentAt: {
      type: Date
    },
    requestedLevel: {
      type: Number,
      min: 1,
      max: 8
    },
    confirmedLevel: {
      type: Number,
      min: 1,
      max: 8
    },
    monthlyFee: {
      type: Number
    },
    classMode: {
      type: String,
      enum: Object.values(CLASS_MODES)
    },
    batchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Batch'
    },
    teacherProfile: {
      specialization: String,
      teachingModes: [{ type: String, enum: Object.values(CLASS_MODES) }],
      monthlySalary: { type: Number, select: false } // NEVER returned to unauthorized roles
    },
    totpSecret: {
      type: String,
      select: false // Encrypted TOTP secret
    },
    totpEnabled: {
      type: Boolean,
      default: false
    },
    recoveryCodes: {
      type: [String],
      select: false // Hashed recovery codes
    }
  },
  {
    timestamps: true
  }
);

// Indexes from TECHNICAL_STANDARDS.md section 4
userSchema.index({ role: 1, accountStatus: 1 });
userSchema.index({ role: 1, isLocked: 1, nextFeeDueDate: 1 });
userSchema.index({ role: 1, createdAt: -1 });
userSchema.index({ confirmedLevel: 1 });

const User = mongoose.model('User', userSchema);

module.exports = User;
