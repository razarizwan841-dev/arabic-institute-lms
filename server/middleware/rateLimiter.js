// Rate Limiting Middleware (TECHNICAL_STANDARDS.md & AUTH_OTP_SPEC.md)
const rateLimit = require('express-rate-limit');
const AppError = require('../utils/AppError');

// Global API limiter (FUNC-S1): 300 requests per 15 minutes per IP (har /api request)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, next) => {
    next(new AppError('RATE_LIMITED', 'Too many requests, please try again later', 429));
  }
});

// Strict limiter for uploads/presign routes (FUNC-S1): 30 requests per 15 minutes per IP
const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, next) => {
    next(new AppError('RATE_LIMITED', 'Too many upload requests, please try again later', 429));
  }
});

// IP limiter for OTP requests: 20 requests per hour per IP (AUTH_OTP_SPEC.md section 2)
const otpIpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, next) => {
    next(new AppError('RATE_LIMITED', 'Too many OTP requests from this IP address, please try again later', 429));
  }
});

// General auth endpoints limiter (e.g. 100 requests per 15 minutes)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, next) => {
    next(new AppError('RATE_LIMITED', 'Too many requests, please try again later', 429));
  }
});

// Public endpoints limiter (M5b Public-site backend): 10 requests per minute per IP
const publicLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, next) => {
    next(new AppError('RATE_LIMITED', 'Too many public requests from this IP address, please try again later', 429));
  }
});

module.exports = {
  apiLimiter,
  uploadLimiter,
  otpIpLimiter,
  authLimiter,
  publicLimiter
};
