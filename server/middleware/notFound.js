// 404 Not Found Handler (TECHNICAL_STANDARDS.md section 3)
const AppError = require('../utils/AppError');

function notFound(req, res, next) {
  next(new AppError('NOT_FOUND', `Cannot ${req.method} ${req.originalUrl}`, 404));
}

module.exports = notFound;
