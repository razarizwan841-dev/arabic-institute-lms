// Schedule overlap helpers (M3 create-class + BT-S1 admin assignment) – single source of truth.
const Batch = require('../models/Batch');
const { BATCH_STATUS } = require('../config/constants');

function toMinutes(value) {
  if (typeof value !== 'string' || !value.includes(':')) return null;
  const [hours, minutes] = value.split(':').map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  return hours * 60 + minutes;
}

function schedulesOverlap(a, b) {
  if (!a || !b) return false;
  const aDays = a.daysOfWeek || [];
  const bDays = b.daysOfWeek || [];
  const shareDay = aDays.some((day) => bDays.includes(day));
  if (!shareDay) return false;

  const aStart = toMinutes(a.startTime);
  const bStart = toMinutes(b.startTime);
  const aEnd = toMinutes(a.endTime);
  const bEnd = toMinutes(b.endTime);
  if ([aStart, bStart, aEnd, bEnd].some((value) => value === null)) return false;

  return aStart < bEnd && bStart < aEnd;
}

// Teacher's active batches whose schedule overlaps the given one (warnings, never blocks).
async function findOverlapWarnings(teacherId, schedule, excludeId) {
  if (!schedule) return [];
  const filter = { teacherId, status: BATCH_STATUS.ACTIVE };
  if (excludeId) filter._id = { $ne: excludeId };
  const existing = await Batch.find(filter).select('name schedule').lean();
  return existing
    .filter((batch) => schedulesOverlap(schedule, batch.schedule))
    .map((batch) => ({
      code: 'OVERLAP',
      batchId: batch._id,
      message: `Schedule overlaps with batch "${batch.name}"`
    }));
}

// ACTIVE batches that share any of these students AND overlap the given schedule
// (warnings, never blocks). Same shape/order as the inline logic it replaced.
async function findStudentOverlapWarnings(studentIds, schedule, excludeId) {
  if (!schedule || !Array.isArray(studentIds) || studentIds.length === 0) return [];
  const ids = [...new Set(studentIds.map(String))];
  const filter = { status: BATCH_STATUS.ACTIVE, students: { $in: ids } };
  if (excludeId) filter._id = { $ne: excludeId };
  const existing = await Batch.find(filter).select('name schedule students').lean();
  const warnings = [];
  for (const batch of existing) {
    if (!schedulesOverlap(schedule, batch.schedule)) continue;
    const own = new Set(ids);
    for (const studentId of (batch.students || []).map(String)) {
      if (!own.has(studentId)) continue;
      warnings.push({
        code: 'STUDENT_OVERLAP',
        batchId: batch._id,
        studentId,
        message: `Schedule overlaps with batch "${batch.name}"`
      });
    }
  }
  return warnings;
}

module.exports = {
  toMinutes,
  schedulesOverlap,
  findOverlapWarnings,
  findStudentOverlapWarnings
};
