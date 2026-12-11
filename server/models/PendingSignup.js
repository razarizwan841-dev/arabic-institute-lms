// PendingSignup Model (AUTH_OTP_SPEC.md section 8)
const mongoose = require('mongoose');

const pendingSignupSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true
    },
    verifiedAt: {
      type: Date,
      default: Date.now
    },
    expiresAt: {
      type: Date,
      required: true
    }
  },
  {
    timestamps: true
  }
);

// TTL index: automatically delete after expiration (30 minutes)
pendingSignupSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const PendingSignup = mongoose.model('PendingSignup', pendingSignupSchema);

module.exports = PendingSignup;
