// Admin Teacher Controller (M5a) – API_CONTRACT.md section 6 & WORKFLOW.md section 5
import jwt from 'jsonwebtoken';
import { escapeRegex } from '../../utils/escapeRegex.js';
import { User, Batch } from '../../models/index.js';
import { ROLES, ACCOUNT_STATUS, BATCH_STATUS, CLASS_MODES } from '../../config/constants.js';
import { getPagination, formatPaginatedResponse } from '../../utils/pagination.js';
import * as sessionService from '../../services/sessionService.js';
import AppError from '../../utils/AppError.js';

function assertReauth(req) {
  const reauthToken = req.headers['x-reauth'];
  if (!reauthToken) {
    throw new AppError('REAUTH_REQUIRED', 'Re-authentication is required for this sensitive action', 403);
  }
  try {
    const decoded = jwt.verify(reauthToken, process.env.JWT_SECRET);
    if (!decoded || decoded.purpose !== 'reauth') {
      throw new AppError('REAUTH_REQUIRED', 'Invalid re-authentication token', 403);
    }
    if (decoded.userId !== req.user._id.toString()) {
      throw new AppError('REAUTH_REQUIRED', 'Re-authentication token does not match current user', 403);
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError('REAUTH_REQUIRED', 'Re-authentication token has expired or is invalid', 403);
  }
}

// GET /api/admin/teachers – list teachers (monthlySalary never leaves the server)
async function getTeachers(req, res) {
  const { page, limit, skip } = getPagination(req.query);
  const filter = { role: ROLES.TEACHER };

  if (req.query.search) {
    const regex = new RegExp(escapeRegex(req.query.search.trim()), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }

  const [items, total] = await Promise.all([
    User.find(filter)
      .select('-teacherProfile')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter)
  ]);

  res.status(200).json(formatPaginatedResponse(items, total, page, limit));
}

// GET /api/admin/teachers/:id – teacher details without salary
async function getTeacherById(req, res) {
  const teacher = await User.findOne({ _id: req.params.id, role: ROLES.TEACHER }).select('-teacherProfile').lean();
  if (!teacher) {
    throw new AppError('NOT_FOUND', 'Teacher not found', 404);
  }

  res.status(200).json({
    data: teacher
  });
}

// GET /api/admin/teachers/options – teacher options for notify dropdown (id + name only)
async function listTeacherOptions(req, res) {
  const teachers = await User.find({ role: ROLES.TEACHER, accountStatus: ACCOUNT_STATUS.ACTIVE })
    .select('_id name')
    .sort({ name: 1 })
    .lean();

  const data = teachers.map((teacher) => ({ id: String(teacher._id), name: teacher.name }));
  res.status(200).json({ data });
}

// POST /api/admin/teachers – create teacher. monthlySalary in body -> FORBIDDEN (founder only).
async function createTeacher(req, res) {
  const { name, email, phone, specialization, teachingModes, monthlySalary } = req.body;

  if (monthlySalary !== undefined) {
    throw new AppError('FORBIDDEN', 'Admins cannot set a teacher monthly salary', 403);
  }

  const existingTeacher = await User.findOne({ email });
  if (existingTeacher) {
    throw new AppError('ACCOUNT_EXISTS', 'Teacher email is already in use', 409);
  }

  const teacher = await User.create({
    email,
    role: ROLES.TEACHER,
    name,
    phone,
    specialization,
    teachingModes: teachingModes || [],
    accountStatus: ACCOUNT_STATUS.ACTIVE,
    emailVerified: true
  });

  res.status(201).json({
    data: teacher
  });
}

// PATCH /api/admin/teachers/:id ? edit teacher info (email change requires reauth)
async function updateTeacher(req, res) {
  const teacher = await User.findOne({ _id: req.params.id, role: ROLES.TEACHER });
  if (!teacher) {
    throw new AppError('NOT_FOUND', 'Teacher not found', 404);
  }

  const { name, email, phone, specialization, teachingModes } = req.body;

  const nextEmail = typeof email === 'string' ? email.trim().toLowerCase() : undefined;
  const emailChanging = nextEmail !== undefined && nextEmail !== teacher.email;

  if (emailChanging) {
    assertReauth(req);
    const existing = await User.findOne({ email: nextEmail, _id: { $ne: teacher._id } }).select('_id').lean();
    if (existing) {
      throw new AppError('CONFLICT', 'Teacher email is already in use', 409);
    }
  }

  if (name !== undefined) {
    teacher.name = name;
  }
  if (emailChanging) {
    teacher.email = nextEmail;
  }
  if (phone !== undefined) {
    teacher.phone = phone;
  }
  if (specialization !== undefined) {
    teacher.teacherProfile = teacher.teacherProfile || {};
    teacher.teacherProfile.specialization = specialization;
  }
  if (teachingModes !== undefined) {
    teacher.teacherProfile = teacher.teacherProfile || {};
    teacher.teacherProfile.teachingModes = teachingModes;
  }

  await teacher.save();

  if (emailChanging) {
    await sessionService.revokeAllUserSessions(teacher._id, 'email_changed');
  }

  res.status(200).json({
    data: {
      id: teacher._id,
      name: teacher.name,
      email: teacher.email,
      phone: teacher.phone,
      specialization: teacher.teacherProfile?.specialization ?? '',
      teachingModes: teacher.teacherProfile?.teachingModes ?? [],
      accountStatus: teacher.accountStatus
    }
  });
}

// GET /api/admin/teachers/summary – ATS-S1 teacher-wise active-batch summary.
// Privacy: teachers expose only id + name + accountStatus; batch items only
// id/name/classMode/studentCount – student ids/names, email and phone never leak.
// STEP TEACHER-STATUS – accountStatus filter hata diya: suspended teacher bhi
// list ho (batch counts waise hi active batches par), taake admin toggle dekh sake.
// listTeacherOptions ACTIVE-only rehta hai (nayi assignment ke liye).
async function getTeacherSummary(req, res) {
  const [batches, teachers] = await Promise.all([
    Batch.find({ status: BATCH_STATUS.ACTIVE })
      .select('teacherId name classMode students')
      .sort({ name: 1 })
      .lean(),
    User.find({ role: ROLES.TEACHER })
      .select('_id name accountStatus')
      .sort({ name: 1 })
      .lean()
  ]);

  const byTeacher = {};
  batches.forEach((batch) => {
    const key = String(batch.teacherId);
    if (!byTeacher[key]) byTeacher[key] = [];
    byTeacher[key].push({
      id: String(batch._id),
      name: batch.name,
      classMode: batch.classMode,
      studentCount: Array.isArray(batch.students) ? batch.students.length : 0
    });
  });

  const data = teachers.map((teacher) => {
    const teacherBatches = byTeacher[String(teacher._id)] || [];
    return {
      id: String(teacher._id),
      name: teacher.name,
      accountStatus: teacher.accountStatus,
      batchCount: teacherBatches.length,
      groupCount: teacherBatches.filter((batch) => batch.classMode === CLASS_MODES.GROUP).length,
      oneToOneCount: teacherBatches.filter((batch) => batch.classMode === CLASS_MODES.ONE_TO_ONE).length,
      batches: teacherBatches
    };
  });

  res.status(200).json({ data });
}

// PATCH /api/admin/teachers/:id/status – STEP TEACHER-STATUS
// Teacher-only role guard, reauth route-level par. Suspend par sessions revoke
// (founder staff pattern) taake requireAuth turant block kare; activate par
// sessions wapas nahi (dobara login).
async function setTeacherStatus(req, res) {
  const teacher = await User.findOne({ _id: req.params.id, role: ROLES.TEACHER });
  if (!teacher) {
    throw new AppError('NOT_FOUND', 'Teacher not found', 404);
  }

  const nextStatus = req.body.accountStatus;
  if (teacher.accountStatus === nextStatus) {
    return res.status(200).json({
      data: { id: teacher._id, accountStatus: teacher.accountStatus }
    });
  }

  teacher.accountStatus = nextStatus;
  await teacher.save();

  // Revoke sessions on any status change (suspend/activate) so access reflects immediately.
  await sessionService.revokeAllUserSessions(teacher._id, nextStatus === ACCOUNT_STATUS.ACTIVE ? 'account_status_changed' : 'account_suspended');

  res.status(200).json({
    data: { id: teacher._id, accountStatus: teacher.accountStatus }
  });
}

export {
  getTeacherSummary,
  getTeachers,
  getTeacherById,
  listTeacherOptions,
  createTeacher,
  updateTeacher,
  setTeacherStatus
};
