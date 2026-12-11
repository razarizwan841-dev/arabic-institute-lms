// Role-based Access Control Middleware (API_CONTRACT.md section 1 & TECHNICAL_STANDARDS.md)
const AppError = require('../utils/AppError');
const { ROLES } = require('../config/constants');

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return next(new AppError('UNAUTHENTICATED', 'Authentication required', 401));
    }

    const userRole = req.user.role;

    // Direct match
    if (allowedRoles.includes(userRole)) {
      return next();
    }

    // Role hierarchy rule: Founder can access all Admin routes (API_CONTRACT.md Conventions)
    if (userRole === ROLES.FOUNDER && allowedRoles.includes(ROLES.ADMIN)) {
      return next();
    }

    return next(new AppError('FORBIDDEN', 'You do not have permission to access this resource', 403));
  };
}

module.exports = requireRole;
