// Teacher Dashboard Controller (M5a) – API_CONTRACT.md section 4 & WORKFLOW.md section 4
import Batch from '../../models/Batch.js';
import { BATCH_STATUS } from '../../config/constants.js';

function startOfUtcDay(date = new Date()) {
  const start = new Date(date);
  start.setUTCHours(0, 0, 0, 0);
  return start;
}

function isSameUtcDay(a, b) {
  return (
    a.getUTCFullYear() === b.getUTCFullYear() &&
    a.getUTCMonth() === b.getUTCMonth() &&
    a.getUTCDate() === b.getUTCDate()
  );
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

// GET /api/teacher/dashboard – totals for the teacher's own classes
export const getDashboard = async (req, res) => {
  const batches = await Batch.find({ teacherId: req.user._id }).lean();
  const todayDate = startOfUtcDay();
  const now = new Date();

  let total = 0;
  let todayCount = 0;
  let upcomingCount = 0;
  let cancelledCount = 0;

  for (const batch of batches) {
    total += 1;

    if (batch.status === BATCH_STATUS.CANCELLED) {
      cancelledCount += 1;
      continue;
    }

    const nextOccurrence = getNextOccurrence(batch, todayDate);
    if (nextOccurrence && isSameUtcDay(nextOccurrence, todayDate)) {
      todayCount += 1;
    }
    if (nextOccurrence && nextOccurrence.getTime() > now.getTime()) {
      upcomingCount += 1;
    }
  }

  res.status(200).json({
    data: {
      total,
      today: todayCount,
      upcoming: upcomingCount,
      cancelled: cancelledCount
    }
  });
};
