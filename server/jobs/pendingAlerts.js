// 48h Pending Receipts Alert Job (API_CONTRACT.md section 8 & WORKFLOW.md section 8)
const { Payment } = require('../models');
const { PAYMENT_STATUS } = require('../config/constants');
const notificationService = require('../services/notificationService');

async function runPendingAlerts() {
  const over48hThreshold = new Date(Date.now() - 48 * 60 * 60 * 1000);

  const pendingCount = await Payment.countDocuments({
    status: PAYMENT_STATUS.PENDING,
    createdAt: { $lt: over48hThreshold }
  });

  if (pendingCount > 0) {
    await notificationService.notifyAdmins({
      title: 'Action Required: Pending Fee Receipts Over 48 Hours',
      message: `There are ${pendingCount} fee receipt(s) waiting for approval over 48 hours.`,
      type: 'receipt_status',
      link: '/admin/payments?status=pending'
    });
  }

  return { pendingOver48h: pendingCount };
}

module.exports = {
  runPendingAlerts
};
