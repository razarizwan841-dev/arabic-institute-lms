// Request Validation Middleware using Zod (TECHNICAL_STANDARDS.md section 3)
const AppError = require('../utils/AppError');

function validate(schema, source = 'body') {
  return (req, res, next) => {
    try {
      const parsed = schema.safeParse(req[source]);
      if (!parsed.success) {
        const details = parsed.error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message
        }));

        const primaryMessage = details.length > 0 ? details[0].message : 'Validation failed';
        return next(new AppError('VALIDATION', primaryMessage, 400, details));
      }

      // Replace source with sanitized/parsed data
      req[source] = parsed.data;
      next();
    } catch (error) {
      next(error);
    }
  };
}

module.exports = validate;
