// Centralized Error Handler (TECHNICAL_STANDARDS.md section 3)

function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let code = err.code || 'INTERNAL';
  let message = err.message || 'An unexpected error occurred';
  let details = err.details || undefined;
  const requestId = req.id || 'unknown';

  // Handle Mongoose CastError (e.g. invalid ObjectId)
  if (err.name === 'CastError') {
    status = 400;
    code = 'VALIDATION';
    message = `Invalid format for field '${err.path}'`;
    details = [{ field: err.path, message: `Invalid format for ${err.path}` }];
  }

  // Handle Mongoose ValidationError
  if (err.name === 'ValidationError') {
    status = 400;
    code = 'VALIDATION';
    message = 'Validation failed';
    details = Object.keys(err.errors || {}).map((key) => ({
      field: key,
      message: err.errors[key].message
    }));
  }

  // Handle Mongoose duplicate key error (code 11000)
  if (err.code === 11000) {
    status = 409;
    code = 'CONFLICT';
    const field = Object.keys(err.keyValue || {})[0] || 'record';
    message = `A record with this ${field} already exists`;
    details = undefined;
  }

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError') {
    status = 401;
    code = 'UNAUTHENTICATED';
    message = 'Invalid authentication token';
  } else if (err.name === 'TokenExpiredError') {
    status = 401;
    code = 'UNAUTHENTICATED';
    message = 'Authentication token has expired';
  }

  const errorResponse = {
    error: {
      code,
      message,
      requestId
    }
  };

  if (details && Array.isArray(details) && details.length > 0) {
    errorResponse.error.details = details;
  }

  // Log server errors in non-production
  if (process.env.NODE_ENV !== 'production' && status >= 500) {
    console.error(`[ERROR ${requestId}]`, err);
  }

  // In production, never return stack trace
  res.status(status).json(errorResponse);
}

module.exports = errorHandler;
