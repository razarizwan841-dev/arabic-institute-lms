// salaryController.js – Teacher salary endpoints (API_CONTRACT.md §4)
// Responses follow TECHNICAL_STANDARDS.md error shape via AppError.

import { User, SalaryRecord } from '../../models/index.js';
import AppError from '../../utils/AppError.js';

/** ---------------------------------------------------------------
 * GET /salary – list salary records for the logged‑in teacher (paginated)
 * Query params: page (default 1), limit (default 20)
 * --------------------------------------------------------------- */
export const getSalary = async (req, res, next) => {
  try {
    const page  = Number(req.query.page)  || 1;
    const limit = Number(req.query.limit) || 20;
    const skip  = (page - 1) * limit;

    const [records, total] = await Promise.all([
      SalaryRecord.find({ teacherId: req.user._id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      SalaryRecord.countDocuments({ teacherId: req.user._id })
    ]);

    res.json({ data: records, meta: { page, limit, total } });
  } catch (err) {
    next(err);
  }
};

/** ---------------------------------------------------------------
 * GET /salary/:id/slip – retrieve a single salary slip for the teacher
 * --------------------------------------------------------------- */
export const getSalarySlip = async (req, res, next) => {
  try {
    const slip = await SalaryRecord.findOne({
      _id: req.params.id,
      teacherId: req.user._id
    }).lean();

    if (!slip) {
      return next(new AppError('NOT_FOUND', 'Salary record not found', 404));
    }

    res.json({ data: slip });
  } catch (err) {
    next(err);
  }
};

// GET /api/teacher/profile/salary – logged-in teacher's own salary profile
export const getMySalaryProfile = async (req, res, next) => {
  try {
    const teacher = await User.findById(req.user._id).select('+teacherProfile.monthlySalary');
    res.json({
      data: {
        monthlySalary: teacher?.teacherProfile?.monthlySalary ?? 0
      }
    });
  } catch (err) {
    next(err);
  }
};

