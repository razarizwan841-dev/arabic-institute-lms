// Require Verified Email Middleware (API_CONTRACT.md Conventions)
const AppError = require('../utils/AppError');

function requireVerifiedEmail(req, res, next) {
  if (!req.user) {
    return next(new AppError('UNAUTHENTICATED', 'Authentication required', 401));
  }

  if (!req.user.emailVerified) {
    return next(new AppError('EMAIL_NOT_VERIFIED', 'Email address has not been verified', 403));
  }

  next();
}

module.exports = requireVerifiedEmail;
