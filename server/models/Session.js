// Session Model (TECHNICAL_STANDARDS.md section 4 & API_CONTRACT.md)
const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema(
  {
    sessionId: {
      type: String,
      required: true,
      unique: true
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    userAgent: {
      type: String
    },
    ip: {
      type: String
    },
    lastUsedAt: {
      type: Date,
      default: Date.now
    },
    revokedAt: {
      type: Date
    },
    revocationReason: {
      type: String // 'logout', 'session_replaced', 'account_suspended', 'remote_logout'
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

// Indexes from TECHNICAL_STANDARDS.md section 4
sessionSchema.index({ userId: 1, revokedAt: 1 });
// TTL index: automatically delete sessions 90 days after revocation
sessionSchema.index({ revokedAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

const Session = mongoose.model('Session', sessionSchema);

module.exports = Session;
