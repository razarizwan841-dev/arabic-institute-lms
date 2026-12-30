// Admin Student Controller (API_CONTRACT.md section 6 & WORKFLOW.md section 5)
import { User, Level } from '../../models/index.js';
import { escapeRegex } from '../../utils/escapeRegex.js';
import { ROLES, ACCOUNT_STATUS } from '../../config/constants.js';
import { getPagination, formatPaginatedResponse } from '../../utils/pagination.js';
import AppError from '../../utils/AppError.js';

async function getStudents(req, res) {
  const { page, limit, skip } = getPagination(req.query);
  const filter = { role: ROLES.STUDENT };

  if (req.query.search) {
    const regex = new RegExp(escapeRegex(req.query.search.trim()), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }

  if (req.query.confirmedLevel) {
    filter.confirmedLevel = Number(req.query.confirmedLevel);
  }

  if (req.query.isLocked !== undefined) {
    filter.isLocked = req.query.isLocked === 'true' || req.query.isLocked === true;
  }

  if (req.query.accountStatus) {
    filter.accountStatus = req.query.accountStatus;
  }

  const [items, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('batchId', 'name')
      .lean(),
    User.countDocuments(filter)
  ]);

  res.status(200).json(formatPaginatedResponse(items, total, page, limit));
}

// GET /api/admin/students/options – active students for notify (id + name only, privacy)
async function listStudentOptions(req, res) {
  const students = await User.find({ role: ROLES.STUDENT, accountStatus: ACCOUNT_STATUS.ACTIVE })
    .select('name')
    .sort({ name: 1 })
    .lean();

  const data = students.map((student) => ({
    id: String(student._id),
    name: student.name
  }));

  res.status(200).json({ data });
}

async function getStudentById(req, res) {
  const student = await User.findOne({ _id: req.params.id, role: ROLES.STUDENT })
    .populate('batchId', 'name schedule')
    .lean();

  if (!student) {
    throw new AppError('NOT_FOUND', 'Student not found', 404);
  }

  res.status(200).json({
    data: student
  });
}

async function updateStudent(req, res) {
  const student = await User.findOne({ _id: req.params.id, role: ROLES.STUDENT });
  if (!student) {
    throw new AppError('NOT_FOUND', 'Student not found', 404);
  }

  const { confirmedLevel, classMode, monthlyFee, batchId, emailVerified } = req.body;

  if (confirmedLevel !== undefined) {
    student.confirmedLevel = Number(confirmedLevel);

    // If monthlyFee is not provided and student has no monthlyFee set, default to Level.fee
    if (monthlyFee === undefined && !student.monthlyFee) {
      const level = await Level.findOne({ number: Number(confirmedLevel) }).lean();
      if (level && level.fee) {
        student.monthlyFee = level.fee;
      }
    }
  }

  if (monthlyFee !== undefined) {
    student.monthlyFee = Number(monthlyFee);
  }

  if (classMode !== undefined) {
    student.classMode = classMode;
  }

  if (batchId !== undefined) {
    student.batchId = batchId ? batchId : null;
  }

  if (emailVerified !== undefined) {
    student.emailVerified = Boolean(emailVerified);
  }

  await student.save();

  res.status(200).json({
    data: student
  });
}

async function toggleLock(req, res) {
  const { isLocked } = req.body;
  if (isLocked === undefined) {
    throw new AppError('VALIDATION', 'isLocked boolean is required', 400, [
      { field: 'isLocked', message: 'isLocked field is required' }
    ]);
  }

  const student = await User.findOne({ _id: req.params.id, role: ROLES.STUDENT });
  if (!student) {
    throw new AppError('NOT_FOUND', 'Student not found', 404);
  }

  const nextLocked = Boolean(isLocked);
  const changed = student.isLocked !== nextLocked;
  student.isLocked = nextLocked;
  await student.save();

  if (changed) {
    // Revoke sessions on lock/unlock so access reflects immediately.
    const sessionService = (await import('../../services/sessionService.js'));
    await sessionService.revokeAllUserSessions(student._id, nextLocked ? 'account_locked' : 'account_unlocked');
  }

  res.status(200).json({
    data: {
      id: student._id,
      name: student.name,
      isLocked: student.isLocked
    }
  });
}

export {
  getStudents,
  listStudentOptions,
  getStudentById,
  updateStudent,
  toggleLock
};
