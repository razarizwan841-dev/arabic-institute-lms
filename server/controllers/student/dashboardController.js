// Student Dashboard Controller (M5a) – API_CONTRACT.md section 3 & WORKFLOW.md section 3
import { User, Progress, Level, Attendance, Assignment, Batch } from '../../models/index.js';
import {
  ATTENDANCE_STATUS,
  ASSIGNMENT_SUBMISSION_STATUS,
  BATCH_STATUS
} from '../../config/constants.js';
import { isStudentLocked, getGraceDays } from '../../services/lockService.js';
import { addDays } from '../../utils/dates.js';

function countTotalLessons(level) {
  let totalLessons = 0;
  const syllabus = level?.syllabus || [];
  for (const chapter of syllabus) {
    totalLessons += (chapter.lessons || []).length;
  }
  return totalLessons;
}

const WEEKDAY_INDEX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

// Batch timezone ki calendar date as 'YYYY-MM-DD' (en-CA hi yahi format deta hai)
function tzDateStr(date, tz) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(date);
}

// Batch timezone ke hisaab se weekday index (0 = Sunday .. 6 = Saturday)
function tzWeekdayIndex(date, tz) {
  const label = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' }).format(date);
  return WEEKDAY_INDEX[label];
}

// UTC offset (ms) of tz at the given instant = (wall clock read in tz) - instant
function tzOffsetMs(instant, tz) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  }).formatToParts(instant);
  const num = (type) => Number(parts.find((part) => part.type === type).value);
  const asUtc = Date.UTC(
    num('year'),
    num('month') - 1,
    num('day'),
    num('hour') % 24,
    num('minute'),
    num('second')
  );
  return asUtc - instant.getTime();
}

// 'YYYY-MM-DD' + HH:MM (tz wall clock) -> exact UTC instant (DST boundary ke liye ek correction pass)
function zonedTimeToUtc(dateStr, minutes, tz) {
  const [year, month, day] = dateStr.split('-').map(Number);
  const wallUtc = Date.UTC(year, month - 1, day, Math.floor(minutes / 60), minutes % 60, 0, 0);
  let utcMs = wallUtc - tzOffsetMs(new Date(wallUtc), tz);
  utcMs = wallUtc - tzOffsetMs(new Date(utcMs), tz);
  return new Date(utcMs);
}

function toMinutes(timeValue) {
  if (typeof timeValue !== 'string' || !timeValue.includes(':')) {
    return null;
  }
  const [hours, minutes] = timeValue.split(':').map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) {
    return null;
  }
  return hours * 60 + minutes;
}

function getNextOccurrence(batch, from = new Date()) {
  const daysOfWeek = batch.schedule?.daysOfWeek || [];
  const startMinutes = toMinutes(batch.schedule?.startTime);
  const endMinutes = toMinutes(batch.schedule?.endTime);

  if (daysOfWeek.length === 0 || startMinutes === null || endMinutes === null) {
    return null;
  }

  const tz = batch.schedule?.timezone || 'UTC';
  const fromTime = from.getTime();
  for (let offset = 0; offset < 8; offset += 1) {
    const shifted = new Date(from.getTime() + offset * 86400000);
    const dateStr = tzDateStr(shifted, tz);
    const weekday = tzWeekdayIndex(shifted, tz);

    if (weekday === undefined || !daysOfWeek.includes(weekday)) {
      continue;
    }

    // SCH2: cancelled dates are skipped – show the next non-cancelled occurrence.
    // cancelledDates store UTC midnight of the admin-entered 'YYYY-MM-DD',
    // so compare that date-only string with the candidate date in batch tz.
    const isCancelled = (batch.cancelledDates || []).some(
      (cancelledDate) => cancelledDate.toISOString().slice(0, 10) === dateStr
    );
    if (isCancelled) {
      continue;
    }

    const start = zonedTimeToUtc(dateStr, startMinutes, tz);
    const end = zonedTimeToUtc(dateStr, endMinutes, tz);

    if (start.getTime() > end.getTime()) {
      continue;
    }

    if (start.getTime() > fromTime) {
      return start;
    }
  }

  return null;
}

// GET /api/student/dashboard – progress, attendance, pending assignments and next class + fee banner state
export const getDashboard = async (req, res) => {
  const student = req.user;
  const lock = await isStudentLocked(student._id);
  const graceDays = await getGraceDays();

  let progressPercent = 0;
  let attendancePercent = 0;
  let pendingAssignments = 0;
  let nextClass = null;

  const level = student.confirmedLevel
    ? await Level.findOne({ number: student.confirmedLevel }).lean()
    : null;

  if (level) {
    const progress = await Progress.findOne({ studentId: student._id, levelId: level._id }).lean();
    const totalLessons = countTotalLessons(level);
    const completedLessons = progress?.completedLessons?.length || 0;
    progressPercent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
  }

  const attendanceRecords = await Attendance.find({ userId: student._id }).lean();
  const countedRecords = attendanceRecords.filter(
    (record) => record.status === ATTENDANCE_STATUS.PRESENT || record.status === ATTENDANCE_STATUS.ABSENT
  );
  const presentRecords = attendanceRecords.filter(
    (record) => record.status === ATTENDANCE_STATUS.PRESENT
  );
  attendancePercent = countedRecords.length > 0 ? Math.round((presentRecords.length / countedRecords.length) * 100) : 0;

  const batches = await Batch.find({ students: student._id, status: BATCH_STATUS.ACTIVE }).lean();
  const teacherIds = [];
  for (const batch of batches) {
    const teacherId = String(batch.teacherId);
    if (teacherIds.indexOf(teacherId) === -1) {
      teacherIds.push(teacherId);
    }
  }

  let assignments = [];
  if (teacherIds.length > 0) {
    assignments = await Assignment.find({
      teacherId: { $in: teacherIds },
      targetType: 'batch',
      targetId: { $in: batches.map((batch) => batch._id) }
    }).lean();
  }

  for (const assignment of assignments) {
    const submissions = assignment.submissions || [];
    const hasApproved = submissions.some(
      (submission) =>
        String(submission.studentId) === String(student._id) &&
        submission.status === ASSIGNMENT_SUBMISSION_STATUS.APPROVED
    );
    if (!hasApproved) {
      pendingAssignments += 1;
    }
  }

  const now = new Date();
  for (const batch of batches) {
    const nextOccurrence = getNextOccurrence(batch, now);
    if (nextOccurrence && nextOccurrence.getTime() > now.getTime()) {
      if (!nextClass || nextOccurrence < nextClass.date) {
        nextClass = { batchId: batch._id, date: nextOccurrence };
      }
    }
  }

  const graceEndDate = student.nextFeeDueDate ? addDays(new Date(student.nextFeeDueDate), graceDays) : null;
  const isInGracePeriod =
    !lock.isLocked &&
    Boolean(student.nextFeeDueDate) &&
    now >= new Date(student.nextFeeDueDate) &&
    now <= graceEndDate;

  res.status(200).json({
    data: {
      progressPercent,
      attendancePercent,
      pendingAssignments,
      nextClass,
      monthlyFee: student.monthlyFee,
      isLocked: lock.isLocked,
      lockReason: lock.reason,
      graceDays,
      graceEndDate,
      isInGracePeriod
    }
  });
};
