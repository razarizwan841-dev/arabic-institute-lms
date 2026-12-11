// Notification Validators using Zod (TECHNICAL_STANDARDS.md section 3)
const { z } = require('zod');

const sendNotificationSchema = z.object({
  target: z.object({
    type: z.enum(['student', 'batch', 'teacher', 'all'], {
      required_error: 'Target type is required',
      invalid_type_error: 'Target type must be one of student, batch, teacher, or all',
    }),
    studentId: z.string().optional(),
    batchId: z.string().optional(),
    teacherId: z.string().optional(),
  }),
  title: z.string().trim().min(1, 'Title is required').max(100, 'Title must be at most 100 characters'),
  message: z.string().trim().min(1, 'Message is required').max(1000, 'Message must be at most 1000 characters'),
});

module.exports = { sendNotificationSchema };
