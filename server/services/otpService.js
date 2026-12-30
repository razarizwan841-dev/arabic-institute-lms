// OTP Generation, Storage and Verification Service (AUTH_OTP_SPEC.md section 2)
import crypto from 'crypto';
import { Otp, User, Notification } from '../models/index.js';
import { isDisposableEmail } from '../utils/disposableEmail.js';
import { ROLES } from '../config/constants.js';

const ipEmailTracker = new Map(); // ip -> { resetAt, emails: Set }
function trackIpEmail(ip, email) {
  const now = Date.now();
  const key = String(ip || 'unknown');
  let entry = ipEmailTracker.get(key);
  if (!entry || entry.resetAt <= now) {
    entry = { resetAt: now + 60*60*1000, emails: new Set() };
    ipEmailTracker.set(key, entry);
  }
  entry.emails.add(String(email||'').toLowerCase().trim());
  if (ipEmailTracker.size > 5000) {
    for (const [k,v] of ipEmailTracker) if (v.resetAt <= now) ipEmailTracker.delete(k);
  }
  return entry.emails.size;
}
async function progressiveDelayForIp(ip, email) {
  if (process.env.NODE_ENV === 'test') return; // keep tests deterministic/fast
  const count = trackIpEmail(ip, email);
  if (count > 10) {
    const err = new AppError('RATE_LIMITED', 'Too many OTP requests, please try again later', 429);
    err.retryAfterSeconds = 60;
    throw err;
  }
  const delays = { 4: 2000, 5: 2000, 6: 5000, 7: 5000, 8: 5000, 9: 10000, 10: 10000 };
  const ms = delays[count] || (count > 10 ? 10000 : 0);
  if (ms > 0) await new Promise((r) => setTimeout(r, ms));
}
import AppError from '../utils/AppError.js';
import { DEFAULTS } from '../config/constants.js';

function hashOtpCode(code) {
  // P0 PROD-R1-FIX: no weak default fallback – missing OTP_SECRET is a hard error
  const secret = process.env.OTP_SECRET;
  if (!secret || String(secret).trim() === '') {
    throw new Error('OTP_SECRET is not configured. Set OTP_SECRET in server/.env (see .env.example)');
  }
  return crypto.createHmac('sha256', secret).update(String(code)).digest('hex');
}

function generateNumericOtp() {
  // 6-digit cryptographically secure random number
  return crypto.randomInt(100000, 1000000).toString();
}

async function requestOtp({ email, purpose, ip }) {
  const normalizedEmail = email.toLowerCase().trim();
  const now = new Date();

  await progressiveDelayForIp(ip, normalizedEmail);

  if (isDisposableEmail(normalizedEmail)) {
    throw new AppError('VALIDATION', 'Email domain is not allowed', 400, [{ field: 'email', message: 'Disposable email domains are not allowed' }]);
  }

  // Global OTP budget (all emails/IPs)
  const globalMaxPerHour = parseInt(process.env.OTP_GLOBAL_MAX_PER_HOUR, 10) || DEFAULTS.OTP_GLOBAL_MAX_PER_HOUR || 200;
  const oneHourAgoGlobal = new Date(now.getTime() - 60 * 60 * 1000);
  const globalHourlyCount = await Otp.countDocuments({ createdAt: { $gte: oneHourAgoGlobal } });
  if (globalHourlyCount >= globalMaxPerHour) {
    try {
      const admins = await User.find({ role: { $in: [ROLES.ADMIN, ROLES.FOUNDER] }, accountStatus: 'active' }).select('_id').lean();
      if (admins.length > 0) {
        await Notification.insertMany(admins.map((a) => ({
          userId: a._id,
          title: 'OTP budget limit reached',
          message: 'Global OTP hourly budget was reached. New OTP requests are temporarily blocked.',
          type: 'security'
        })));
      }
    } catch (_) {}
    throw new AppError('RATE_LIMITED', 'Too many OTP requests, please try again later', 429);
  }

  const cooldownSeconds = parseInt(process.env.OTP_RESEND_COOLDOWN_SECONDS, 10) || DEFAULTS.OTP_RESEND_COOLDOWN_SECONDS;
  const ttlMinutes = parseInt(process.env.OTP_TTL_MINUTES, 10) || DEFAULTS.OTP_TTL_MINUTES;
  const maxPerHour = 3; // spec: per-email 3/hour
  const maxPerDay = DEFAULTS.MAX_OTP_PER_EMAIL_DAY;

  // 1. Check 60-second cooldown from the most recent OTP request for this email
  const recentOtp = await Otp.findOne({ email: normalizedEmail, purpose })
    .sort({ createdAt: -1 })
    .lean();

  if (recentOtp) {
    const elapsedSeconds = Math.floor((now.getTime() - new Date(recentOtp.createdAt).getTime()) / 1000);
    if (elapsedSeconds < cooldownSeconds) {
      const retryAfterSeconds = cooldownSeconds - elapsedSeconds;
      throw new AppError(
        'OTP_COOLDOWN',
        `Please wait ${retryAfterSeconds} seconds before requesting a new code`,
        429,
        [{ field: 'cooldown', retryAfterSeconds }]
      );
    }
  }

  // 2. Check per-email hourly and daily limits
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [hourlyCount, dailyCount] = await Promise.all([
    Otp.countDocuments({ email: normalizedEmail, createdAt: { $gte: oneHourAgo } }),
    Otp.countDocuments({ email: normalizedEmail, createdAt: { $gte: oneDayAgo } })
  ]);

  if (hourlyCount >= maxPerHour || dailyCount >= maxPerDay) {
    throw new AppError(
      'OTP_LIMIT_REACHED',
      'Maximum OTP request limit reached for this email, please try again later',
      429
    );
  }

  // 3. Invalidate any existing active unconsumed codes for this email and purpose
  await Otp.updateMany(
    { email: normalizedEmail, purpose, consumedAt: null },
    { $set: { consumedAt: now } }
  );

  // 4. Generate plain 6-digit code and HMAC hash
  const plainCode = generateNumericOtp();
  const codeHash = hashOtpCode(plainCode);
  const expiresAt = new Date(now.getTime() + ttlMinutes * 60 * 1000);

  // 5. Store OTP record (plain code is never saved)
  await Otp.create({
    email: normalizedEmail,
    purpose,
    codeHash,
    attempts: 0,
    expiresAt,
    consumedAt: null,
    ip
  });

  // P0 PROD-R1-FIX: OTP code is never logged – it is only emailed via mailService
  return { plainCode, cooldownSeconds };
}

async function verifyOtp({ email, purpose, code }) {
  const normalizedEmail = email.toLowerCase().trim();
  const cleanCode = String(code).trim();
  const now = new Date();
  const maxAttempts = parseInt(process.env.OTP_MAX_ATTEMPTS, 10) || DEFAULTS.OTP_MAX_ATTEMPTS;

  // 1. Find the latest unconsumed OTP record for this email and purpose
  const otpRecord = await Otp.findOne({
    email: normalizedEmail,
    purpose,
    consumedAt: null
  }).sort({ createdAt: -1 });

  if (!otpRecord) {
    throw new AppError('OTP_EXPIRED', 'Verification code has expired or was not requested', 400);
  }

  // 2. Check if already expired by time
  if (now > new Date(otpRecord.expiresAt)) {
    otpRecord.consumedAt = now;
    await otpRecord.save();
    throw new AppError('OTP_EXPIRED', 'Verification code has expired, please request a new one', 400);
  }

  // 3. Check if attempts already exceeded
  if (otpRecord.attempts >= maxAttempts) {
    otpRecord.consumedAt = now;
    await otpRecord.save();
    throw new AppError(
      'OTP_ATTEMPTS_EXCEEDED',
      'Too many incorrect attempts. Please request a new verification code',
      429
    );
  }

  // 4. Verify code hash using constant-time comparison
  const candidateHash = hashOtpCode(cleanCode);
  const isMatch = crypto.timingSafeEqual(
    Buffer.from(candidateHash, 'hex'),
    Buffer.from(otpRecord.codeHash, 'hex')
  );

  if (!isMatch) {
    otpRecord.attempts += 1;
    const attemptsLeft = maxAttempts - otpRecord.attempts;

    if (otpRecord.attempts >= maxAttempts) {
      otpRecord.consumedAt = now;
      await otpRecord.save();
      throw new AppError(
        'OTP_ATTEMPTS_EXCEEDED',
        'Too many incorrect attempts. This code is no longer valid, please request a new one',
        429,
        [{ attemptsLeft: 0 }]
      );
    }

    await otpRecord.save();
    throw new AppError('OTP_INVALID', 'Invalid verification code', 400, [
      { field: 'code', message: `Invalid code. ${attemptsLeft} attempts remaining`, attemptsLeft }
    ]);
  }

  // 5. Code matched: consume OTP
  otpRecord.consumedAt = now;
  await otpRecord.save();

  return true;
}

export {
  hashOtpCode,
  generateNumericOtp,
  requestOtp,
  verifyOtp
};
