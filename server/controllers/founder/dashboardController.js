// Founder Dashboard Controller (M5a) – API_CONTRACT.md section 7 & WORKFLOW.md section 6
const { User, Payment, SalaryRecord } = require('../../models');
const {
  ROLES,
  ACCOUNT_STATUS,
  PAYMENT_STATUS,
  SALARY_STATUS
} = require('../../config/constants');
const { getMonthString } = require('../../utils/dates');
const usageService = require('../../services/usageService');
const { envConfig } = require('../../config/env');

// GET /api/founder/dashboard – 4 cards (fee collection, active users, payroll, critical alerts)
async function getFounderDashboard(req, res) {
  const month = getMonthString();

  const approvedPayments = await Payment.find({
    status: PAYMENT_STATUS.APPROVED,
    forMonth: month
  }).select('amount').lean();
  const approvedAmount = approvedPayments.reduce(
    (sum, payment) => sum + (Number(payment.amount) || 0),
    0
  );

  const pendingPayments = await Payment.find({
    status: PAYMENT_STATUS.PENDING,
    forMonth: month
  }).select('amount').lean();
  const pendingAmount = pendingPayments.reduce(
    (sum, payment) => sum + (Number(payment.amount) || 0),
    0
  );

  const activeStudents = await User.countDocuments({
    role: ROLES.STUDENT,
    accountStatus: ACCOUNT_STATUS.ACTIVE
  });
  const activeTeachers = await User.countDocuments({
    role: ROLES.TEACHER,
    accountStatus: ACCOUNT_STATUS.ACTIVE
  });

  const salaryRecords = await SalaryRecord.find({ month }).select('status netAmount').lean();
  let paidAmount = 0;
  let pendingSalaryAmount = 0;
  for (const salaryRecord of salaryRecords) {
    const netAmount = Number(salaryRecord.netAmount) || 0;
    if (salaryRecord.status === SALARY_STATUS.PAID) {
      paidAmount += netAmount;
    } else {
      pendingSalaryAmount += netAmount;
    }
  }

  const over48hThreshold = new Date(Date.now() - 48 * 60 * 60 * 1000);
  const pendingOver48h = await Payment.countDocuments({
    status: PAYMENT_STATUS.PENDING,
    createdAt: { $lt: over48hThreshold }
  });

  res.status(200).json({
    data: {
      monthlyFeeCollection: {
        month,
        approvedAmount,
        pendingAmount
      },
      activeUsers: {
        students: activeStudents,
        teachers: activeTeachers
      },
      monthlyPayroll: {
        month,
        paidAmount,
        pendingAmount: pendingSalaryAmount
      },
      criticalAlerts: {
        pendingOver48h
      }
    }
  });
}

// GET /api/founder/storage – R2 free-tier usage (storage, Class A, Class B)
async function getStorage(req, res) {
  const { storage, classA, classB } = await usageService.getUsageSnapshot();

  const accountId = envConfig.R2_ACCOUNT_ID || process.env.R2_ACCOUNT_ID || '';
  const cloudflareUrl = accountId
    ? `https://dash.cloudflare.com/${accountId}/r2/home`
    : 'https://dash.cloudflare.com/';

  res.status(200).json({
    data: {
      storage,
      classA,
      classB,
      cloudflareUrl
    }
  });
}

module.exports = {
  getFounderDashboard,
  getStorage
};
