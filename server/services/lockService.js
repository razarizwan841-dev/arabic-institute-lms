// Lock Service (Single Source of Truth for Lock Decisions - WORKFLOW.md & TECHNICAL_STANDARDS.md)
const { User, Payment, Setting } = require('../models');
const { DEFAULTS, PAYMENT_STATUS } = require('../config/constants');
const { addDays } = require('../utils/dates');

async function getGraceDays() {
  const setting = await Setting.findOne({ key: 'graceDays' }).lean();
  if (setting && typeof setting.value === 'number') {
    return setting.value;
  }
  return DEFAULTS.GRACE_DAYS;
}

async function isStudentLocked(studentId, currentDate = new Date()) {
  const student = await User.findById(studentId).lean();
  if (!student || student.role !== 'student') {
    return { isLocked: false };
  }

  // 1. Manual lock set by Admin
  if (student.isLocked && !student.nextFeeDueDate) {
    return { isLocked: true, reason: 'ACCOUNT_LOCKED' };
  }

  // 2. No fee due date set yet
  if (!student.nextFeeDueDate) {
    return { isLocked: student.isLocked || false, reason: student.isLocked ? 'ACCOUNT_LOCKED' : undefined };
  }

  const graceDays = await getGraceDays();
  const dueDateWithGrace = addDays(student.nextFeeDueDate, graceDays);

  // If currently within due date or grace period, not locked
  if (currentDate <= dueDateWithGrace) {
    // If student was manually locked, keep manual lock
    if (student.isLocked) {
      return { isLocked: true, reason: 'ACCOUNT_LOCKED' };
    }
    return { isLocked: false };
  }

  // 3. Past grace period: check if student has a pending payment receipt
  const pendingPayment = await Payment.findOne({
    studentId,
    status: PAYMENT_STATUS.PENDING
  }).lean();

  if (pendingPayment) {
    // A pending receipt suspends the lock until Admin approves or rejects
    return { isLocked: false };
  }

  // No pending receipt and past grace period -> locked
  return { isLocked: true, reason: 'FEE_OVERDUE' };
}

module.exports = {
  getGraceDays,
  isStudentLocked
};
