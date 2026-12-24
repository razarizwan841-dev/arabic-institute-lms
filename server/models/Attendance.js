// Attendance Model (TECHNICAL_STANDARDS.md section 4)
import mongoose from 'mongoose';
import { ATTENDANCE_STATUS, LEAVE_STATUS } from '../config/constants.js';

const attendanceSchema = new mongoose.Schema(
  {
    batchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Batch',
      required: false
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    date: {
      type: Date,
      required: true
    },
    status: {
      type: String,
      enum: Object.values(ATTENDANCE_STATUS),
      default: ATTENDANCE_STATUS.ABSENT,
      required: true
    },
    leaveStatus: {
      type: String,
      enum: Object.values(LEAVE_STATUS)
    },
    leaveReason: {
      type: String,
      trim: true
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    reviewedAt: {
      type: Date
    },
    joinClickAt: {
      type: Date // Hint only
    },
    checkedInAt: {
      type: Date
    }
  },
  {
    timestamps: true
  }
);

// Indexes from TECHNICAL_STANDARDS.md section 4
attendanceSchema.index({ batchId: 1, userId: 1, date: 1 }, { unique: true, partialFilterExpression: { batchId: { $type: 'objectId' } } });
attendanceSchema.index({ userId: 1, date: 1 }, { unique: true, partialFilterExpression: { batchId: null } });
attendanceSchema.index({ userId: 1, date: -1 });
attendanceSchema.index({ leaveStatus: 1, createdAt: 1 });

const Attendance = mongoose.model('Attendance', attendanceSchema);

export default Attendance;
