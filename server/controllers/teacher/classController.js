// M3 Class Controller (API_CONTRACT.md sections 3-4, WORKFLOW.md sections 3-5)
// Classes are Batches (Naming Overrides): Batch + Attendance models only.

const Batch = require('../../models/Batch');
const Attendance = require('../../models/Attendance');
const Level = require('../../models/Level');
const User = require('../../models/User');
const AppError = require('../../utils/AppError');
const { isStudentLocked } = require('../../services/lockService');
const { findOverlapWarnings, findStudentOverlapWarnings } = require('../../utils/scheduleOverlap');
const {
  ROLES,
  BATCH_STATUS,
  CLASS_MODES,
  ATTENDANCE_STATUS,
  LEAVE_STATUS
} = require('../../config/constants');

const STAFF_ROLES = [ROLES.ADMIN, ROLES.FOUNDER];

function isStaff(user) {
  return STAFF_ROLES.includes(user.role);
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

function sameDay(a, b) {
  return (
    a.getUTCFullYear() === b.getUTCFullYear() &&
    a.getUTCMonth() === b.getUTCMonth() &&
    a.getUTCDate() === b.getUTCDate()
  );
}

function sameId(a, b) {
  return String(a) === String(b);
}

function isTeacherOfBatch(batch, teacherId, date = new Date()) {
  if (sameId(batch.teacherId, teacherId)) return true;
  const substitutions = batch.substitutions || [];
  return substitutions.some(
    (entry) => sameId(entry.substituteTeacherId, teacherId) && sameDay(new Date(entry.date), date)
  );
}

function canViewBatch(batch, user) {
  if (isStaff(user)) return true;
  if (user.role === ROLES.TEACHER) return isTeacherOfBatch(batch, user._id);
  if (user.role === ROLES.STUDENT) {
    return (batch.students || []).some((studentId) => sameId(studentId, user._id));
  }
  return false;
}

function publicBatch(batch) {
  const data = batch.toObject ? batch.toObject() : { ...batch };
  delete data.zoomMeetingId;
  delete data.zoomJoinUrl;
  return data;
}

// O2O-1: expose only the single one_to_one student's name (never id/email/phone);
// `students` stays an id array exactly as it was before.
function classListItem(batch) {
  const data = publicBatch(batch);
  const enrolled = Array.isArray(batch.students) ? batch.students : [];
  const first = enrolled[0];
  data.studentName =
    data.classMode === CLASS_MODES.ONE_TO_ONE && first && first.name ? first.name : null;
  data.students = enrolled.map((entry) => String(entry && entry._id ? entry._id : entry));
  return data;
}

// O2O-1: one_to_one batch with a single student and no explicit name gets an
// automatic name from that student's name (nameIsAuto = true). Anything else
// without a name stays invalid and hits the usual 400 in createClass.
async function deriveBatchName({ name, classMode, students }) {
  const provided = typeof name === 'string' ? name.trim() : '';
  if (provided) {
    return { name: provided, nameIsAuto: false };
  }
  const ids = Array.isArray(students) ? students : [];
  if (classMode !== CLASS_MODES.ONE_TO_ONE || ids.length !== 1) {
    return { name: '', nameIsAuto: false };
  }
  const student = await User.findById(ids[0]).select('name').lean();
  const autoName = student && student.name ? String(student.name).trim() : '';
  return autoName ? { name: autoName, nameIsAuto: true } : { name: '', nameIsAuto: false };
}

async function findBatchOrThrow(id) {
  const batch = await Batch.findById(id);
  if (!batch) {
    throw new AppError('NOT_FOUND', 'Class not found', 404);
  }
  return batch;
}

function assertBatchAccess(batch, user) {
  if (!canViewBatch(batch, user)) {
    throw new AppError('FORBIDDEN', 'You do not have access to this class', 403);
  }
}

function assertStaffOwner(batch, user) {
  if (isStaff(user)) return;
  if (user.role === ROLES.TEACHER && isTeacherOfBatch(batch, user._id)) return;
  throw new AppError('FORBIDDEN', 'Only the class teacher can perform this action', 403);
}

// POST /api/classes
exports.createClass = async (req, res) => {
  const { name, levelId, teacherId, students, schedule, classMode } = req.body;
  const ownerId = req.user.role === ROLES.TEACHER ? req.user._id : teacherId;

  const derived = await deriveBatchName({ name, classMode, students });

  if (!derived.name || !levelId || !ownerId) {
    throw new AppError('VALIDATION', 'Name, levelId and teacherId are required', 400, [
      { field: 'name', message: 'Required' },
      { field: 'levelId', message: 'Required' },
      { field: 'teacherId', message: 'Required' }
    ]);
  }

  // BATCH-MIN2 – group batch needs at least 2 students (deduped). Batch ka
  // effective mode classMode ke default (group) se nikalta hai.
  const batchMode = classMode || CLASS_MODES.GROUP;
  if (batchMode !== CLASS_MODES.ONE_TO_ONE) {
    const studentIds = [...new Set((Array.isArray(students) ? students : []).map(String))];
    if (studentIds.length < 2) {
      throw new AppError('VALIDATION', 'Group batch mein kam az kam 2 students chahiye', 400, [
        { field: 'students', message: 'Group batch mein kam az kam 2 students chahiye' }
      ]);
    }
  }

  const level = await Level.findById(levelId);
  if (!level) {
    throw new AppError('NOT_FOUND', 'Level not found', 404);
  }

  const teacher = await User.findById(ownerId);
  if (!teacher || teacher.role !== ROLES.TEACHER) {
    throw new AppError('NOT_FOUND', 'Teacher not found', 404);
  }

  const batch = await Batch.create({
    name: derived.name,
    nameIsAuto: derived.nameIsAuto,
    levelId,
    teacherId: ownerId,
    students: Array.isArray(students) ? students : [],
    schedule,
    classMode
  });

  const warnings = await findOverlapWarnings(ownerId, schedule, batch._id);
  warnings.push(...(await findStudentOverlapWarnings(batch.students, schedule, batch._id)));

  res.status(201).json({ data: classListItem(batch), warnings });
};

// GET /api/classes
exports.listClasses = async (req, res) => {
  let filter = {};

  if (req.user.role === ROLES.TEACHER) {
    filter = {
      $or: [
        { teacherId: req.user._id },
        { 'substitutions.substituteTeacherId': req.user._id }
      ]
    };
  } else if (req.user.role === ROLES.STUDENT) {
    filter = { students: req.user._id };
  }

  const batches = await Batch.find(filter)
    .select('-zoomMeetingId -zoomJoinUrl')
    .populate('levelId', 'name')
    .populate('teacherId', 'name')
    .populate('students', 'name')
    .sort({ createdAt: -1 });

  res.status(200).json({ data: batches.map(classListItem) });
};

// GET /api/classes/:id
exports.getClass = async (req, res) => {
  const batch = await findBatchOrThrow(req.params.id);
  assertBatchAccess(batch, req.user);

  const populated = await Batch.findById(batch._id)
    .select('-zoomMeetingId -zoomJoinUrl')
    .populate('levelId', 'name')
    .populate('teacherId', 'name');

  res.status(200).json({ data: publicBatch(populated) });
};

// POST /api/classes/:id/join
// Student: lock check + batch membership -> joinUrl.
// Teacher: batch teacher/substitute -> startUrl.
exports.joinClass = async (req, res) => {
  const batch = await findBatchOrThrow(req.params.id);

  if (req.user.role === ROLES.STUDENT) {
    const isMember = (batch.students || []).some((studentId) => sameId(studentId, req.user._id));
    if (!isMember) {
      throw new AppError('FORBIDDEN', 'You are not enrolled in this class', 403);
    }

    const lock = await isStudentLocked(req.user._id);
    if (lock.isLocked) {
      throw new AppError('LOCKED', 'Fees are due; joining is locked', 403, [
        { reason: lock.reason || 'FEE_OVERDUE' }
      ]);
    }

    const date = normalizeDate();
    await Attendance.findOneAndUpdate(
      { batchId: batch._id, userId: req.user._id, date },
      { $set: { status: ATTENDANCE_STATUS.PRESENT, joinClickAt: new Date() } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    return res.status(200).json({ data: { joinUrl: batch.zoomJoinUrl || null } });
  }

  if (!isStaff(req.user) && !isTeacherOfBatch(batch, req.user._id)) {
    throw new AppError('FORBIDDEN', 'Only this class teacher or today\'s substitute can start it', 403);
  }

  res.status(200).json({ data: { startUrl: batch.zoomJoinUrl || null } });
};

// GET /api/classes/:id/roster
exports.getRoster = async (req, res) => {
  const batch = await findBatchOrThrow(req.params.id);
  assertStaffOwner(batch, req.user);

  const populated = await Batch.findById(batch._id).populate('students', 'name');
  const students = (populated.students || []).map((student) => ({
    id: student._id,
    name: student.name
  }));

  res.status(200).json({ data: students });
};

// POST /api/classes/:id/attendance
exports.recordAttendance = async (req, res) => {
  const batch = await findBatchOrThrow(req.params.id);
  assertStaffOwner(batch, req.user);

  const date = normalizeDate(req.body.date);
  const records = Array.isArray(req.body.records)
    ? req.body.records
    : req.body.studentId
      ? [{ studentId: req.body.studentId, status: req.body.status }]
      : [];

  if (records.length === 0) {
    throw new AppError('VALIDATION', 'At least one attendance record is required', 400, [
      { field: 'records', message: 'Required' }
    ]);
  }

  const created = [];
  for (const record of records) {
    if (!record.studentId || !record.status) {
      throw new AppError('VALIDATION', 'studentId and status are required for each record', 400);
    }
    if (!Object.values(ATTENDANCE_STATUS).includes(record.status)) {
      throw new AppError('VALIDATION', 'Invalid attendance status', 400, [
        { field: 'status', message: 'Must be present, absent or leave' }
      ]);
    }
    const isMember = (batch.students || []).some((studentId) => sameId(studentId, record.studentId));
    if (!isMember) {
      throw new AppError('VALIDATION', 'Student is not enrolled in this class', 400, [
        { field: 'studentId', message: 'Not enrolled in this batch' }
      ]);
    }

    // The unique index (batchId + userId + date) turns duplicates into 409 CONFLICT.
    const attendance = await Attendance.create({
      batchId: batch._id,
      userId: record.studentId,
      date,
      status: record.status,
      leaveStatus:
        record.status === ATTENDANCE_STATUS.LEAVE ? LEAVE_STATUS.PENDING : undefined
    });
    created.push(attendance);
  }

  res.status(201).json({ data: created });
};

// POST /api/classes/:id/leave
// Student: request a leave (pending). Staff with `decision`: approve/reject once.
exports.recordLeave = async (req, res) => {
  const batch = await findBatchOrThrow(req.params.id);
  const isStudent = req.user.role === ROLES.STUDENT;

  if (!isStudent) {
    assertStaffOwner(batch, req.user);
  }

  const studentId = isStudent ? req.user._id : req.body.studentId;
  if (!studentId) {
    throw new AppError('VALIDATION', 'studentId is required', 400, [
      { field: 'studentId', message: 'Required' }
    ]);
  }

  const isMember = (batch.students || []).some((id) => sameId(id, studentId));
  if (!isMember) {
    throw new AppError('VALIDATION', 'Student is not enrolled in this class', 400, [
      { field: 'studentId', message: 'Not enrolled in this batch' }
    ]);
  }

  const date = normalizeDate(req.body.date || new Date());

  if (req.body.decision) {
    const decision = String(req.body.decision).toLowerCase();
    if (![LEAVE_STATUS.APPROVED, LEAVE_STATUS.REJECTED].includes(decision)) {
      throw new AppError('VALIDATION', 'Invalid leave decision', 400, [
        { field: 'decision', message: 'Must be approved or rejected' }
      ]);
    }

    const record = await Attendance.findOne({
      batchId: batch._id,
      userId: studentId,
      date,
      status: ATTENDANCE_STATUS.LEAVE
    });

    if (!record) {
      throw new AppError('NOT_FOUND', 'Leave request not found', 404);
    }
    if (record.leaveStatus !== LEAVE_STATUS.PENDING) {
      throw new AppError('CONFLICT', 'Leave request has already been decided', 409);
    }

    record.leaveStatus = decision;
    record.reviewedBy = req.user._id;
    record.reviewedAt = new Date();
    await record.save();

    return res.status(200).json({ data: record });
  }

  const leave = await Attendance.findOneAndUpdate(
    { batchId: batch._id, userId: studentId, date },
    {
      $set: {
        status: ATTENDANCE_STATUS.LEAVE,
        leaveStatus: LEAVE_STATUS.PENDING,
        leaveReason: req.body.reason
      }
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  res.status(201).json({ data: leave });
};

module.exports = {
  createClass: exports.createClass,
  listClasses: exports.listClasses,
  getClass: exports.getClass,
  joinClass: exports.joinClass,
  getRoster: exports.getRoster,
  recordAttendance: exports.recordAttendance,
  recordLeave: exports.recordLeave
};
