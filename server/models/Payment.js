// Payment Model (TECHNICAL_STANDARDS.md section 4)
import mongoose from 'mongoose';
import { PAYMENT_STATUS } from '../config/constants.js';

const paymentSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    type: {
      type: String,
      default: 'monthly_fee',
      required: true
    },
    forMonth: {
      type: String,
      required: true // YYYY-MM
    },
    amount: {
      type: Number,
      required: true
    },
    voucherNo: {
      type: String,
      sparse: true,
      unique: true // FV-YYYY-MM-NNNN
    },
    receiptKey: {
      type: String // Private R2 storage key
    },
    method: {
      type: String // bank_transfer, jazzcash, easypaisa
    },
    transactionId: {
      type: String
    },
    paidAt: {
      type: Date
    },
    status: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.PENDING,
      required: true
    },
    rejectionReason: {
      type: String
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    reviewedAt: {
      type: Date
    }
  },
  {
    timestamps: true
  }
);

// Indexes from TECHNICAL_STANDARDS.md section 4
paymentSchema.index({ studentId: 1, createdAt: -1 });
paymentSchema.index({ status: 1, createdAt: 1 });
paymentSchema.index(
  { studentId: 1, type: 1, forMonth: 1 },
  { name: 'payment_pending_unique_idx', unique: true, partialFilterExpression: { status: 'pending' } }
);
paymentSchema.index(
  { studentId: 1, type: 1, forMonth: 1 },
  { name: 'payment_approved_unique_idx', unique: true, partialFilterExpression: { status: 'approved' } }
);

const Payment = mongoose.model('Payment', paymentSchema);

export default Payment;
