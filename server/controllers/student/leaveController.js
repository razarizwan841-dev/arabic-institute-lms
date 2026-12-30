// Student Leave Controller (API_CONTRACT.md section 3, M3/M4)
import { Batch, Attendance } from '../../models/index.js';
import AppError from '../../utils/AppError.js';
import { ATTENDANCE_STATUS, LEAVE_STATUS, BATCH_STATUS } from '../../config/constants.js';
import { getPagination, formatPaginatedResponse } from '../../utils/pagination.js';
import * as notificationService from '../../services/notificationService.js';

function normalizeDate(value) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) {
    throw new AppError('VALIDATION', 'Invalid date', 400, [
      { field: 'date', message: 'Must be a valid date' }
    ]);
  }
  date.setUTCHours(0, 0, 0, 0);
  return date;
}

async function getStudentBatch(studentId) {
  const batch = await Batch.findOne({ students: studentId, status: BATCH_STATUS.ACTIVE });
  if (batch) return batch;
  return Batch.findOne({ students: studentId });
}

// POST /api/student/leaves
async function createMyLeave(req, res) {
  const batch = await getStudentBatch(req.user._id);
  if (!batch) {
    throw new AppError('NOT_FOUND', 'Student is not enrolled in a batch', 404);
  }

  const date = normalizeDate(req.body.date);
  const existing = await Attendance.findOne({ batchId: batch._id, userId: req.user._id, date });
  if (existing) {
    throw new AppError('CONFLICT', 'A leave or attendance record already exists for this date', 409);
  }

  const leave = await Attendance.create({
    batchId: batch._id,
    userId: req.user._id,
    date,
    status: ATTENDANCE_STATUS.LEAVE,
    leaveStatus: LEAVE_STATUS.PENDING,
    leaveReason: req.body.reason
  });

  try {
    await notificationService.notifyAdmins({
      title: 'New leave request',
      message: `${req.user.name || 'A student'} requested leave for ${date.toISOString().slice(0,10)}.`,
      type: 'leave_status',
      link: '/admin/leaves'
    });
  } catch (err) {
    console.error('[LEAVE NOTIFY ERROR]', err);
  }

  res.status(201).json({ data: leave });
}

// GET /api/student/leaves
async function listMyLeaves(req, res) {
  const { page, limit, skip } = getPagination(req.query);
  const filter = { userId: req.user._id, status: ATTENDANCE_STATUS.LEAVE };

  const [leaves, total] = await Promise.all([
    Attendance.find(filter).sort({ date: -1 }).skip(skip).limit(limit).lean(),
    Attendance.countDocuments(filter)
  ]);

  res.status(200).json(formatPaginatedResponse(leaves, total, page, limit));
}

export {
  createMyLeave,
  listMyLeaves
};
