// Batch Model (Naming Overrides & TECHNICAL_STANDARDS.md)
const mongoose = require('mongoose');
const { BATCH_STATUS, CLASS_MODES, COURSE_NAME } = require('../config/constants');

const scheduleSchema = new mongoose.Schema(
  {
    daysOfWeek: [{ type: Number }], // 0 = Sunday, 1 = Monday, etc.
    startTime: { type: String, required: true }, // e.g. "18:00"
    endTime: { type: String, required: true },
    timezone: { type: String, default: 'Asia/Karachi' }
  },
  { _id: false }
);

const substitutionSchema = new mongoose.Schema(
  {
    date: { type: Date, required: true },
    substituteTeacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
  },
  { _id: false }
);

const batchSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    // O2O-1: true when `name` was derived from the one_to_one student's name
    nameIsAuto: {
      type: Boolean,
      default: false
    },
    course: {
      type: String,
      default: COURSE_NAME
    },
    levelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Level',
      required: true
    },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    students: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }
    ],
    status: {
      type: String,
      enum: Object.values(BATCH_STATUS),
      default: BATCH_STATUS.ACTIVE,
      required: true
    },
    classMode: {
      type: String,
      enum: Object.values(CLASS_MODES),
      default: CLASS_MODES.GROUP
    },
    zoomMeetingId: {
      type: String,
      select: false // Never returned to unauthorized roles
    },
    zoomJoinUrl: {
      type: String
    },
    schedule: scheduleSchema,
    cancelledDates: [Date],
    substitutions: [substitutionSchema]
  },
  {
    timestamps: true
  }
);

// Indexes from TECHNICAL_STANDARDS.md section 4
batchSchema.index({ teacherId: 1, status: 1 });
batchSchema.index({ students: 1 });
batchSchema.index({ levelId: 1, status: 1 });
batchSchema.index({ status: 1, 'schedule.daysOfWeek': 1 });

const Batch = mongoose.model('Batch', batchSchema);

module.exports = Batch;
