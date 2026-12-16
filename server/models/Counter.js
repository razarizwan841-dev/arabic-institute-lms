// Counter Model for atomic sequencing and quotas (TECHNICAL_STANDARDS.md section 4 & AUTH_OTP_SPEC.md)
import mongoose from 'mongoose';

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

export default Counter;
