// Rate Limiting Middleware (TECHNICAL_STANDARDS.md & AUTH_OTP_SPEC.md)
import rateLimit from 'express-rate-limit';
import AppError from '../utils/AppError.js';

function setRetryAfter(req, res) {
  try {
    const reset = req.rateLimit && req.rateLimit.resetTime;
    if (reset) {
      const sec = Math.max(1, Math.ceil((new Date(reset).getTime() - Date.now()) / 1000));
      res.set('Retry-After', String(sec));
      return sec;
    }
  } catch (_) {}
  res.set('Retry-After', '60');
  return 60;
}

function limitHandler(message) {
  return (req, res, next) => {
    setRetryAfter(req, res);
    next(new AppError('RATE_LIMITED', message, 429));
  };
}

// Simple in-memory window limiter (per-process). Keyed by custom keyFn.
function makeWindowLimiter({ windowMs, max, keyFn, message }) {
  const hits = new Map(); // key -> { count, resetAt }
  return (req, res, next) => {
    const now = Date.now();
    const key = keyFn(req);
    if (!key) return next();
    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    // lazy cleanup occasionally
    if (hits.size > 5000) {
      for (const [k, v] of hits) { if (v.resetAt <= now) hits.delete(k); }
    }
    const remaining = Math.max(0, max - entry.count);
    req.rateLimit = { limit: max, current: entry.count, remaining, resetTime: new Date(entry.resetAt) };
    if (entry.count > max) {
      const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.set('Retry-After', String(retryAfter));
      return next(new AppError('RATE_LIMITED', message, 429));
    }
    next();
  };
}

const ipKey = (req) => req.ip || req.connection?.remoteAddress || 'unknown';
const emailKey = (req) => String((req.body && req.body.email) || '').toLowerCase().trim();
const userKey = (req) => String((req.user && (req.user._id || req.user.id)) || 'anon');

// Global API limiter (FUNC-S1): 300 requests / 15 min per IP
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  handler: limitHandler('Too many requests, please try again later')
});

// Strict limiter for uploads/presign routes: 30 / 15 min per IP
const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: limitHandler('Too many upload requests, please try again later')
});

// OTP request IP limiter (separate counter): 10 per hour per IP
const otpIpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => ipKey(req),
  handler: limitHandler('Too many OTP requests from this IP address, please try again later')
});

// OTP request per-email limiter: 3 per hour (separate counter)
const otpEmailLimiter = makeWindowLimiter({
  windowMs: 60 * 60 * 1000,
  max: 3,
  keyFn: (req) => `otp-email:${emailKey(req)}`,
  message: 'Too many OTP requests for this email, please try again later'
});

// General auth endpoints limiter
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  handler: limitHandler('Too many requests, please try again later')
});

// Login verify limiter: 10/15min per IP+email
const loginVerifyLimiter = makeWindowLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyFn: (req) => `login-verify:${ipKey(req)}:${emailKey(req)}`,
  message: 'Too many login attempts, please try again later'
});

// Reauth / change-email request-otp: 5/15min per user+IP
const sensitiveOtpRequestLimiter = makeWindowLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  keyFn: (req) => `sensitive-otp:${userKey(req)}:${ipKey(req)}`,
  message: 'Too many requests, please try again later'
});

// Public GET limiter: 120/min per IP
const publicGetLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  handler: limitHandler('Too many public requests from this IP address, please try again later')
});

// Public form limiter (IP): 10/min per IP
const publicFormIpLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: limitHandler('Too many public requests from this IP address, please try again later')
});

// Public form limiter (email): 10/min per email
const publicFormEmailLimiter = makeWindowLimiter({
  windowMs: 60 * 1000,
  max: 10,
  keyFn: (req) => `public-form-email:${emailKey(req)}`,
  message: 'Too many requests for this email, please try again later'
});

// Legacy name (kept for imports)
const publicLimiter = publicFormIpLimiter;

// Fees: per-user (not per-IP) limits
const voucherRequestLimiter = makeWindowLimiter({
  windowMs: 60 * 60 * 1000,
  max: 3,
  keyFn: (req) => `voucher-user:${String((req.user && (req.user._id||req.user.id)) || req.ip)}`,
  message: 'Too many voucher requests, please try again later'
});
const receiptUploadUserLimiter = makeWindowLimiter({
  windowMs: 60 * 60 * 1000,
  max: 5,
  keyFn: (req) => `receipt-user:${String((req.user && (req.user._id||req.user.id)) || req.ip)}`,
  message: 'Too many receipt uploads, please try again later'
});

export {
  apiLimiter,
  uploadLimiter,
  otpIpLimiter,
  otpEmailLimiter,
  authLimiter,
  loginVerifyLimiter,
  sensitiveOtpRequestLimiter,
  publicGetLimiter,
  publicFormIpLimiter,
  publicFormEmailLimiter,
  publicLimiter,
  voucherRequestLimiter,
  receiptUploadUserLimiter
};
