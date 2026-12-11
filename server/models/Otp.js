// Otp Model (AUTH_OTP_SPEC.md section 8)
const mongoose = require('mongoose');
const { OTP_PURPOSES } = require('../config/constants');

const otpSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },
    purpose: {
      type: String,
      enum: Object.values(OTP_PURPOSES),
      required: true
    },
    codeHash: {
      type: String,
      required: true
    },
    attempts: {
      type: Number,
      default: 0
    },
    expiresAt: {
      type: Date,
      required: true
    },
    consumedAt: {
      type: Date
    },
    ip: {
      type: String
    }
  },
  {
    timestamps: true
  }
);

// Indexes from AUTH_OTP_SPEC.md section 8
otpSchema.index({ email: 1, purpose: 1, createdAt: -1 });
// TTL index: automatically delete expired OTP records
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const Otp = mongoose.model('Otp', otpSchema);

module.exports = Otp;
