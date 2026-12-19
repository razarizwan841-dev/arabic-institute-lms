// Admin AdmissionInquiry Controller (M5b Public-site backend – Admin status workflow)
import AdmissionInquiry from '../../models/AdmissionInquiry.js';
import { ADMISSION_INQUIRY_STATUS } from '../../config/constants.js';
import AppError from '../../utils/AppError.js';

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function listAdmissionInquiries(req, res) {
  const rawPage = parseInt(req.query.page, 10);
  const rawLimit = parseInt(req.query.limit, 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), 50) : 20;
  const skip = (page - 1) * limit;

  const filter = {};
  if (req.query.status) {
    filter.status = req.query.status;
  }

  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (q) {
    const safe = escapeRegex(q);
    const rx = new RegExp(safe, 'i');
    filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
  }

  const [inquiries, total, grouped] = await Promise.all([
    AdmissionInquiry.find(filter)
      .populate('batchId', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    AdmissionInquiry.countDocuments(filter),
    AdmissionInquiry.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }])
  ]);

  const counts = { all: 0, new: 0, contacted: 0, enrolled: 0, dropped: 0 };
  for (const row of grouped) {
    if (row && typeof row._id === 'string' && Object.prototype.hasOwnProperty.call(counts, row._id)) {
      counts[row._id] = row.count;
      counts.all += row.count;
    }
  }

  res.status(200).json({
    data: inquiries,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    },
    counts
  });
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

export {
  listAdmissionInquiries,
  updateAdmissionInquiryStatus
};
