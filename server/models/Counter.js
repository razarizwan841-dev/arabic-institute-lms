// Counter Model for atomic sequencing and quotas (TECHNICAL_STANDARDS.md section 4 & AUTH_OTP_SPEC.md)
const mongoose = require('mongoose');

const counterSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: true
    },
    sequenceValue: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: true
  }
);

const Counter = mongoose.model('Counter', counterSchema);

module.exports = Counter;
