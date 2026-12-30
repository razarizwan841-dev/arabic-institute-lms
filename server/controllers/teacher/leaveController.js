// Teacher Leave Controller (API_CONTRACT.md section 4, M3)
import { Batch, Attendance, User } from '../../models/index.js';
import AppError from '../../utils/AppError.js';
import { ATTENDANCE_STATUS, LEAVE_STATUS } from '../../config/constants.js';
import { getPagination, formatPaginatedResponse } from '../../utils/pagination.js';
import * as notificationService from '../../services/notificationService.js';

function sameId(a, b) {
  return String(a) === String(b);
}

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

function isTeacherOfBatch(batch, teacherId, date) {
  if (sameId(batch.teacherId, teacherId)) return true;

  const substitutions = batch.substitutions || [];
  if (!date) {
    return substitutions.some((entry) => sameId(entry.substituteTeacherId, teacherId));
  }

  const target = new Date(date);
  target.setUTCHours(0, 0, 0, 0);
  const next = new Date(target);
  next.setUTCDate(next.getUTCDate() + 1);

  return substitutions.some((entry) => {
    const entryDate = new Date(entry.date);
    return (
      sameId(entry.substituteTeacherId, teacherId) &&
      entryDate >= target &&
      entryDate < next
    );
  });
}

async function getTeacherBatches(teacherId) {
  return Batch.find({
    $or: [
      { teacherId },
      { 'substitutions.substituteTeacherId': teacherId }
    ]
  })
    .select('_id')
    .lean();
}

// GET /api/teacher/leaves?status=
async function listLeaves(req, res) {
  const { page, limit, skip } = getPagination(req.query);
  const batches = await getTeacherBatches(req.user._id);
  const batchIds = batches.map((batch) => batch._id);

  if (batchIds.length === 0) {
    return res.status(200).json(formatPaginatedResponse([], 0, page, limit));
  }

  const filter = { batchId: { $in: batchIds }, status: ATTENDANCE_STATUS.LEAVE };
  if (req.query.status) {
    filter.leaveStatus = String(req.query.status).toLowerCase();
  }

  const [leaves, total] = await Promise.all([
    Attendance.find(filter).sort({ date: -1 }).skip(skip).limit(limit).lean(),
    Attendance.countDocuments(filter)
  ]);

  res.status(200).json(formatPaginatedResponse(leaves, total, page, limit));
}

// PATCH /api/teacher/leaves/:id
async function updateLeaveDecision(req, res) {
  const leave = await Attendance.findById(req.params.id);
  if (!leave || leave.status !== ATTENDANCE_STATUS.LEAVE) {
    throw new AppError('NOT_FOUND', 'Leave request not found', 404);
  }

  const batch = await Batch.findById(leave.batchId);
  if (!batch) {
    throw new AppError('NOT_FOUND', 'Batch not found', 404);
  }
  if (!isTeacherOfBatch(batch, req.user._id, leave.date)) {
    throw new AppError('FORBIDDEN', 'You do not have access to this leave request', 403);
  }

  const decision = String(req.body.decision || '').toLowerCase();
  if (![LEAVE_STATUS.APPROVED, LEAVE_STATUS.REJECTED].includes(decision)) {
    throw new AppError('VALIDATION', 'Invalid leave decision', 400, [
      { field: 'decision', message: 'Must be approved or rejected' }
    ]);
  }

  if (leave.leaveStatus !== LEAVE_STATUS.PENDING) {
    throw new AppError('CONFLICT', 'Leave request has already been decided', 409);
  }

  leave.leaveStatus = decision;
  leave.reviewedBy = req.user._id;
  leave.reviewedAt = new Date();
  await leave.save();

  res.status(200).json({ data: leave });
}

// POST /api/teacher/my-leave
async function createMyLeave(req, res) {
  const date = normalizeDate(req.body.date);

  const existing = await Attendance.findOne({ userId: req.user._id, date });
  if (existing) {
    throw new AppError('CONFLICT', 'A leave or attendance record already exists for this date', 409);
  }

  const leave = await Attendance.create({
    userId: req.user._id,
    batchId: null,
    date,
    status: ATTENDANCE_STATUS.LEAVE,
    leaveStatus: LEAVE_STATUS.PENDING,
    leaveReason: req.body.reason
  });

    try {
    await notificationService.notifyAdmins({
      title: 'New leave request',
      message: `${req.user.name || 'A teacher'} requested leave for ${date.toISOString().slice(0,10)}.`,
      type: 'leave_status',
      link: '/admin/leaves'
    });
  } catch (err) {
    console.error('[TEACHER LEAVE NOTIFY ERROR]', err);
  }

  res.status(201).json({ data: leave });
}

// GET /api/teacher/my-leaves
async function listMyLeaves(req, res) {
  const leaves = await Attendance.find({
    userId: req.user._id,
    batchId: null,
    status: ATTENDANCE_STATUS.LEAVE
  })
    .sort({ date: -1 })
    .select('date leaveReason leaveStatus status createdAt')
    .lean();

  res.status(200).json({
    data: leaves.map((leave) => ({
      id: leave._id,
      date: leave.date,
      reason: leave.leaveReason || '',
      leaveStatus: leave.leaveStatus,
      status: leave.status,
      createdAt: leave.createdAt
    }))
  });
}

export {
  listLeaves,
  updateLeaveDecision,
  createMyLeave,
  listMyLeaves
};
