// Admin AdmissionInquiry Controller (M5b Public-site backend – Admin status workflow)
const AdmissionInquiry = require('../../models/AdmissionInquiry');
const { ADMISSION_INQUIRY_STATUS } = require('../../config/constants');
const { getPagination, formatPaginatedResponse } = require('../../utils/pagination');
const AppError = require('../../utils/AppError');

async function listAdmissionInquiries(req, res) {
  const { page, limit, skip } = getPagination(req.query);
  const filter = req.query.status ? { status: req.query.status } : {};
  const inquiries = await AdmissionInquiry.find(filter)
    .populate('batchId', 'name')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);
  const total = await AdmissionInquiry.countDocuments(filter);
  res.status(200).json(formatPaginatedResponse(inquiries, total, page, limit));
}

async function updateAdmissionInquiryStatus(req, res) {
  const { status } = req.body;
  if (!status || !Object.values(ADMISSION_INQUIRY_STATUS).includes(status)) {
    throw new AppError('VALIDATION', 'Invalid admission inquiry status', 400, [
      { field: 'status', message: 'Must be new, contacted, enrolled or dropped' }
    ]);
  }

  const inquiry = await AdmissionInquiry.findByIdAndUpdate(req.params.id, { status }, { new: true });
  if (!inquiry) {
    throw new AppError('NOT_FOUND', 'Admission inquiry not found', 404);
  }
  res.status(200).json({ data: inquiry });
}

module.exports = {
  listAdmissionInquiries,
  updateAdmissionInquiryStatus
};