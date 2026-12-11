// Teacher Query Validators using Zod (C4)
// Used by GET /api/teacher/students and GET /api/teacher/batches.
const { z } = require('zod');

const teacherListQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .max(100, 'Search query must be at most 100 characters')
    .optional(),
  page: z.coerce
    .number()
    .int('Page must be an integer')
    .min(1, 'Page must be at least 1')
    .default(1),
  limit: z.coerce
    .number()
    .int('Limit must be an integer')
    .min(1, 'Limit must be at least 1')
    .max(100, 'Limit cannot exceed 100')
    .default(20)
});

module.exports = {
  teacherListQuerySchema
};
