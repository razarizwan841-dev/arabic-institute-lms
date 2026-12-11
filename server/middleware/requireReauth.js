// Require Re-authentication Middleware (API_CONTRACT.md section 1 & AUTH_OTP_SPEC.md section 6)
const jwt = require('jsonwebtoken');
const AppError = require('../utils/AppError');

function requireReauth(req, res, next) {
  const reauthToken = req.headers['x-reauth'];

  if (!reauthToken) {
    return next(new AppError('REAUTH_REQUIRED', 'Re-authentication is required for this sensitive action', 403));
  }

  try {
    const decoded = jwt.verify(reauthToken, process.env.JWT_SECRET);

    if (!decoded || decoded.purpose !== 'reauth') {
      return next(new AppError('REAUTH_REQUIRED', 'Invalid re-authentication token', 403));
    }

    if (decoded.userId !== req.user._id.toString()) {
      return next(new AppError('REAUTH_REQUIRED', 'Re-authentication token does not match current user', 403));
    }

    next();
  } catch (error) {
    return next(new AppError('REAUTH_REQUIRED', 'Re-authentication token has expired or is invalid', 403));
  }
}

module.exports = requireReauth;
