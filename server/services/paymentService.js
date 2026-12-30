// Payment Service (API_CONTRACT.md section 3 & 6, WORKFLOW.md sections 5 & 7)
import { Payment, User, Level, Setting } from '../models/index.js';
import { PAYMENT_STATUS, ROLES } from '../config/constants.js';
import { getPagination, formatPaginatedResponse } from '../utils/pagination.js';
import { addDays, getMonthString } from '../utils/dates.js';
import { getGraceDays } from './lockService.js';
import r2Service from './r2Service.js';
import * as notificationService from './notificationService.js';
import * as mailService from './mailService.js';
import { getReceiptApprovedEmailContent } from '../emails/receiptApprovedEmail.js';
import { getReceiptRejectedEmailContent } from '../emails/receiptRejectedEmail.js';
import AppError from '../utils/AppError.js';
import { detectFileType } from '../utils/fileCheck.js';

async function submitReceipt({
  student,
  forMonth,
  voucherNo,
  amount,
  method,
  transactionId,
  paidAt,
  file
}) {
  const targetMonth = forMonth || getMonthString();

  // 1. Idempotency: if pending/approved exists for this month, return it (no duplicate create)
  const existingPayment = await Payment.findOne({
    studentId: student._id,
    forMonth: targetMonth,
    status: { $in: [PAYMENT_STATUS.PENDING, PAYMENT_STATUS.APPROVED] }
  });

  if (existingPayment) {
    const obj = existingPayment.toObject ? existingPayment.toObject() : existingPayment;
    return { ...obj, alreadySubmitted: true, message: 'already submitted' };
  }

  // 2. Determine payment amount
  let paymentAmount = amount ? Number(amount) : student.monthlyFee;
  if (!paymentAmount) {
    if (student.confirmedLevel) {
      const level = await Level.findOne({ number: student.confirmedLevel }).lean();
      paymentAmount = level ? level.fee : 5000;
    } else {
      paymentAmount = 5000;
    }
  }

  // 3. Upload receipt file to Cloudflare R2
  if (!file || !file.buffer) {
    throw new AppError('VALIDATION', 'Receipt file is required', 400, [
      { field: 'file', message: 'Please upload a receipt file' }
    ]);
  }

  const detected = detectFileType(file.buffer);
  const ext = detected ? detected.ext : 'jpg';
  const receiptKey = r2Service.generateRandomKey('receipts', ext);

  await r2Service.uploadPrivateFile(
    file.buffer,
    receiptKey,
    file.mimetype || 'image/jpeg'
  );

  // Defense in depth: block future payment dates (must not be after end of today, UTC)
  if (paidAt) {
    const parsedPaidAt = new Date(paidAt);
    if (!Number.isNaN(parsedPaidAt.getTime())) {
      const now = new Date();
      const endOfDayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
      if (parsedPaidAt.getTime() > endOfDayUtc.getTime()) {
        throw new AppError('VALIDATION', 'Payment date future mein nahi ho sakti', 400);
      }
    }
  }

  // Defense in depth: block payment dates older than 90 days
  if (paidAt) {
    const parsedPaidAt = new Date(paidAt);
    if (!Number.isNaN(parsedPaidAt.getTime())) {
      const now = new Date();
      const cutoff = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      const cutoffStartOfDayUtc = new Date(Date.UTC(cutoff.getUTCFullYear(), cutoff.getUTCMonth(), cutoff.getUTCDate(), 0, 0, 0, 0));
      if (parsedPaidAt.getTime() < cutoffStartOfDayUtc.getTime()) {
        throw new AppError('VALIDATION', 'Payment date 90 din se purani nahi ho sakti', 400);
      }
    }
  }

  // 4. Create Payment record
  const payment = await Payment.create({
    studentId: student._id,
    type: 'monthly_fee',
    forMonth: targetMonth,
    amount: paymentAmount,
    voucherNo: voucherNo || undefined,
    receiptKey,
    method: method || 'bank_transfer',
    transactionId: transactionId || undefined,
    paidAt: paidAt ? new Date(paidAt) : new Date(),
    status: PAYMENT_STATUS.PENDING
  });

  // 5. Notify administration
  try {
    await notificationService.notifyAdmins({
      title: 'New Fee Receipt Submitted',
      message: `${student.name} uploaded receipt for ${targetMonth} (Rs ${paymentAmount.toLocaleString()})`,
      type: 'receipt_status',
      link: `/admin/payments`
    });
  } catch (err) {
    console.error('[PAYMENT NOTIFICATION ERROR]', err);
  }

  return payment;
}

async function approvePayment({ paymentId, adminUserId }) {
  const payment = await Payment.findById(paymentId);
  if (!payment) {
    throw new AppError('NOT_FOUND', 'Payment not found', 404);
  }

  if (payment.status !== PAYMENT_STATUS.PENDING) {
    throw new AppError('CONFLICT', `Payment has already been ${payment.status}`, 409);
  }

  // 1. Mark payment approved
  payment.status = PAYMENT_STATUS.APPROVED;
  payment.reviewedBy = adminUserId;
  payment.reviewedAt = new Date();
  await payment.save();

  // 2. Unlock student and move nextFeeDueDate by 30 days (Acceptance test 7)
  const student = await User.findById(payment.studentId);
  if (student) {
    student.isLocked = false;
    const baseDate = student.nextFeeDueDate ? new Date(student.nextFeeDueDate) : new Date();
    student.nextFeeDueDate = addDays(baseDate, 30);
    await student.save();

    // 3. Notify student in-app
    try {
      await notificationService.createNotification({
        userId: student._id,
        title: 'Fee Receipt Approved',
        message: `Your payment for ${payment.forMonth} has been approved. Next due date: ${student.nextFeeDueDate.toLocaleDateString('en-GB')}.`,
        type: 'receipt_status',
        link: '/student/fees'
      });
    } catch (err) {
      console.error('[NOTIFICATION ERROR]', err);
    }

    // 4. Send confirmation email
    try {
      const emailContent = getReceiptApprovedEmailContent({
        student,
        payment,
        lang: student.preferredLanguage || 'ur'
      });
      await mailService.sendMail({
        to: student.email,
        subject: emailContent.subject,
        html: emailContent.html,
        text: emailContent.text
      });
    } catch (err) {
      console.error('[APPROVE EMAIL ERROR]', err);
    }
  }

  return payment;
}

async function rejectPayment({ paymentId, adminUserId, reason }) {
  // Acceptance test 4: Reject without reason fails with VALIDATION
  if (!reason || typeof reason !== 'string' || reason.trim() === '') {
    throw new AppError('VALIDATION', 'Rejection reason is required', 400, [
      { field: 'reason', message: 'Rejection reason is required' }
    ]);
  }

  const payment = await Payment.findById(paymentId);
  if (!payment) {
    throw new AppError('NOT_FOUND', 'Payment not found', 404);
  }

  if (payment.status !== PAYMENT_STATUS.PENDING) {
    throw new AppError('CONFLICT', `Payment has already been ${payment.status}`, 409);
  }

  // 1. Mark payment rejected
  payment.status = PAYMENT_STATUS.REJECTED;
  payment.rejectionReason = reason.trim();
  payment.reviewedBy = adminUserId;
  payment.reviewedAt = new Date();
  await payment.save();

  // 2. Lock logic: check if grace period is still running (Acceptance test 5)
  // "Reject during grace does not lock; reject after grace locks immediately."
  const student = await User.findById(payment.studentId);
  if (student) {
    const now = new Date();
    const graceDays = await getGraceDays();

    if (student.nextFeeDueDate) {
      const dueDateWithGrace = addDays(new Date(student.nextFeeDueDate), graceDays);
      if (now > dueDateWithGrace) {
        // Grace period expired -> lock immediately
        student.isLocked = true;
        await student.save();
      }
      // If now <= dueDateWithGrace -> remains unlocked during grace
    }

    // 3. Notify student in-app
    try {
      await notificationService.createNotification({
        userId: student._id,
        title: 'Fee Receipt Rejected',
        message: `Your payment receipt for ${payment.forMonth} was rejected: ${reason.trim()}`,
        type: 'receipt_status',
        link: '/student/fees'
      });
    } catch (err) {
      console.error('[NOTIFICATION ERROR]', err);
    }

    // 4. Send rejection email
    try {
      const emailContent = getReceiptRejectedEmailContent({
        student,
        payment,
        reason: reason.trim(),
        lang: student.preferredLanguage || 'ur'
      });
      await mailService.sendMail({
        to: student.email,
        subject: emailContent.subject,
        html: emailContent.html,
        text: emailContent.text
      });
    } catch (err) {
      console.error('[REJECT EMAIL ERROR]', err);
    }
  }

  return payment;
}

async function getStudentPayments(studentId, query = {}) {
  const { page, limit, skip } = getPagination(query);
  const filter = { studentId };

  const [items, total] = await Promise.all([
    Payment.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Payment.countDocuments(filter)
  ]);

  return formatPaginatedResponse(items, total, page, limit);
}

async function getAdminPayments(query = {}) {
  const { page, limit, skip } = getPagination(query);
  const filter = {};

  if (query.status) {
    filter.status = query.status;
  }

  // 48 hours threshold for alerting on pending receipts
  const over48hThreshold = new Date(Date.now() - 48 * 60 * 60 * 1000);

  const [items, total] = await Promise.all([
    Payment.find(filter)
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(limit)
      .populate('studentId', 'name email phone confirmedLevel monthlyFee')
      .lean(),
    Payment.countDocuments(filter)
  ]);

  const annotatedItems = items.map((payment) => ({
    ...payment,
    isPendingOver48h: payment.status === PAYMENT_STATUS.PENDING && new Date(payment.createdAt) < over48hThreshold
  }));

  return formatPaginatedResponse(annotatedItems, total, page, limit);
}

async function getReceiptSignedUrl(paymentId, requestingUser) {
  const payment = await Payment.findById(paymentId).lean();
  if (!payment) {
    throw new AppError('NOT_FOUND', 'Payment not found', 404);
  }

  // Acceptance test 1: A student cannot read another student's receipt (403/404)
  if (requestingUser.role === ROLES.STUDENT) {
    if (payment.studentId.toString() !== requestingUser._id.toString()) {
      throw new AppError('FORBIDDEN', 'Access denied to this receipt', 403);
    }
  }

  if (!payment.receiptKey) {
    throw new AppError('NOT_FOUND', 'No receipt file attached to this payment', 404);
  }

  const signedUrl = await r2Service.getPresignedGetUrl(payment.receiptKey, 300);
  return { signedUrl, expiresInSeconds: 300 };
}

export {
  submitReceipt,
  approvePayment,
  rejectPayment,
  getStudentPayments,
  getAdminPayments,
  getReceiptSignedUrl
};
