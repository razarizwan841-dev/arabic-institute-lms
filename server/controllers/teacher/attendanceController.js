// Teacher Attendance Controller (API_CONTRACT.md section 4, M4/M3)
import { Batch, Attendance } from '../../models/index.js';
import AppError from '../../utils/AppError.js';
import { ATTENDANCE_STATUS } from '../../config/constants.js';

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

async function getBatchOrThrow(batchId) {
  const batch = await Batch.findById(batchId);
  if (!batch) {
    throw new AppError('NOT_FOUND', 'Batch not found', 404);
  }
  return batch;
}

function assertAccess(batch, teacherId, date) {
  if (!isTeacherOfBatch(batch, teacherId, date)) {
    throw new AppError('FORBIDDEN', 'You do not have access to this batch', 403);
  }
}

// GET /api/teacher/batches/:id/attendance?date=YYYY-MM-DD
export const getAttendanceSheet = async (req, res) => {
  const batch = await getBatchOrThrow(req.params.id);
  const date = normalizeDate(req.query.date);
  assertAccess(batch, req.user._id, date);

  const populated = await Batch.findById(batch._id).populate('students', 'name');
  const records = await Attendance.find({ batchId: batch._id, date }).lean();
  const byStudent = new Map(records.map((record) => [String(record.userId), record]));

  const data = (populated.students || []).map((student) => ({
    studentId: student._id,
    name: student.name,
    status: byStudent.get(String(student._id))?.status || 'absent'
  }));

  res.status(200).json({ data });
};

// PUT /api/teacher/batches/:id/attendance
// body: { date, records: [{ studentId, status }] }
export const recordAttendance = async (req, res) => {
  const batch = await getBatchOrThrow(req.params.id);
  const date = normalizeDate(req.body.date);
  assertAccess(batch, req.user._id, date);

  const records = Array.isArray(req.body.records) ? req.body.records : [];
  if (records.length === 0) {
    throw new AppError('VALIDATION', 'At least one attendance record is required', 400, [
      { field: 'records', message: 'Required' }
    ]);
  }

  let saved = 0;
  for (const record of records) {
    if (!record.studentId || !record.status) {
      throw new AppError('VALIDATION', 'studentId and status are required for each record', 400, [
        { field: 'records', message: 'studentId and status are required' }
      ]);
    }
    if (!Object.values(ATTENDANCE_STATUS).includes(record.status)) {
      throw new AppError('VALIDATION', 'Invalid attendance status', 400, [
        { field: 'status', message: 'Must be present, absent or leave' }
      ]);
    }

    const isMember = (batch.students || []).some((studentId) => sameId(studentId, record.studentId));
    if (!isMember) {
      throw new AppError('VALIDATION', 'Student is not enrolled in this batch', 400, [
        { field: 'studentId', message: 'Not enrolled in this batch' }
      ]);
    }

    const update = { status: record.status };
    if (record.status === ATTENDANCE_STATUS.LEAVE) {
      update.leaveStatus = 'pending';
    }

    await Attendance.findOneAndUpdate(
      { batchId: batch._id, userId: record.studentId, date },
      { $set: update },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    saved += 1;
  }

  res.status(200).json({ data: { saved } });
};

function getTodayForTimezone(timeZone) {
  const tz = timeZone || 'Asia/Karachi';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());
  const get = (type) => Number(parts.find((part) => part.type === type)?.value);
  return new Date(Date.UTC(get('year'), get('month') - 1, get('day')));
}

function sameUtcDay(dateValue, targetUtcMidnight) {
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return false;
  d.setUTCHours(0, 0, 0, 0);
  return d.getTime() === targetUtcMidnight.getTime();
}

function isClassDayForBatch(batch, targetUtcMidnight, teacherId) {
  const weekday = targetUtcMidnight.getUTCDay();
  const cancelled = (batch.cancelledDates || []).some((d) => sameUtcDay(d, targetUtcMidnight));
  if (cancelled) return { classDay: false, cancelled: true };

  const scheduled = Array.isArray(batch.schedule?.daysOfWeek) && batch.schedule.daysOfWeek.includes(weekday);
  const substituted = (batch.substitutions || []).some(
    (entry) => sameId(entry.substituteTeacherId, teacherId) && sameUtcDay(entry.date, targetUtcMidnight)
  );

  // Teacher's own scheduled day counts only if they are the batch teacher.
  const ownScheduledDay = scheduled && sameId(batch.teacherId, teacherId);
  return { classDay: ownScheduledDay || substituted, cancelled: false };
}

export const checkInMyAttendance = async (req, res) => {
  const batches = await Batch.find({
    status: 'active',
    $or: [
      { teacherId: req.user._id },
      { 'substitutions.substituteTeacherId': req.user._id }
    ]
  })
    .select('teacherId schedule cancelledDates substitutions status')
    .lean();

  // Determine today's date using batch timezone (fallback Asia/Karachi).
  // If multiple batches qualify, use the first match; date is UTC-midnight normalized.
  let matchedDate = null;
  let sawCancelled = false;

  for (const batch of batches) {
    const today = getTodayForTimezone(batch.schedule?.timezone || 'Asia/Karachi');
    const result = isClassDayForBatch(batch, today, req.user._id);
    if (result.classDay) {
      matchedDate = today;
      break;
    }
    if (result.cancelled) {
      // keep checking other batches, but remember cancellation
      sawCancelled = true;
      // also capture date for potential cancelled-only response
      if (!matchedDate) matchedDate = today;
    }
  }

  // If no class-day match, distinguish cancelled vs non-class-day.
  if (!matchedDate) {
    // No batches at all or no timezone info; fall back to Asia/Karachi.
    const fallbackToday = getTodayForTimezone('Asia/Karachi');
    // Try to detect cancellation on fallback date
    for (const batch of batches) {
      const today = getTodayForTimezone(batch.schedule?.timezone || 'Asia/Karachi');
      const result = isClassDayForBatch(batch, today, req.user._id);
      if (result.cancelled) {
        throw new AppError('VALIDATION', 'Aaj ki class cancelled hai, check-in available nahi hai', 400);
      }
    }
    throw new AppError('VALIDATION', 'Aaj aap ki koi class nahi hai', 400);
  }

  // There was a candidate date but maybe only cancelled matches
  // Re-evaluate: ensure matchedDate is actually a class day, not just a cancelled-day placeholder
  let hasClassDay = false;
  let hasCancelledDay = false;
  for (const batch of batches) {
    const today = getTodayForTimezone(batch.schedule?.timezone || 'Asia/Karachi');
    if (today.getTime() !== matchedDate.getTime()) continue;
    const result = isClassDayForBatch(batch, today, req.user._id);
    if (result.classDay) { hasClassDay = true; break; }
    if (result.cancelled) hasCancelledDay = true;
  }
  if (!hasClassDay) {
    if (hasCancelledDay || sawCancelled) {
      throw new AppError('VALIDATION', 'Aaj ki class cancelled hai, check-in available nahi hai', 400);
    }
    throw new AppError('VALIDATION', 'Aaj aap ki koi class nahi hai', 400);
  }

  const existing = await Attendance.findOne({ userId: req.user._id, date: matchedDate, batchId: null });
  if (existing) {
    throw new AppError('CONFLICT', 'Aaj ka attendance record pehle se mojood hai', 409);
  }

  const attendance = await Attendance.create({
    userId: req.user._id,
    batchId: null,
    date: matchedDate,
    status: ATTENDANCE_STATUS.PRESENT,
    checkedInAt: new Date()
  });

  res.status(201).json({ data: attendance });
};

export const getMyAttendance = async (req, res) => {
  const records = await Attendance.find({ userId: req.user._id })
    .sort({ date: -1 })
    .lean();

  const batchIds = Array.from(
    new Set(records.map((record) => record.batchId).filter(Boolean).map((id) => String(id)))
  );
  const batches = batchIds.length
    ? await Batch.find({ _id: { $in: batchIds } }).select('name').lean()
    : [];
  const batchNameById = new Map(batches.map((batch) => [String(batch._id), batch.name]));

  const totals = { present: 0, absent: 0, leave: 0 };
  const history = records.map((record) => {
    if (totals[record.status] !== undefined) {
      totals[record.status] += 1;
    }
    return {
      date: record.date,
      status: record.status,
      batchId: record.batchId,
      batchName: batchNameById.get(String(record.batchId)) || null
    };
  });

  res.status(200).json({
    data: {
      totals,
      history
    }
  });
};