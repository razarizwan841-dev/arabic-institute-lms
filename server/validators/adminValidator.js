// Admin Input Validators using Zod (TECHNICAL_STANDARDS.md section 3)
import { z } from 'zod';
import { emailSchema } from './emailValidator.js';
import { CLASS_MODES, ADMISSION_INQUIRY_STATUS } from '../config/constants.js';

const updateStudentSchema = z.object({
  confirmedLevel: z.number().int().min(1).max(8).optional(),
  classMode: z.enum(Object.values(CLASS_MODES)).optional(),
  monthlyFee: z.number().nonnegative('Monthly fee cannot be negative').optional(),
  batchId: z.string().nullable().optional(),
  emailVerified: z.boolean().optional()
});

const lockStudentSchema = z.object({
  isLocked: z.boolean({ required_error: 'isLocked is required' })
});

const rejectPaymentSchema = z.object({
  reason: z.string({ required_error: 'Rejection reason is required' }).trim().min(1, 'Rejection reason cannot be empty')
});

const updateSettingsSchema = z.object({
  paymentMethods: z.array(z.any()).optional(),
  graceDays: z.number().int().nonnegative('Grace days cannot be negative').optional()
});

const createTeacherSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  email: emailSchema(),
  phone: z.string().optional(),
  specialization: z.string().optional(),
  teachingModes: z.array(z.enum(Object.values(CLASS_MODES))).optional(),
  monthlySalary: z.number().positive('Monthly salary must be positive').optional()
});

const updateTeacherSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80, 'Name must be at most 80 characters').optional(),
    email: emailSchema({ required: false }),
    phone: z.string().trim().min(7, 'Phone must be at least 7 characters').max(20, 'Phone must be at most 20 characters').optional(),
    specialization: z.string().trim().max(100, 'Specialization must be at most 100 characters').optional(),
    teachingModes: z.array(z.enum(Object.values(CLASS_MODES))).optional()
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field is required'
  });

const createPreRegisterSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  phone: z.string().trim().min(1, 'Phone is required'),
  email: emailSchema(),
  selectedLevel: z
    .number({ required_error: 'Selected level is required', invalid_type_error: 'Selected level must be a number' })
    .int('Selected level must be an integer')
    .min(1, 'Selected level must be between 1 and 8')
    .max(8, 'Selected level must be between 1 and 8'),
  batchId: z.string().optional(),
  turnstileToken: z.string().optional()
});

const createContactSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  email: emailSchema(),
  phone: z.string().trim().min(1, 'Phone is required'),
  subject: z.string().trim().min(1, 'Subject is required'),
  message: z.string().trim().min(1, 'Message cannot be empty'),
  turnstileToken: z.string().optional()
});

// --- SCH2: Class schedule (batch + 1-to-1) ---

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

function toMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

// PATCH /api/admin/batches/:id/schedule
const scheduleSchema = z
  .object({
    daysOfWeek: z
      .array(z.number().int().min(0, 'daysOfWeek values must be 0-6').max(6, 'daysOfWeek values must be 0-6'))
      .min(1, 'At least one day is required'),
    startTime: z.string().regex(TIME_REGEX, 'startTime must be HH:MM (24-hour)'),
    endTime: z.string().regex(TIME_REGEX, 'endTime must be HH:MM (24-hour)'),
    timezone: z.string().min(1, 'timezone cannot be empty').default('Asia/Karachi'),
    classMode: z.enum(Object.values(CLASS_MODES)).optional()
  })
  .refine((data) => toMinutes(data.endTime) > toMinutes(data.startTime), {
    message: 'endTime must be after startTime',
    path: ['endTime']
  });

const dateOnlyField = z
  .string()
  .regex(DATE_ONLY_REGEX, 'date must be YYYY-MM-DD')
  .refine((value) => !Number.isNaN(new Date(value).getTime()), 'date must be a valid calendar date');

// POST /api/admin/batches/:id/cancelled-dates
const addCancelledDateSchema = z.object({ date: dateOnlyField });

// POST /api/admin/batches/:id/substitutions
const addSubstitutionSchema = z.object({
  date: dateOnlyField,
  substituteTeacherId: z.string().regex(OBJECT_ID_REGEX, 'substituteTeacherId must be a valid id')
});

// PATCH /api/admin/batches/:id/name â€“ O2O-1 admin rename
const updateBatchNameSchema = z.object({
  name: z.string().trim().min(1, 'Name cannot be empty')
});

// PATCH /api/admin/batches/:id/assignment â€“ BT-S1 (teacher + students)
const updateBatchAssignmentSchema = z
  .object({
    teacherId: z.string().regex(OBJECT_ID_REGEX, 'teacherId must be a valid id').optional(),
    students: z.array(z.string().regex(OBJECT_ID_REGEX, 'Each student id must be valid')).optional()
  })
  .refine((value) => value.teacherId !== undefined || value.students !== undefined, {
    message: 'teacherId or students is required'
  });

// STEP TEACHER-STATUS – admin teacher active/suspended toggle (reauth required)
const teacherStatusSchema = z
  .object({
    accountStatus: z.enum(['active', 'suspended'])
  })
  .strict();

// GET /api/admin/admission-inquiries (query)
const listAdmissionInquiriesSchema = z.object({
  status: z.enum(Object.values(ADMISSION_INQUIRY_STATUS)).optional(),
  q: z
    .string()
    .trim()
    .max(100, 'q is too long')
    .optional()
    .transform((value) => (value ? value : undefined)),
  page: z.coerce.number().int().min(1, 'page must be >= 1').optional(),
  limit: z.coerce
    .number()
    .int()
    .min(1, 'limit must be >= 1')
    .optional()
    .transform((value) => (value === undefined ? undefined : Math.min(value, 50)))
});

export {
  updateStudentSchema,
  lockStudentSchema,
  rejectPaymentSchema,
  updateSettingsSchema,
  createTeacherSchema,
  updateTeacherSchema,
  createPreRegisterSchema,
  createContactSchema,
  scheduleSchema,
  addCancelledDateSchema,
  addSubstitutionSchema,
  updateBatchNameSchema,
  updateBatchAssignmentSchema,
  teacherStatusSchema,
  listAdmissionInquiriesSchema
};
