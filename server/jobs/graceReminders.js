// Grace Period and Due Date Reminders Job (API_CONTRACT.md section 8 & WORKFLOW.md section 7 & 8)
import { User, Payment } from '../models/index.js';
import { ROLES, ACCOUNT_STATUS, PAYMENT_STATUS } from '../config/constants.js';
import { getGraceDays } from '../services/lockService.js';
import { getStartOfDayUTC, addDays } from '../utils/dates.js';
import * as mailService from '../services/mailService.js';
import * as notificationService from '../services/notificationService.js';
import { getFeeWarningEmailContent } from '../emails/feeWarningEmail.js';

async function runGraceReminders(currentDate = new Date()) {
  const now = new Date(currentDate);
  const startOfToday = getStartOfDayUTC(now);
  const graceDays = await getGraceDays();

  // Find active students whose fee is due or past due
  const dueStudents = await User.find({
    role: ROLES.STUDENT,
    accountStatus: ACCOUNT_STATUS.ACTIVE,
    nextFeeDueDate: { $lte: now }
  });

  const results = {
    processed: 0,
    locked: 0,
    reminded: 0,
    skippedSameDay: 0
  };

  results.failed = 0;

  for (const student of dueStudents) {
    results.processed++;
    try {
      const dueDateWithGrace = addDays(new Date(student.nextFeeDueDate), graceDays);
      const isPastGrace = now > dueDateWithGrace;

      // Check if student has a pending payment receipt
      const hasPendingPayment = await Payment.exists({
        studentId: student._id,
        status: PAYMENT_STATUS.PENDING
      });

      // Acceptance test 6: A student with a pending receipt is NOT locked by the daily job after grace
      if (isPastGrace && !hasPendingPayment) {
        if (!student.isLocked) {
          student.isLocked = true;
          results.locked++;
        }
      }

      // Acceptance test 8: Daily job twice the same day sends only one warning email per student
      const alreadyRemindedToday =
        student.lastReminderSentAt &&
        new Date(student.lastReminderSentAt) >= startOfToday;

      if (!alreadyRemindedToday) {
        try {
          const emailContent = getFeeWarningEmailContent({
            student,
            dueDate: student.nextFeeDueDate,
            isLocked: student.isLocked,
            lang: student.preferredLanguage || 'ur'
          });

          await mailService.sendMail({
            to: student.email,
            subject: emailContent.subject,
            html: emailContent.html,
            text: emailContent.text
          });

          await notificationService.createNotification({
            userId: student._id,
            title: student.isLocked ? 'Account Locked' : 'Fee Due Reminder',
            message: student.isLocked
              ? 'Your account has been restricted due to overdue fee'
              : 'Your monthly fee is due. Please submit your fee receipt',
            type: 'fee_warning',
            link: '/student/fees'
          });

          student.lastReminderSentAt = now;
          results.reminded++;
        } catch (err) {
          console.error(`[REMINDER ERROR] Failed to send reminder to ${student.email}:`, err.message);
        }
      } else {
        results.skippedSameDay++;
      }

      await student.save();
    } catch (err) {
      results.failed++;
      console.error(`[REMINDER ERROR] Failed to process student ${student._id}:`, err?.message || err);
    }
  }

  return results;
}

export {
  runGraceReminders
};
