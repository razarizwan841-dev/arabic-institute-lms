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