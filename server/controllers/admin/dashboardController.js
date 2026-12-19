// Admin Dashboard Controller (M5a) – API_CONTRACT.md section 6 & WORKFLOW.md section 5
import { User, Payment, Attendance, Batch, AdmissionInquiry } from '../../models/index.js';
import {
  ROLES,
  ACCOUNT_STATUS,
  PAYMENT_STATUS,
  ADMISSION_INQUIRY_STATUS,
  BATCH_STATUS,
  LEAVE_STATUS
} from '../../config/constants.js';

function isScheduledToday(batch, date) {
  const daysOfWeek = batch.schedule?.daysOfWeek || [];
  const isScheduled = daysOfWeek.includes(date.getUTCDay());
  const isCancelledToday = (batch.cancelledDates || []).some((cancelledDate) => {
    const cancelled = new Date(cancelledDate);
    return (
      cancelled.getUTCFullYear() === date.getUTCFullYear() &&
      cancelled.getUTCMonth() === date.getUTCMonth() &&
      cancelled.getUTCDate() === date.getUTCDate()
    );
  });

  return isScheduled && !isCancelledToday;
}

// ADMIN-DASH-TODAY – batch timezone ke hisaab se "aaj" (invalid/missing tz par UTC fallback)
const WEEKDAY_INDEX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function safeTimezone(tz) {
  if (typeof tz !== 'string' || !tz) return 'UTC';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return tz;
  } catch {
    return 'UTC';
  }
}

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
  return WEEKDAY_INDEX[new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' }).format(date)];
}

// Aaj (batch tz) par class scheduled ho aur cancelledDates mein na ho
function isScheduledTodayInBatchTz(batch, date) {
  const daysOfWeek = batch.schedule?.daysOfWeek || [];
  const tz = safeTimezone(batch.schedule?.timezone);

  if (!daysOfWeek.includes(tzWeekdayIndex(date, tz))) return false;

  // cancelledDates store UTC midnight of the admin-entered 'YYYY-MM-DD',
  // is liye us date-only string ko batch-tz ki aaj wali date se compare karte hain.
  const dateStr = tzDateStr(date, tz);
  return !(batch.cancelledDates || []).some(
    (cancelledDate) => new Date(cancelledDate).toISOString().slice(0, 10) === dateStr
  );
}

// GET /api/admin/dashboard – 5 cards (new students, pending receipts, pending leaves, today's classes, pre-registrations)
async function getAdminDashboard(req, res) {
  const todayDate = new Date();
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const over48hThreshold = new Date(Date.now() - 48 * 60 * 60 * 1000);
  const over24hThreshold = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const newStudents = await User.countDocuments({
    role: ROLES.STUDENT,
    createdAt: { $gte: thirtyDaysAgo }
  });

  const pendingReceipts = await Payment.countDocuments({ status: PAYMENT_STATUS.PENDING });
  const pendingOver48h = await Payment.countDocuments({
    status: PAYMENT_STATUS.PENDING,
    createdAt: { $lt: over48hThreshold }
  });

  const pendingLeavesOver24h = await Attendance.countDocuments({
    leaveStatus: LEAVE_STATUS.PENDING,
    createdAt: { $lt: over24hThreshold }
  });

  const activeBatches = await Batch.find({ status: BATCH_STATUS.ACTIVE }).lean();
  const now = new Date();
  let todaysClasses = 0;
  const todayBatchItems = [];
  for (const batch of activeBatches) {
    if (isScheduledToday(batch, todayDate)) {
      todaysClasses += 1;
    }
    // ADMIN-DASH-TODAY – list ke liye batch timezone ke hisaab se aaj
    if (isScheduledTodayInBatchTz(batch, now)) {
      todayBatchItems.push(batch);
    }
  }

  // ADMIN-DASH-TODAY – sirf teacher ka naam (email/phone/student ids kabhi nahi)
  const teacherNameById = {};
  if (todayBatchItems.length > 0) {
    const teacherIds = [...new Set(todayBatchItems.map((batch) => String(batch.teacherId)))];
    const teachers = await User.find({ _id: { $in: teacherIds } }).select('name').lean();
    teachers.forEach((teacher) => {
      teacherNameById[String(teacher._id)] = teacher.name;
    });
  }

  const todayBatchList = todayBatchItems
    .map((batch) => ({
      id: String(batch._id),
      name: batch.name,
      startTime: batch.schedule?.startTime ?? null,
      endTime: batch.schedule?.endTime ?? null,
      timezone: batch.schedule?.timezone ?? null,
      teacherName: teacherNameById[String(batch.teacherId)] ?? null,
      classMode: batch.classMode
    }))
    .sort(
      (a, b) =>
        String(a.startTime).localeCompare(String(b.startTime)) || a.name.localeCompare(b.name)
    );

  const newPreRegistrations = await AdmissionInquiry.countDocuments({
    status: ADMISSION_INQUIRY_STATUS.NEW
  });

  // ATS-S1 – active head counts for the Teachers/Students dashboard cards
  const [totalStudents, totalTeachers] = await Promise.all([
    User.countDocuments({ role: ROLES.STUDENT, accountStatus: ACCOUNT_STATUS.ACTIVE }),
    User.countDocuments({ role: ROLES.TEACHER, accountStatus: ACCOUNT_STATUS.ACTIVE })
  ]);

  res.status(200).json({
    data: {
      newStudents,
      pendingReceipts: {
        total: pendingReceipts,
        over48h: pendingOver48h
      },
      pendingLeavesOver24h,
      todaysClasses,
      // ADMIN-DASH-TODAY – aaj ki batches (sirf naam/time/teacher/mode, koi email nahi)
      todaysBatches: todayBatchList,
      newPreRegistrations,
      totalStudents,
      totalTeachers
    }
  });
}

export {
  getAdminDashboard
};
