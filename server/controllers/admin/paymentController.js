// Admin Payment Controller (API_CONTRACT.md section 6)
import * as paymentService from '../../services/paymentService.js';

async function getPayments(req, res) {
  const result = await paymentService.getAdminPayments(req.query);
  res.status(200).json(result);
}

async function getReceiptDownloadUrl(req, res) {
  const result = await paymentService.getReceiptSignedUrl(req.params.id, req.user);
  res.status(200).json({
    data: result
  });
}

async function approvePayment(req, res) {
  const payment = await paymentService.approvePayment({
    paymentId: req.params.id,
    adminUserId: req.user._id
  });

  res.status(200).json({
    data: payment
  });
}

async function rejectPayment(req, res) {
  const { reason } = req.body;
  const payment = await paymentService.rejectPayment({
    paymentId: req.params.id,
    adminUserId: req.user._id,
    reason
  });

  res.status(200).json({
    data: payment
  });
}

export {
  getPayments,
  getReceiptDownloadUrl,
  approvePayment,
  rejectPayment
};
