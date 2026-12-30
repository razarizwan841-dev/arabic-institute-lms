// Auth Controller (API_CONTRACT.md section 1 & AUTH_OTP_SPEC.md)
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { User, PendingSignup, Notification } from '../models/index.js';
import * as otpService from '../services/otpService.js';
import * as sessionService from '../services/sessionService.js';
import * as totpService from '../services/totpService.js';
import * as mailService from '../services/mailService.js';
import * as turnstileService from '../services/turnstileService.js';
import AppError from '../utils/AppError.js';
import { ROLES, ACCOUNT_STATUS, OTP_PURPOSES, DEFAULTS } from '../config/constants.js';

// POST /api/auth/signup/request-otp
async function requestSignupOtp(req, res) {
  const { email } = req.body;
  const ip = req.ip;

  // 2. Block if email already belongs to ANY existing user (any role).
  // Public signup must never create or mutate a non-student account.
  const normalizedEmail = email.toLowerCase().trim();
  const existingUser = await User.findOne({ email: normalizedEmail }).select('_id').lean();
  if (existingUser) {
    throw new AppError('ACCOUNT_EXISTS', 'email already registered', 409);
  }

  // 3. Request OTP
  const { plainCode, cooldownSeconds } = await otpService.requestOtp({
    email,
    purpose: OTP_PURPOSES.SIGNUP,
    ip
  });

  // 4. Send email
  await mailService.sendOtpMail({
    to: email,
    code: plainCode,
    purpose: OTP_PURPOSES.SIGNUP,
    lang: 'ur'
  });

  res.status(200).json({
    data: {
      message: 'Verification code sent if eligible',
      cooldownSeconds
    }
  });
}

// POST /api/auth/signup/verify-otp
async function verifySignupOtp(req, res) {
  const { email, code } = req.body;

  // 1. Verify OTP
  await otpService.verifyOtp({
    email,
    purpose: OTP_PURPOSES.SIGNUP,
    code
  });

  // 2. Block if email already belongs to ANY existing user (any role)
  const normalizedEmail = email.toLowerCase().trim();
  const existingUser = await User.findOne({ email: normalizedEmail }).select('_id').lean();
  if (existingUser) {
    throw new AppError('ACCOUNT_EXISTS', 'email already registered', 409);
  }

  // 3. Create PendingSignup token (30 min TTL)
  const signupToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(signupToken).digest('hex');
  const expiresAt = new Date(Date.now() + DEFAULTS.SIGNUP_TOKEN_TTL_MINUTES * 60 * 1000);

  // Invalidate previous pending signups for this email
  await PendingSignup.deleteMany({ email: email.toLowerCase().trim() });

  await PendingSignup.create({
    email: email.toLowerCase().trim(),
    tokenHash,
    verifiedAt: new Date(),
    expiresAt
  });

  res.status(200).json({
    data: {
      signupToken,
      email: email.toLowerCase().trim()
    }
  });
}

// POST /api/auth/signup/complete
async function completeSignup(req, res) {
  const {
    signupToken,
    name,
    phone,
    country,
    timezone,
    preferredLanguage,
    requestedLevel,
    classMode,
    gender
  } = req.body;

  // 1. Verify signupToken
  const tokenHash = crypto.createHash('sha256').update(signupToken).digest('hex');
  const pendingSignup = await PendingSignup.findOne({
    tokenHash,
    expiresAt: { $gt: new Date() }
  });

  if (!pendingSignup) {
    throw new AppError('SIGNUP_EXPIRED', 'Signup session has expired or is invalid, please start over', 400);
  }

  const email = pendingSignup.email;

  // 2. Ensure email does not already exist (any role). Never mutate/upgrade roles.
  const existingUser = await User.findOne({ email }).select('_id role').lean();
  if (existingUser) {
    await PendingSignup.deleteOne({ _id: pendingSignup._id });
    throw new AppError('ACCOUNT_EXISTS', 'email already registered', 409);
  }

  // 3. Create student user (role is server-controlled; never from request body)
  const user = await User.create({
    email,
    role: ROLES.STUDENT,
    name,
    phone,
    country: country || 'Pakistan',
    timezone: timezone || 'Asia/Karachi',
    preferredLanguage: preferredLanguage || 'ur',
    requestedLevel,
    classMode,
    gender,
    accountStatus: ACCOUNT_STATUS.ACTIVE,
    emailVerified: true,
    isLocked: true // Locked until level confirmed and fee paid
  });

  // 4. Delete pending signup
  await PendingSignup.deleteOne({ _id: pendingSignup._id });

  // 5. Notify admin of new student registration
  try {
    const admins = await User.find({ role: { $in: [ROLES.ADMIN, ROLES.FOUNDER] } }).select('_id');
    const notifications = admins.map((adm) => ({
      userId: adm._id,
      title: 'New Student Registered',
      message: `${name} has registered for Level ${requestedLevel}`,
      type: 'account'
    }));
    if (notifications.length > 0) {
      await Notification.insertMany(notifications);
    }
  } catch (err) {
    console.error('[NOTIFICATION ERROR]', err);
  }

  // 6. Create session
  const { token } = await sessionService.createSession({
    userId: user._id,
    role: user.role,
    userAgent: req.headers['user-agent'],
    ip: req.ip
  });

  // Set httpOnly cookie
  res.cookie('token', token, sessionService.getCookieOptions(user.role));

  res.status(201).json({
    data: {
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        role: user.role,
        isLocked: user.isLocked,
        requestedLevel: user.requestedLevel,
        confirmedLevel: user.confirmedLevel,
        preferredLanguage: user.preferredLanguage
      }
    }
  });
}

// POST /api/auth/login/request-otp
async function requestLoginOtp(req, res) {
  const { email } = req.body;
  const ip = req.ip;

  const normalizedEmail = email.toLowerCase().trim();

  // 2. Always return the exact same generic message (Enumeration Protection)
  const defaultResponse = {
    data: {
      message: 'If an account exists with this email, a verification code has been sent',
      cooldownSeconds: DEFAULTS.OTP_RESEND_COOLDOWN_SECONDS
    }
  };

  // 3. Lookup user
  const user = await User.findOne({ email: normalizedEmail });
  if (!user || user.accountStatus !== ACCOUNT_STATUS.ACTIVE) {
    return res.status(200).json(defaultResponse);
  }

  // 4. Generate & store OTP
  try {
    const { plainCode, cooldownSeconds } = await otpService.requestOtp({
      email: normalizedEmail,
      purpose: OTP_PURPOSES.LOGIN,
      ip
    });

    // 5. Send OTP email
    await mailService.sendOtpMail({
      to: normalizedEmail,
      code: plainCode,
      purpose: OTP_PURPOSES.LOGIN,
      lang: user.preferredLanguage || 'ur'
    });

    return res.status(200).json({
      data: {
        message: 'If an account exists with this email, a verification code has been sent',
        cooldownSeconds
      }
    });
  } catch (error) {
    // If cooldown or limit reached, let error pass to errorHandler
    if (error instanceof AppError) {
      throw error;
    }
    console.error('[LOGIN OTP ERROR]', error);
    return res.status(200).json(defaultResponse);
  }
}

// POST /api/auth/login/verify-otp
async function verifyLoginOtp(req, res) {
  const { email, code } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  // 1. Verify OTP code
  await otpService.verifyOtp({
    email: normalizedEmail,
    purpose: OTP_PURPOSES.LOGIN,
    code
  });

  // 2. Find user
  const user = await User.findOne({ email: normalizedEmail });
  if (!user) {
    throw new AppError('UNAUTHENTICATED', 'No account found with this email', 401);
  }

  // 3. Check account status
  if (user.accountStatus === ACCOUNT_STATUS.SUSPENDED) {
    throw new AppError('ACCOUNT_SUSPENDED', 'Your account has been suspended', 403);
  }
  if (user.accountStatus === ACCOUNT_STATUS.DEACTIVATED) {
    throw new AppError('ACCOUNT_DEACTIVATED', 'Your account has been deactivated', 403);
  }

  // 4. Admin and Founder require 2FA TOTP (AUTH_OTP_SPEC.md section 4)
  if (user.role === ROLES.ADMIN || user.role === ROLES.FOUNDER) {
    // Generate short-lived challenge token (5 minutes)
    const challengeToken = jwt.sign(
      {
        userId: user._id.toString(),
        email: user.email,
        role: user.role,
        purpose: 'totp_challenge'
      },
      process.env.JWT_SECRET,
      { expiresIn: '5m' }
    );

    return res.status(200).json({
      data: {
        twoFactorRequired: true,
        challengeToken
      }
    });
  }

  // 5. Student Single-Active-Session Rule: revoke older sessions (AUTH_OTP_SPEC.md section 4 & 5)
  if (user.role === ROLES.STUDENT) {
    await sessionService.revokeAllUserSessions(user._id, 'session_replaced');
  }

  // 6. Create session
  const { token } = await sessionService.createSession({
    userId: user._id,
    role: user.role,
    userAgent: req.headers['user-agent'],
    ip: req.ip
  });

  // Set httpOnly cookie
  res.cookie('token', token, sessionService.getCookieOptions(user.role));

  res.status(200).json({
    data: {
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        role: user.role,
        isLocked: user.isLocked,
        confirmedLevel: user.confirmedLevel,
        preferredLanguage: user.preferredLanguage
      }
    }
  });
}

// POST /api/auth/admin/verify-totp
async function adminVerifyTotp(req, res) {
  const { challengeToken, code, recoveryCode } = req.body;

  // 1. Verify challenge token
  let decoded;
  try {
    decoded = jwt.verify(challengeToken, process.env.JWT_SECRET);
  } catch (err) {
    throw new AppError('UNAUTHENTICATED', 'Challenge token expired or invalid, please log in again', 401);
  }

  if (!decoded || decoded.purpose !== 'totp_challenge') {
    throw new AppError('UNAUTHENTICATED', 'Invalid challenge token', 401);
  }

  // 2. Find staff user with TOTP credentials
  const user = await User.findById(decoded.userId).select('+totpSecret +recoveryCodes');
  if (!user || (user.role !== ROLES.ADMIN && user.role !== ROLES.FOUNDER)) {
    throw new AppError('UNAUTHENTICATED', 'Staff user not found', 401);
  }

  // 3. Verify TOTP or Recovery Code
  if (code) {
    if (!user.totpSecret) {
      throw new AppError('TWO_FACTOR_REQUIRED', 'TOTP 2FA is not set up on this account', 401);
    }
    const decryptedSecret = totpService.decryptTotpSecret(user.totpSecret);
    const isValid = totpService.verifyTotpToken(code, decryptedSecret);
    if (!isValid) {
      throw new AppError('OTP_INVALID', 'Invalid TOTP code', 400, [
        { field: 'code', message: 'Invalid 6-digit authenticator code' }
      ]);
    }
  } else if (recoveryCode) {
    const { isValid, index } = totpService.verifyRecoveryCode(recoveryCode, user.recoveryCodes || []);
    if (!isValid) {
      throw new AppError('OTP_INVALID', 'Invalid recovery code', 400, [
        { field: 'recoveryCode', message: 'Invalid recovery code' }
      ]);
    }

    // Atomically remove used recovery code
    user.recoveryCodes.splice(index, 1);
    await user.save();
  }

  // 4. Create staff session (15 days rolling)
  const { token } = await sessionService.createSession({
    userId: user._id,
    role: user.role,
    userAgent: req.headers['user-agent'],
    ip: req.ip
  });

  // Set httpOnly cookie
  res.cookie('token', token, sessionService.getCookieOptions(user.role));

  res.status(200).json({
    data: {
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        role: user.role,
        preferredLanguage: user.preferredLanguage
      }
    }
  });
}

// POST /api/auth/logout
async function logout(req, res) {
  if (req.sessionId) {
    // Hard-delete session row so stolen token cannot be reused after logout.
    await sessionService.deleteSession(req.sessionId, req.user && req.user._id);
  }

  // Cookie clear: login ke options match karo (domain/path/secure/sameSite/httpOnly).
  const clearOptions = sessionService.getCookieOptions(req.user && req.user.role);
  delete clearOptions.maxAge;
  res.clearCookie('token', clearOptions);
  res.clearCookie('jwt', { path: '/' });

  res.status(200).json({
    data: {
      message: 'Logged out successfully'
    }
  });
}

// POST /api/auth/logout-all
async function logoutAll(req, res) {
  await sessionService.revokeAllUserSessions(req.user._id, 'logout_all');

  const clearOptions = sessionService.getCookieOptions(req.user && req.user.role);
  delete clearOptions.maxAge;
  res.clearCookie('token', clearOptions);
  res.clearCookie('jwt', { path: '/' });

  res.status(200).json({
    data: {
      message: 'Logged out from all devices'
    }
  });
}

// GET /api/auth/me
async function getMe(req, res) {
  const unreadCount = await Notification.countDocuments({
    userId: req.user._id,
    isRead: false
  });

  res.status(200).json({
    data: {
      user: {
        id: req.user._id,
        email: req.user.email,
        name: req.user.name,
        role: req.user.role,
        accountStatus: req.user.accountStatus,
        emailVerified: req.user.emailVerified,
        isLocked: req.user.isLocked,
        nextFeeDueDate: req.user.nextFeeDueDate,
        requestedLevel: req.user.requestedLevel,
        confirmedLevel: req.user.confirmedLevel,
        monthlyFee: req.user.monthlyFee,
        classMode: req.user.classMode,
        preferredLanguage: req.user.preferredLanguage,
        timezone: req.user.timezone,
        totpEnabled: req.user.totpEnabled
      },
      unreadCount
    }
  });
}

// POST /api/auth/change-email/request-otp
async function requestChangeEmailOtp(req, res) {
  const { newEmail } = req.body;
  const normalizedNewEmail = newEmail.toLowerCase().trim();

  // Check if taken
  const existing = await User.findOne({ email: normalizedNewEmail });
  if (existing) {
    throw new AppError('ACCOUNT_EXISTS', 'This email is already in use by another account', 409);
  }

  const { plainCode, cooldownSeconds } = await otpService.requestOtp({
    email: normalizedNewEmail,
    purpose: OTP_PURPOSES.EMAIL_CHANGE,
    ip: req.ip
  });

  await mailService.sendOtpMail({
    to: normalizedNewEmail,
    code: plainCode,
    purpose: OTP_PURPOSES.EMAIL_CHANGE,
    lang: req.user.preferredLanguage || 'ur'
  });

  res.status(200).json({
    data: {
      message: 'Verification code sent to new email address',
      cooldownSeconds
    }
  });
}

// POST /api/auth/change-email/verify-otp
async function verifyChangeEmailOtp(req, res) {
  const { newEmail, code } = req.body;
  const normalizedNewEmail = newEmail.toLowerCase().trim();

  // 1. Verify code
  await otpService.verifyOtp({
    email: normalizedNewEmail,
    purpose: OTP_PURPOSES.EMAIL_CHANGE,
    code
  });

  // 2. Atomic check
  const existing = await User.findOne({ email: normalizedNewEmail });
  if (existing) {
    throw new AppError('ACCOUNT_EXISTS', 'This email is already registered', 409);
  }

  const oldEmail = req.user.email;
  req.user.email = normalizedNewEmail;
  await req.user.save();

  // 3. Revoke all sessions
  await sessionService.revokeAllUserSessions(req.user._id, 'email_changed');
  const clearOptions = sessionService.getCookieOptions(req.user.role);
  delete clearOptions.maxAge;
  res.clearCookie('token', clearOptions);

  // 4. Notify old email
  try {
    await mailService.sendMail({
      to: oldEmail,
      subject: 'Your Account Email Address Has Changed',
      html: `<p>The email associated with your institute account was changed to ${normalizedNewEmail}. If you did not make this change, please contact administration immediately.</p>`,
      text: `The email associated with your institute account was changed to ${normalizedNewEmail}.`
    });
  } catch (err) {
    console.error('[EMAIL CHANGE NOTIFICATION ERROR]', err);
  }

  res.status(200).json({
    data: {
      message: 'Email address updated successfully. Please log in with your new email'
    }
  });
}

// PATCH /api/admin/teachers/:id/email
async function changeStaffEmail(req, res) {
  const targetId = req.params.id;
  const { newEmail, code } = req.body;
  const normalizedNewEmail = newEmail.toLowerCase().trim();

  const targetUser = await User.findById(targetId);
  if (!targetUser) {
    throw new AppError('NOT_FOUND', 'Staff member not found', 404);
  }

  // Admin can only change teacher email; Founder can change teacher or admin email
  if (req.user.role === ROLES.ADMIN && targetUser.role !== ROLES.TEACHER) {
    throw new AppError('FORBIDDEN', 'Admins can only update teacher email addresses', 403);
  }

  // If code is not provided, send OTP to newEmail
  if (!code) {
    const existing = await User.findOne({ email: normalizedNewEmail });
    if (existing) {
      throw new AppError('ACCOUNT_EXISTS', 'Email is already in use', 409);
    }

    const { plainCode, cooldownSeconds } = await otpService.requestOtp({
      email: normalizedNewEmail,
      purpose: OTP_PURPOSES.EMAIL_CHANGE,
      ip: req.ip
    });

    await mailService.sendOtpMail({
      to: normalizedNewEmail,
      code: plainCode,
      purpose: OTP_PURPOSES.EMAIL_CHANGE,
      lang: targetUser.preferredLanguage || 'ur'
    });

    return res.status(200).json({
      data: {
        message: 'Verification code sent to new email address',
        cooldownSeconds
      }
    });
  }

  // If code is provided, verify and update
  await otpService.verifyOtp({
    email: normalizedNewEmail,
    purpose: OTP_PURPOSES.EMAIL_CHANGE,
    code
  });

  const existing = await User.findOne({ email: normalizedNewEmail });
  if (existing) {
    throw new AppError('ACCOUNT_EXISTS', 'Email is already in use', 409);
  }

  const oldEmail = targetUser.email;
  targetUser.email = normalizedNewEmail;
  await targetUser.save();

  // Revoke all sessions for target user
  await sessionService.revokeAllUserSessions(targetUser._id, 'staff_email_changed');

  // Notify old email
  try {
    await mailService.sendMail({
      to: oldEmail,
      subject: 'Staff Account Email Updated',
      html: `<p>Your institute account email was updated by management to ${normalizedNewEmail}. All previous sessions have been ended.</p>`,
      text: `Your institute account email was updated by management to ${normalizedNewEmail}.`
    });
  } catch (err) {
    console.error('[STAFF EMAIL NOTIFICATION ERROR]', err);
  }

  res.status(200).json({
    data: {
      message: 'Staff email successfully updated'
    }
  });
}

// POST /api/auth/reauth/request-otp
async function requestReauthOtp(req, res) {
  const { plainCode, cooldownSeconds } = await otpService.requestOtp({
    email: req.user.email,
    purpose: OTP_PURPOSES.REAUTH,
    ip: req.ip
  });

  await mailService.sendOtpMail({
    to: req.user.email,
    code: plainCode,
    purpose: OTP_PURPOSES.REAUTH,
    lang: req.user.preferredLanguage || 'ur'
  });

  res.status(200).json({
    data: {
      message: 'Re-authentication code sent to your email',
      cooldownSeconds
    }
  });
}

// POST /api/auth/reauth/verify-otp
async function verifyReauthOtp(req, res) {
  const { code, totpCode } = req.body;

  // 1. Verify email OTP
  await otpService.verifyOtp({
    email: req.user.email,
    purpose: OTP_PURPOSES.REAUTH,
    code
  });

  // 2. If admin or founder with TOTP enabled, verify totpCode as well
  if ((req.user.role === ROLES.ADMIN || req.user.role === ROLES.FOUNDER) && req.user.totpEnabled) {
    if (!totpCode) {
      throw new AppError('VALIDATION', 'TOTP code is required for re-authentication', 400, [
        { field: 'totpCode', message: 'TOTP authenticator code is required' }
      ]);
    }
    const staffUser = await User.findById(req.user._id).select('+totpSecret');
    const decryptedSecret = totpService.decryptTotpSecret(staffUser.totpSecret);
    const isValid = totpService.verifyTotpToken(totpCode, decryptedSecret);
    if (!isValid) {
      throw new AppError('OTP_INVALID', 'Invalid TOTP code', 400, [
        { field: 'totpCode', message: 'Invalid TOTP code' }
      ]);
    }
  }

  // 3. Issue reauthToken (valid for 5 minutes)
  const reauthToken = jwt.sign(
    {
      userId: req.user._id.toString(),
      purpose: 'reauth'
    },
    process.env.JWT_SECRET,
    { expiresIn: `${DEFAULTS.REAUTH_TOKEN_TTL_MINUTES}m` }
  );

  res.status(200).json({
    data: {
      reauthToken
    }
  });
}

// GET /api/auth/sessions
async function getSessions(req, res) {
  const sessions = await sessionService.getUserActiveSessions(req.user._id, req.sessionId);
  res.status(200).json({
    data: sessions
  });
}

// DELETE /api/auth/sessions/:sessionId
async function revokeRemoteSession(req, res) {
  const { sessionId } = req.params;
  await sessionService.revokeSession(sessionId, req.user._id, 'remote_logout');
  res.status(200).json({
    data: {
      message: 'Session revoked successfully'
    }
  });
}

// POST /api/auth/2fa/setup
async function setup2fa(req, res) {
  const secret = totpService.generateTotpSecret();
  const otpauthUrl = totpService.getOtpAuthUrl({
    secret,
    email: req.user.email
  });
  const qrCodeUrl = await totpService.generateQrCodeDataUrl(otpauthUrl);

  res.status(200).json({
    data: {
      secret,
      qrCodeUrl
    }
  });
}

// POST /api/auth/2fa/enable
async function enable2fa(req, res) {
  const { secret, code } = req.body;

  // 1. Verify TOTP code against candidate secret
  const isValid = totpService.verifyTotpToken(code, secret);
  if (!isValid) {
    throw new AppError('OTP_INVALID', 'Invalid authenticator code', 400, [
      { field: 'code', message: 'Invalid verification code' }
    ]);
  }

  // 2. Encrypt secret and generate recovery codes
  const encryptedSecret = totpService.encryptTotpSecret(secret);
  const { plainCodes, hashedCodes } = totpService.generateRecoveryCodes(8);

  const user = await User.findById(req.user._id);
  user.totpSecret = encryptedSecret;
  user.totpEnabled = true;
  user.recoveryCodes = hashedCodes;
  await user.save();

  res.status(200).json({
    data: {
      recoveryCodes: plainCodes
    }
  });
}

export {
  requestSignupOtp,
  verifySignupOtp,
  completeSignup,
  requestLoginOtp,
  verifyLoginOtp,
  adminVerifyTotp,
  logout,
  logoutAll,
  getMe,
  requestChangeEmailOtp,
  verifyChangeEmailOtp,
  changeStaffEmail,
  requestReauthOtp,
  verifyReauthOtp,
  getSessions,
  revokeRemoteSession,
  setup2fa,
  enable2fa
};
