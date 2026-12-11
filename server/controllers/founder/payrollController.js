// Founder Payroll Controller (M5a) – API_CONTRACT.md section 7 & WORKFLOW.md section 6
const { User, SalaryRecord } = require('../../models');
const { ROLES, SALARY_STATUS } = require('../../config/constants');
const { getPagination, formatPaginatedResponse } = require('../../utils/pagination');
const notificationService = require('../../services/notificationService');
const AppError = require('../../utils/AppError');

// POST /api/founder/payroll/generate – create SalaryRecord (unpaid) for every teacher with a monthlySalary (X-Reauth protected)
async function generatePayroll(req, res) {
  const { month } = req.body;

  const teachers = await User.find({ role: ROLES.TEACHER })
    .select('name email teacherProfile.specialization teacherProfile.teachingModes teacherProfile.monthlySalary')
    .lean();

  const createdSalaryRecords = [];
  for (const teacher of teachers) {
    const monthlySalary = Number(teacher.teacherProfile?.monthlySalary) || 0;
    if (monthlySalary <= 0) {
      continue;
    }

    const existingRecord = await SalaryRecord.findOne({ teacherId: teacher._id, month });
    if (existingRecord) {
      throw new AppError('CONFLICT', 'Salary record already exists for this teacher and month', 409);
    }

    const salaryRecord = await SalaryRecord.create({
      teacherId: teacher._id,
      month,
      baseAmount: monthlySalary,
      deduction: 0,
      netAmount: monthlySalary,
      status: SALARY_STATUS.UNPAID
    });
    createdSalaryRecords.push(salaryRecord);
  }

  res.status(201).json({
    data: {
      month,
      created: createdSalaryRecords.length
    }
  });
}

// GET /api/founder/payroll?month=YYYY-MM – list salary records of the month
async function getPayroll(req, res) {
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (req.query.month) {
    filter.month = req.query.month;
  }

  const [items, total] = await Promise.all([
    SalaryRecord.find(filter)
      .populate('teacherId', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    SalaryRecord.countDocuments(filter)
  ]);

  res.status(200).json(formatPaginatedResponse(items, total, page, limit));
}

// PATCH /api/founder/payroll/:id – set deduction (reason required when deduction > 0), recompute netAmount
async function updatePayroll(req, res) {
  const salaryRecord = await SalaryRecord.findById(req.params.id);
  if (!salaryRecord) {
    throw new AppError('NOT_FOUND', 'Salary record not found', 404);
  }

  const { deduction, deductionReason } = req.body;

  if (deduction !== undefined) {
    if (Number(deduction) < 0) {
      throw new AppError('VALIDATION', 'Deduction cannot be negative', 400, [
        { field: 'deduction', message: 'Deduction cannot be negative' }
      ]);
    }
    if (Number(deduction) > salaryRecord.baseAmount) {
      throw new AppError('VALIDATION', 'Deduction cannot be greater than the base salary', 400, [
        { field: 'deduction', message: 'Deduction cannot be greater than the base salary' }
      ]);
    }
    if (Number(deduction) > 0 && (!deductionReason || String(deductionReason).trim() === '')) {
      throw new AppError('VALIDATION', 'Deduction reason is required when deduction is greater than zero', 400, [
        { field: 'deductionReason', message: 'Deduction reason is required when deduction is greater than zero' }
      ]);
    }

    salaryRecord.deduction = Number(deduction);
    salaryRecord.deductionReason = Number(deduction) > 0 ? String(deductionReason).trim() : null;
  }

  salaryRecord.netAmount = salaryRecord.baseAmount - (Number(salaryRecord.deduction) || 0);
  await salaryRecord.save();

  res.status(200).json({
    data: salaryRecord
  });
}

// POST /api/founder/payroll/:id/pay – mark salary as paid
async function markPaid(req, res) {
  const salaryRecord = await SalaryRecord.findById(req.params.id);
  if (!salaryRecord) {
    throw new AppError('NOT_FOUND', 'Salary record not found', 404);
  }

  salaryRecord.status = SALARY_STATUS.PAID;
  salaryRecord.paidAt = new Date();
  salaryRecord.paidBy = req.user._id;
  await salaryRecord.save();

  try {
    await notificationService.createNotification({
      userId: salaryRecord.teacherId,
      title: 'Salary Marked Paid',
      message: `Your salary for ${salaryRecord.month} has been marked as paid.`,
      type: 'account',
      link: '/teacher/salary'
    });
  } catch (error) {
    console.error('[PAYROLL NOTIFICATION ERROR]', error);
  }

  res.status(200).json({
    data: salaryRecord
  });
}

// PATCH /api/founder/teachers/:id/salary – set teacher monthly salary (X-Reauth protected)
async function setTeacherSalary(req, res) {
  const teacher = await User.findById(req.params.id);
  if (!teacher || teacher.role !== ROLES.TEACHER) {
    throw new AppError('NOT_FOUND', 'Teacher not found', 404);
  }

  teacher.teacherProfile = teacher.teacherProfile || {};
  teacher.teacherProfile.monthlySalary = req.body.monthlySalary;
  await teacher.save();

  res.status(200).json({
    data: {
      id: teacher._id,
      monthlySalary: teacher.teacherProfile ? teacher.teacherProfile.monthlySalary : 0
    }
  });
}

module.exports = {
  generatePayroll,
  getPayroll,
  updatePayroll,
  markPaid,
  setTeacherSalary
};
