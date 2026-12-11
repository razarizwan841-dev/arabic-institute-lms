// Admin Leave Controller (API_CONTRACT.md section 6, M3)
const { Batch, Attendance, User } = require('../../models');
const AppError = require('../../utils/AppError');
const { ATTENDANCE_STATUS, LEAVE_STATUS } = require('../../config/constants');
const { getPagination, formatPaginatedResponse } = require('../../utils/pagination');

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

// GET /api/admin/leaves?role=&status=
async function listLeaves(req, res) {
  const { page, limit, skip } = getPagination(req.query);
  const filter = { status: ATTENDANCE_STATUS.LEAVE };

  if (req.query.status) {
    filter.leaveStatus = String(req.query.status).toLowerCase();
  }

  if (req.query.role) {
    const role = String(req.query.role).toLowerCase();
    const users = await User.find({ role }).select('_id').lean();
    const userIds = users.map((user) => user._id);
    if (userIds.length === 0) {
      return res.status(200).json(formatPaginatedResponse([], 0, page, limit));
    }
    filter.userId = { $in: userIds };
  }

  const [leaves, total] = await Promise.all([
    Attendance.find(filter).sort({ date: -1 }).skip(skip).limit(limit).lean(),
    Attendance.countDocuments(filter)
  ]);

  const userIds = Array.from(new Set(leaves.map((leave) => String(leave.userId))));
  const users = userIds.length
    ? await User.find({ _id: { $in: userIds } }).select('name').lean()
    : [];
  const nameById = new Map(users.map((user) => [String(user._id), user.name]));

  const data = leaves.map((leave) => ({
    id: String(leave._id),
    studentId: leave.userId,
    name: nameById.get(String(leave.userId)) || null,
    status: leave.status,
    leaveStatus: leave.leaveStatus
  }));

  res.status(200).json(formatPaginatedResponse(data, total, page, limit));
}

// PATCH /api/admin/leaves/:id
async function updateLeaveDecision(req, res) {
  const leave = await Attendance.findById(req.params.id);
  if (!leave || leave.status !== ATTENDANCE_STATUS.LEAVE) {
    throw new AppError('NOT_FOUND', 'Leave request not found', 404);
  }

  const decision = String(req.body.decision || '').toLowerCase();
  if (![LEAVE_STATUS.APPROVED, LEAVE_STATUS.REJECTED].includes(decision)) {
    throw new AppError('VALIDATION', 'Invalid leave decision', 400, [
      { field: 'decision', message: 'Must be approved or rejected' }
    ]);
  }

  if (leave.leaveStatus !== LEAVE_STATUS.PENDING) {
    if (!req.body.reason) {
      throw new AppError('CONFLICT', 'Leave request has already been decided', 409);
    }
  }

  leave.leaveStatus = decision;
  leave.reviewedBy = req.user._id;
  leave.reviewedAt = new Date();
  await leave.save();

  const user = await User.findById(leave.userId).select('name').lean();

  res.status(200).json({
    data: {
      studentId: leave.userId,
      name: user?.name || null,
      status: leave.status,
      leaveStatus: leave.leaveStatus
    }
  });
}

module.exports = {
  listLeaves,
  updateLeaveDecision
};
