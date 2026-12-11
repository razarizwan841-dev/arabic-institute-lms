// Student Input Validators using Zod (TECHNICAL_STANDARDS.md section 3)
const { z } = require('zod');

const voucherRequestSchema = z.object({
  forMonth: z.string().regex(/^\d{4}-\d{2}$/, 'Month format must be YYYY-MM').optional()
});

const receiptUploadSchema = z.object({
  forMonth: z.string().regex(/^\d{4}-\d{2}$/, 'Month format must be YYYY-MM').optional(),
  voucherNo: z.string().trim().optional(),
  amount: z.coerce.number().positive('Amount must be positive').optional(),
  method: z.string().trim().optional(),
  transactionId: z.string().trim().optional(),
  paidAt: z
    .string()
    .refine((value) => {
      if (!value) {
        return true;
      }
      const parsed = new Date(value);
      if (Number.isNaN(parsed.getTime())) {
        return false;
      }
      const now = new Date();
      const endOfDayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
      return parsed.getTime() <= endOfDayUtc.getTime();
    }, 'Payment date future mein nahi ho sakti')
    .refine((value) => {
      if (!value) {
        return true;
      }
      const parsed = new Date(value);
      const now = new Date();
      const cutoff = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      const cutoffStartOfDayUtc = new Date(Date.UTC(cutoff.getUTCFullYear(), cutoff.getUTCMonth(), cutoff.getUTCDate(), 0, 0, 0, 0));
      if (Number.isNaN(parsed.getTime())) {
        return true;
      }
      return parsed.getTime() >= cutoffStartOfDayUtc.getTime();
    }, 'Payment date 90 din se purani nahi ho sakti')
    .optional()
});

const submitReviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5).optional(),
  comment: z.string().trim().min(1, 'Comment is required')
});

module.exports = {
  voucherRequestSchema,
  receiptUploadSchema,
  submitReviewSchema
};
