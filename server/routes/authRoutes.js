// Authentication Routes (API_CONTRACT.md section 1 & AUTH_OTP_SPEC.md)
const express = require('express');
const authController = require('../controllers/authController');
const validate = require('../middleware/validate');
const requireAuth = require('../middleware/requireAuth');
const requireRole = require('../middleware/requireRole');
const { otpIpLimiter, authLimiter } = require('../middleware/rateLimiter');
const asyncHandler = require('../utils/asyncHandler');
const { ROLES } = require('../config/constants');
const {
  requestOtpSchema,
  verifyOtpSchema,
  signupCompleteSchema,
  adminVerifyTotpSchema,
  changeEmailRequestSchema,
  changeEmailVerifySchema,
  reauthVerifySchema,
  enable2faSchema
} = require('../validators/authValidator');

const router = express.Router();

// 1. Student Signup flow
router.post(
  '/signup/request-otp',
  otpIpLimiter,
  validate(requestOtpSchema),
  asyncHandler(authController.requestSignupOtp)
);

router.post(
  '/signup/verify-otp',
  authLimiter,
  validate(verifyOtpSchema),
  asyncHandler(authController.verifySignupOtp)
);

router.post(
  '/signup/complete',
  authLimiter,
  validate(signupCompleteSchema),
  asyncHandler(authController.completeSignup)
);

// 2. Login flow
router.post(
  '/login/request-otp',
  otpIpLimiter,
  validate(requestOtpSchema),
  asyncHandler(authController.requestLoginOtp)
);

router.post(
  '/login/verify-otp',
  authLimiter,
  validate(verifyOtpSchema),
  asyncHandler(authController.verifyLoginOtp)
);

// 3. Admin / Founder 2FA TOTP completion
router.post(
  '/admin/verify-totp',
  authLimiter,
  validate(adminVerifyTotpSchema),
  asyncHandler(authController.adminVerifyTotp)
);

// 4. Session & profile management
router.post('/logout', requireAuth, asyncHandler(authController.logout));
router.get('/me', requireAuth, asyncHandler(authController.getMe));

// 5. Change email flow (Student)
router.post(
  '/change-email/request-otp',
  requireAuth,
  requireRole(ROLES.STUDENT),
  validate(changeEmailRequestSchema),
  asyncHandler(authController.requestChangeEmailOtp)
);

router.post(
  '/change-email/verify-otp',
  requireAuth,
  requireRole(ROLES.STUDENT),
  validate(changeEmailVerifySchema),
  asyncHandler(authController.verifyChangeEmailOtp)
);

// 6. Sensitive actions re-authentication
router.post(
  '/reauth/request-otp',
  requireAuth,
  asyncHandler(authController.requestReauthOtp)
);

router.post(
  '/reauth/verify-otp',
  requireAuth,
  validate(reauthVerifySchema),
  asyncHandler(authController.verifyReauthOtp)
);

// 7. Active devices / sessions management
router.get('/sessions', requireAuth, asyncHandler(authController.getSessions));
router.delete('/sessions/:sessionId', requireAuth, asyncHandler(authController.revokeRemoteSession));

// 8. 2FA Setup & Enable (Admin & Founder)
router.post(
  '/2fa/setup',
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.FOUNDER),
  asyncHandler(authController.setup2fa)
);

router.post(
  '/2fa/enable',
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.FOUNDER),
  validate(enable2faSchema),
  asyncHandler(authController.enable2fa)
);

module.exports = router;
