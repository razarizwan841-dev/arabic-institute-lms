// batchController.js – teacher batch list + roster placeholder
import { Batch } from '../../models/index.js';
import { CLASS_MODES } from '../../config/constants.js';
import AppError from '../../utils/AppError.js';
import { getPagination, formatPaginatedResponse } from '../../utils/pagination.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toSchedule(schedule) {
  if (!schedule) {
    return null;
  }
  return {
    daysOfWeek: schedule.daysOfWeek || [],
    startTime: schedule.startTime,
    endTime: schedule.endTime,
    timezone: schedule.timezone
  };
}

// GET /api/teacher/batches – teacher's own batches (search by name, paginated)
export const listBatches = async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  const filter = { teacherId: req.user._id };
  if (q) {
    filter.name = new RegExp(escapeRegex(q), 'i');
  }

  const [batches, total] = await Promise.all([
    Batch.find(filter)
      .select('name course levelId status classMode schedule students createdAt cancelledDates')
      .populate('levelId', 'number title')
      .populate('students', 'name')
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Batch.countDocuments(filter)
  ]);

  const data = batches.map((batch) => ({
    id: batch._id,
    name: batch.name,
    course: batch.course,
    levelId: batch.levelId?._id || null,
    levelName:
      batch.levelId?.title?.en ||
      (batch.levelId?.number ? `Level ${batch.levelId.number}` : null),
    status: batch.status,
    classMode: batch.classMode,
    // O2O-1: live name of the single one_to_one student (name only – no id/email/phone)
    studentName:
      batch.classMode === CLASS_MODES.ONE_TO_ONE &&
      Array.isArray(batch.students) &&
      batch.students[0] &&
      batch.students[0].name
        ? batch.students[0].name
        : null,
    schedule: toSchedule(batch.schedule),
    cancelledDates: (batch.cancelledDates || []).map((entry) => new Date(entry).toISOString()),
    studentCount: Array.isArray(batch.students) ? batch.students.length : 0,
    createdAt: batch.createdAt
  }));

  res.status(200).json(formatPaginatedResponse(data, total, page, limit));
};

function sameId(a, b) {
  return String(a) === String(b);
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

// GET /api/teacher/batches/:id/roster
export const getRoster = async (req, res) => {
  const batch = await Batch.findById(req.params.id);
  if (!batch) {
    throw new AppError('NOT_FOUND', 'Batch not found', 404);
  }

  if (!isTeacherOfBatch(batch, req.user._id)) {
    throw new AppError('FORBIDDEN', 'You do not have access to this batch roster', 403);
  }

  const populated = await Batch.findById(batch._id).populate('students', 'name');
  const students = (populated.students || []).map((student) => ({
    id: student._id,
    name: student.name
  }));

  res.status(200).json({ data: students });
};
