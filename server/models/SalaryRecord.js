// SalaryRecord Model (Naming Overrides & TECHNICAL_STANDARDS.md section 4)
import mongoose from 'mongoose';
import { SALARY_STATUS } from '../config/constants.js';

const salaryRecordSchema = new mongoose.Schema(
  {
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    month: {
      type: String,
      required: true // YYYY-MM
    },
    baseAmount: {
      type: Number,
      required: true
    },
    deduction: {
      type: Number,
      default: 0
    },
    deductionReason: {
      type: String
    },
    netAmount: {
      type: Number,
      required: true
    },
    status: {
      type: String,
      enum: Object.values(SALARY_STATUS),
      default: SALARY_STATUS.UNPAID,
      required: true
    },
    paidAt: {
      type: Date
    },
    paidBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  {
    timestamps: true
  }
);

// Indexes from TECHNICAL_STANDARDS.md section 4
salaryRecordSchema.index({ teacherId: 1, month: 1 }, { unique: true });
salaryRecordSchema.index({ month: 1, status: 1 });

const SalaryRecord = mongoose.model('SalaryRecord', salaryRecordSchema);

export default SalaryRecord;
