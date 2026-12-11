// Admin Dashboard Controller (M5a) – API_CONTRACT.md section 6 & WORKFLOW.md section 5
const { User, Payment, Attendance, Batch, AdmissionInquiry } = require('../../models');
const {
  ROLES,
  ACCOUNT_STATUS,
  PAYMENT_STATUS,
  ADMISSION_INQUIRY_STATUS,
  BATCH_STATUS,
  LEAVE_STATUS
} = require('../../config/constants');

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

  const todaysBatches = await Batch.find({ status: BATCH_STATUS.ACTIVE }).lean();
  let todaysClasses = 0;
  for (const batch of todaysBatches) {
    if (isScheduledToday(batch, todayDate)) {
      todaysClasses += 1;
    }
  }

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
      newPreRegistrations,
      totalStudents,
      totalTeachers
    }
  });
}

module.exports = {
  getAdminDashboard
};
