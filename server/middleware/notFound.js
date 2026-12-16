// 404 Not Found Handler (TECHNICAL_STANDARDS.md section 3)
import AppError from '../utils/AppError.js';

function notFound(req, res, next) {
  next(new AppError('NOT_FOUND', `Cannot ${req.method} ${req.originalUrl}`, 404));
}

export default notFound;
