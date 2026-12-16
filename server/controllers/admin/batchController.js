// Admin Batch Controller – N4-UX2 (notify options: active batches)
// SCH2: batch schedule update + cancelledDates + substitutions writes
const { Batch, User } = require('../../models');
const { BATCH_STATUS, ROLES, CLASS_MODES, ACCOUNT_STATUS } = require('../../config/constants');
const AppError = require('../../utils/AppError');
const { findOverlapWarnings, findStudentOverlapWarnings } = require('../../utils/scheduleOverlap');

function sameId(a, b) {
  return String(a) === String(b);
}

// Compare two dates by UTC calendar day (cancelledDates store UTC midnight).
function sameUtcDay(a, b) {
  const da = new Date(a);
  const db = new Date(b);
  return (
    da.getUTCFullYear() === db.getUTCFullYear() &&
    da.getUTCMonth() === db.getUTCMonth() &&
    da.getUTCDate() === db.getUTCDate()
  );
}

// 'YYYY-MM-DD' -> Date at UTC midnight (matches admin dashboard cancelled-date checks).
function parseDateOnly(value) {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    throw new AppError('VALIDATION', 'Invalid date', 400, [
      { field: 'date', message: 'Must be a valid calendar date (YYYY-MM-DD)' }
    ]);
  }
  return date;
}

async function findBatchOrThrow(id) {
  const batch = await Batch.findById(id);
  if (!batch) {
    throw new AppError('NOT_FOUND', 'Batch not found', 404);
  }
  return batch;
}

// GET /api/admin/batches – active batches for notify + schedule management (admin options)
async function listActiveBatches(req, res) {
  const batches = await Batch.find({ status: BATCH_STATUS.ACTIVE })
    .select('name nameIsAuto teacherId levelId classMode status schedule cancelledDates substitutions students')
    .populate('levelId', 'number title.en')
    .populate('students', 'name')
    .sort({ name: 1 })
    .lean();

  const data = batches.map((batch) => ({
    id: String(batch._id),
    name: batch.name,
    levelId: batch.levelId?._id || null,
    levelName: batch.levelId?.number ? `Level ${batch.levelId.number} - ${batch.levelId.title?.en || ''}` : null,
    classMode: batch.classMode,
    teacherId: String(batch.teacherId),
    // ids only (populated docs carry name too) – BT-S1 edit form prefill
    students: (batch.students || []).map((entry) => String(entry && entry._id ? entry._id : entry)),
    // O2O-1: live name of the single one_to_one student (name only – no id/email/phone)
    studentName:
      batch.classMode === CLASS_MODES.ONE_TO_ONE && batch.students && batch.students[0] && batch.students[0].name
        ? batch.students[0].name
        : null,
    status: batch.status,
    // SCH3: schedule fields for the admin schedule page (BT-S1 adds teacherId + student ids;
    // names/emails and zoom fields are still never included)
    schedule: batch.schedule
      ? {
          daysOfWeek: batch.schedule.daysOfWeek || [],
          startTime: batch.schedule.startTime,
          endTime: batch.schedule.endTime,
          timezone: batch.schedule.timezone
        }
      : null,
    cancelledDates: (batch.cancelledDates || []).map((entry) => new Date(entry).toISOString()),
    substitutions: (batch.substitutions || []).map((entry) => ({
      date: new Date(entry.date).toISOString(),
      substituteTeacherId: String(entry.substituteTeacherId)
    }))
  }));

  res.status(200).json({ data });
}

// PATCH /api/admin/batches/:id/schedule – set schedule (+ optional classMode)
async function updateBatchSchedule(req, res) {
  const batch = await findBatchOrThrow(req.params.id);
  const { daysOfWeek, startTime, endTime, timezone, classMode } = req.body;

  batch.schedule = {
    daysOfWeek,
    startTime,
    endTime,
    timezone: timezone || 'Asia/Karachi'
  };
  if (classMode !== undefined) {
    batch.classMode = classMode;
  }
  await batch.save();

  // OVL-S1: warn on students double-booked by another ACTIVE batch (never blocks).
  const warnings = await findStudentOverlapWarnings(batch.students, batch.schedule, batch._id);

  res.status(200).json({
    data: {
      id: String(batch._id),
      schedule: {
        daysOfWeek: batch.schedule.daysOfWeek,
        startTime: batch.schedule.startTime,
        endTime: batch.schedule.endTime,
        timezone: batch.schedule.timezone
      },
      classMode: batch.classMode
    },
    warnings
  });
}

// POST /api/admin/batches/:id/cancelled-dates – cancel one date (idempotent by UTC day)
async function addCancelledDate(req, res) {
  const batch = await findBatchOrThrow(req.params.id);
  const date = parseDateOnly(req.body.date);

  const alreadyCancelled = (batch.cancelledDates || []).some((entry) => sameUtcDay(entry, date));
  if (!alreadyCancelled) {
    batch.cancelledDates.push(date);
    await batch.save();
  }

  res.status(200).json({
    data: {
      id: String(batch._id),
      cancelledDates: batch.cancelledDates.map((entry) => new Date(entry).toISOString()),
      added: !alreadyCancelled
    }
  });
}

// POST /api/admin/batches/:id/substitutions – assign substitute teacher for one date
async function addSubstitution(req, res) {
  const batch = await findBatchOrThrow(req.params.id);
  const { date: dateValue, substituteTeacherId } = req.body;

  const teacher = await User.findById(substituteTeacherId);
  if (!teacher) {
    throw new AppError('NOT_FOUND', 'Teacher not found', 404);
  }
  if (teacher.role !== ROLES.TEACHER) {
    throw new AppError('VALIDATION', 'substituteTeacherId must be a teacher', 400, [
      { field: 'substituteTeacherId', message: 'User is not a teacher' }
    ]);
  }

  const date = parseDateOnly(dateValue);
  const alreadyAssigned = (batch.substitutions || []).some(
    (entry) => sameId(entry.substituteTeacherId, teacher._id) && sameUtcDay(entry.date, date)
  );
  if (!alreadyAssigned) {
    batch.substitutions.push({ date, substituteTeacherId: teacher._id });
    await batch.save();
  }

  res.status(200).json({
    data: {
      id: String(batch._id),
      substitutions: batch.substitutions.map((entry) => ({
        date: new Date(entry.date).toISOString(),
        substituteTeacherId: String(entry.substituteTeacherId)
      })),
      added: !alreadyAssigned
    }
  });
}

// PATCH /api/admin/batches/:id/name – admin rename (a custom name disables auto naming)
async function updateBatchName(req, res) {
  const batch = await findBatchOrThrow(req.params.id);

  batch.name = String(req.body.name).trim();
  batch.nameIsAuto = false;
  await batch.save();

  res.status(200).json({
    data: {
      id: String(batch._id),
      name: batch.name,
      nameIsAuto: batch.nameIsAuto
    }
  });
}

// PATCH /api/admin/batches/:id/assignment – BT-S1 (teacher + students)
async function updateBatchAssignment(req, res) {
  const batch = await findBatchOrThrow(req.params.id);
  const { teacherId, students } = req.body;
  const warnings = [];

  let teacherChanged = false;
  if (teacherId !== undefined) {
    const teacher = await User.findOne({
      _id: teacherId,
      role: ROLES.TEACHER,
      accountStatus: ACCOUNT_STATUS.ACTIVE
    });
    if (!teacher) {
      throw new AppError('NOT_FOUND', 'Active teacher not found', 404);
    }
    teacherChanged = String(batch.teacherId) !== String(teacher._id);
    batch.teacherId = teacher._id;
  }

  let newStudentDocs = null;
  if (students !== undefined) {
    const ids = [...new Set(students.map(String))];
    const docs = await User.find({
      _id: { $in: ids },
      role: ROLES.STUDENT,
      accountStatus: ACCOUNT_STATUS.ACTIVE
    });
    if (docs.length !== ids.length) {
      throw new AppError('NOT_FOUND', 'Active student not found', 404);
    }
    if (batch.classMode === CLASS_MODES.ONE_TO_ONE && ids.length !== 1) {
      throw new AppError('VALIDATION', '1-to-1 batch needs exactly one student', 400, [
        { field: 'students', message: '1-to-1 batch needs exactly one student' }
      ]);
    }
    // BATCH-MIN2 – group batch needs at least 2 (deduped) students
    if (batch.classMode !== CLASS_MODES.ONE_TO_ONE && ids.length < 2) {
      throw new AppError('VALIDATION', 'Group batch mein kam az kam 2 students chahiye', 400, [
        { field: 'students', message: 'Group batch mein kam az kam 2 students chahiye' }
      ]);
    }
    batch.students = ids;
    newStudentDocs = docs;
  }

  // O2O-1: an auto one_to_one name follows the (new) student
  if (newStudentDocs && batch.classMode === CLASS_MODES.ONE_TO_ONE && batch.nameIsAuto) {
    const autoName =
      newStudentDocs[0] && newStudentDocs[0].name ? String(newStudentDocs[0].name).trim() : '';
    if (autoName) {
      batch.name = autoName;
    }
  }

  await batch.save();

  if (teacherChanged) {
    warnings.push(...(await findOverlapWarnings(batch.teacherId, batch.schedule, batch._id)));
  }

  if (students !== undefined && batch.students.length > 0) {
    warnings.push(
      ...(await findStudentOverlapWarnings(batch.students, batch.schedule, batch._id))
    );
  }

  res.status(200).json({
    data: {
      id: String(batch._id),
      teacherId: String(batch.teacherId),
      students: (batch.students || []).map(String),
      classMode: batch.classMode,
      studentCount: (batch.students || []).length
    },
    warnings
  });
}

module.exports = {
  listActiveBatches,
  updateBatchSchedule,
  addCancelledDate,
  addSubstitution,
  updateBatchName,
  updateBatchAssignment
};
