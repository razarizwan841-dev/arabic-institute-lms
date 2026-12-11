// Fee Lock Check Middleware (API_CONTRACT.md section 3 & WORKFLOW.md section 0)
const { isStudentLocked } = require('../services/lockService');
const AppError = require('../utils/AppError');
const { ROLES } = require('../config/constants');

async function checkLock(req, res, next) {
  try {
    if (!req.user || req.user.role !== ROLES.STUDENT) {
      return next();
    }

    const { isLocked, reason } = await isStudentLocked(req.user._id);

    if (isLocked) {
      return next(
        new AppError('LOCKED', 'Access locked due to overdue fee payment', 403, [
          { reason: reason || 'FEE_OVERDUE' }
        ])
      );
    }

    next();
  } catch (error) {
    next(error);
  }
}

module.exports = checkLock;
