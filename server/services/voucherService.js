// Fee Voucher Service (API_CONTRACT.md section 3 & WORKFLOW.md section 3)
const { Counter, Level, Setting } = require('../models');
const AppError = require('../utils/AppError');
const { getMonthString } = require('../utils/dates');

async function generateVoucher(student, requestedMonth) {
  // 1. Verification checks (Acceptance test 10)
  if (!student.emailVerified) {
    throw new AppError('EMAIL_NOT_VERIFIED', 'Email must be verified before generating a fee voucher', 403);
  }

  if (!student.confirmedLevel) {
    throw new AppError('LEVEL_NOT_CONFIRMED', 'Your level must be confirmed by administration before generating a fee voucher', 403);
  }

  const forMonth = requestedMonth || getMonthString();
  const [year, month] = forMonth.split('-');

  // 2. Atomic counter increment for voucher number (FV-YYYY-MM-NNNN) (Acceptance test 3)
  const counterKey = `voucher-${forMonth}`;
  const counterDoc = await Counter.findByIdAndUpdate(
    counterKey,
    { $inc: { sequenceValue: 1 } },
    { new: true, upsert: true }
  );

  const sequenceStr = String(counterDoc.sequenceValue).padStart(4, '0');
  const voucherNo = `FV-${year}-${month}-${sequenceStr}`;

  // 3. Determine amount (student.monthlyFee takes precedence, then Level.fee)
  let amount = student.monthlyFee;
  if (!amount) {
    const levelDoc = await Level.findOne({ number: student.confirmedLevel }).lean();
    amount = levelDoc ? levelDoc.fee : 5000;
  }

  // 4. Fetch bank/payment details from Settings
  const paymentMethodsSetting = await Setting.findOne({ key: 'paymentMethods' }).lean();
  const paymentMethods = paymentMethodsSetting ? paymentMethodsSetting.value : [
    {
      bankName: 'Meezan Bank',
      accountTitle: 'Institute of Arabic Language',
      accountNumber: '01010101010101',
      iban: 'PK00MEZN0001010101010101'
    }
  ];

  return {
    voucherNo,
    studentId: student._id,
    studentName: student.name,
    studentEmail: student.email,
    confirmedLevel: student.confirmedLevel,
    forMonth,
    amount,
    currency: 'PKR',
    dueDate: student.nextFeeDueDate || null,
    paymentMethods,
    generatedAt: new Date()
  };
}

module.exports = {
  generateVoucher
};
