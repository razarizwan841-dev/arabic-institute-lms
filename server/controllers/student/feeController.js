// Student Fee Controller (API_CONTRACT.md section 3 & WORKFLOW.md section 3)
import * as voucherService from '../../services/voucherService.js';
import * as paymentService from '../../services/paymentService.js';
import { isStudentLocked, getGraceDays } from '../../services/lockService.js';
import { addDays } from '../../utils/dates.js';

async function getFeeStatus(req, res) {
  const student = req.user;
  const { isLocked, reason } = await isStudentLocked(student._id);
  const graceDays = await getGraceDays();

  let graceEndDate = null;
  let isInGracePeriod = false;

  if (student.nextFeeDueDate) {
    graceEndDate = addDays(new Date(student.nextFeeDueDate), graceDays);
    const now = new Date();
    isInGracePeriod = now >= new Date(student.nextFeeDueDate) && now <= graceEndDate;
  }

  const payments = await paymentService.getStudentPayments(student._id, { limit: 10 });

  res.status(200).json({
    data: {
      monthlyFee: student.monthlyFee,
      nextFeeDueDate: student.nextFeeDueDate,
      isLocked,
      lockReason: reason,
      graceDays,
      graceEndDate,
      isInGracePeriod,
      emailVerified: student.emailVerified,
      confirmedLevel: student.confirmedLevel,
      payments: payments.data
    }
  });
}

async function generateVoucher(req, res) {
  const voucher = await voucherService.generateVoucher(req.user, req.body.forMonth);
  res.status(200).json({
    data: voucher
  });
}

async function submitReceipt(req, res) {
  const { forMonth, voucherNo, amount, method, transactionId, paidAt } = req.body;
  const payment = await paymentService.submitReceipt({
    student: req.user,
    forMonth,
    voucherNo,
    amount,
    method,
    transactionId,
    paidAt,
    file: req.file
  });

  res.status(201).json({
    data: payment
  });
}

async function getReceiptDownloadUrl(req, res) {
  const result = await paymentService.getReceiptSignedUrl(req.params.id, req.user);
  res.status(200).json({
    data: result
  });
}

export {
  getFeeStatus,
  generateVoucher,
  submitReceipt,
  getReceiptDownloadUrl
};
