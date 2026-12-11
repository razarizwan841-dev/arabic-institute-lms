// Founder Input Validators using Zod (TECHNICAL_STANDARDS.md section 3)
const { z } = require('zod');
const { emailSchema } = require('./emailValidator');

const monthlySalarySchema = z.number({
  required_error: 'Monthly salary is required',
  invalid_type_error: 'Monthly salary must be a number'
}).positive('Monthly salary must be positive');

const optionalMonthlySalarySchema = monthlySalarySchema.optional();

const createStaffSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  email: emailSchema(),
  phone: z.string().optional()
});

const createFounderTeacherSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  email: emailSchema(),
  phone: z.string().optional(),
  specialization: z.string().optional(),
  teachingModes: z.array(z.enum(['one_to_one', 'group'])).optional(),
  monthlySalary: optionalMonthlySalarySchema
});

const setTeacherSalarySchema = z.object({
  monthlySalary: monthlySalarySchema
});

const generatePayrollSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Month must be in YYYY-MM format')
});

const updatePayrollSchema = z.object({
  deduction: z.number().nonnegative('Deduction cannot be negative').optional(),
  deductionReason: z.string().optional()
});

module.exports = {
  createStaffSchema,
  createFounderTeacherSchema,
  setTeacherSalarySchema,
  generatePayrollSchema,
  updatePayrollSchema
};
