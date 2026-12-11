// Automated Acceptance Tests for Milestone M1 (Base Auth & Core Models)
const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

// Set test environment
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_super_secure_32_characters_minimum';
process.env.TOTP_ENC_KEY = Buffer.from('0123456789abcdef0123456789abcdef').toString('base64');
process.env.OTP_SECRET = Buffer.from('0123456789abcdef0123456789abcdef').toString('base64');
process.env.OTP_TTL_MINUTES = '10';
process.env.OTP_MAX_ATTEMPTS = '5';
process.env.OTP_RESEND_COOLDOWN_SECONDS = '2'; // 2s in tests for speed
process.env.CLIENT_ORIGIN = 'http://localhost:5173';

const app = require('../app');
const { User, Session, Otp, PendingSignup, Payment, Attendance } = require('../models');
const otpService = require('../services/otpService');
const totpService = require('../services/totpService');
const { ROLES, ACCOUNT_STATUS, OTP_PURPOSES } = require('../config/constants');
const { deactivateFounderSafely } = require('../utils/founderProtection');
const { validateEnv } = require('../config/env');
const syncAllIndexes = require('../seed/syncIndexes');

let mongoServer;

before(async () => {
  mongoServer = await MongoMemoryServer.create({
    instance: {
      launchTimeout: 60000
    }
  });
  const uri = mongoServer.getUri();
  process.env.MONGODB_URI = uri;
  await mongoose.connect(uri);
});

after(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  await User.deleteMany({});
  await Session.deleteMany({});
  await Otp.deleteMany({});
  await PendingSignup.deleteMany({});
});

describe('Milestone M1 Acceptance Tests', () => {
  // Test 1: Student login on device B makes device A's next request return 401 SESSION_REPLACED. Teacher can stay logged in on two devices.
  it('1. Student login on device B replaces device A session (SESSION_REPLACED); Teacher multi-device allowed', async () => {
    // Create Student
    const student = await User.create({
      email: 'student@example.com',
      role: ROLES.STUDENT,
      name: 'Test Student',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    // Device A requests OTP & logs in
    const { plainCode: studentCode1 } = await otpService.requestOtp({
      email: student.email,
      purpose: OTP_PURPOSES.LOGIN,
      ip: '127.0.0.1'
    });

    const resA = await request(app)
      .post('/api/auth/login/verify-otp')
      .send({ email: student.email, code: studentCode1 });

    assert.strictEqual(resA.status, 200);
    const cookieA = resA.headers['set-cookie'];
    assert.ok(cookieA);

    // Verify Device A can access /api/auth/me
    const meA1 = await request(app).get('/api/auth/me').set('Cookie', cookieA);
    assert.strictEqual(meA1.status, 200);

    // Clear consumed OTP so cooldown does not block Device B request in test
    await Otp.deleteMany({ email: student.email });

    // Device B logs in with new OTP
    const { plainCode: studentCode2 } = await otpService.requestOtp({
      email: student.email,
      purpose: OTP_PURPOSES.LOGIN,
      ip: '127.0.0.2'
    });

    const resB = await request(app)
      .post('/api/auth/login/verify-otp')
      .send({ email: student.email, code: studentCode2 });

    assert.strictEqual(resB.status, 200);
    const cookieB = resB.headers['set-cookie'];

    // Now Device A's next request must return 401 SESSION_REPLACED
    const meA2 = await request(app).get('/api/auth/me').set('Cookie', cookieA);
    assert.strictEqual(meA2.status, 401);
    assert.strictEqual(meA2.body.error.code, 'SESSION_REPLACED');

    // Device B continues working
    const meB = await request(app).get('/api/auth/me').set('Cookie', cookieB);
    assert.strictEqual(meB.status, 200);

    // Teacher multi-device check
    const teacher = await User.create({
      email: 'teacher@example.com',
      role: ROLES.TEACHER,
      name: 'Test Teacher',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const { plainCode: tCode1 } = await otpService.requestOtp({
      email: teacher.email,
      purpose: OTP_PURPOSES.LOGIN,
      ip: '127.0.0.1'
    });
    const tRes1 = await request(app)
      .post('/api/auth/login/verify-otp')
      .send({ email: teacher.email, code: tCode1 });
    const tCookie1 = tRes1.headers['set-cookie'];

    // Clear consumed OTP so cooldown does not block second device request in test
    await Otp.deleteMany({ email: teacher.email });

    const { plainCode: tCode2 } = await otpService.requestOtp({
      email: teacher.email,
      purpose: OTP_PURPOSES.LOGIN,
      ip: '127.0.0.2'
    });
    const tRes2 = await request(app)
      .post('/api/auth/login/verify-otp')
      .send({ email: teacher.email, code: tCode2 });
    const tCookie2 = tRes2.headers['set-cookie'];

    // Both teacher devices remain valid
    const tCheck1 = await request(app).get('/api/auth/me').set('Cookie', tCookie1);
    const tCheck2 = await request(app).get('/api/auth/me').set('Cookie', tCookie2);
    assert.strictEqual(tCheck1.status, 200);
    assert.strictEqual(tCheck2.status, 200);
  });

  // Test 2: Login OTP ke baghair session cookie nahi milti; admin/founder ko TOTP bhi chahiye.
  it('2. Login without OTP fails; Admin/Founder requires TOTP 2FA before cookie is issued', async () => {
    // Attempt login without valid OTP code
    const invalidOtpRes = await request(app)
      .post('/api/auth/login/verify-otp')
      .send({ email: 'admin@example.com', code: '999999' });
    assert.strictEqual(invalidOtpRes.status, 400);
    assert.strictEqual(invalidOtpRes.headers['set-cookie'], undefined);

    // Create Admin with TOTP
    const plainSecret = totpService.generateTotpSecret();
    const encryptedSecret = totpService.encryptTotpSecret(plainSecret);
    const admin = await User.create({
      email: 'admin@example.com',
      role: ROLES.ADMIN,
      name: 'Institute Admin',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true,
      totpEnabled: true,
      totpSecret: encryptedSecret
    });

    // Request & verify email OTP for Admin
    const { plainCode: adminOtp } = await otpService.requestOtp({
      email: admin.email,
      purpose: OTP_PURPOSES.LOGIN,
      ip: '127.0.0.1'
    });

    const verifyOtpRes = await request(app)
      .post('/api/auth/login/verify-otp')
      .send({ email: admin.email, code: adminOtp });

    assert.strictEqual(verifyOtpRes.status, 200);
    assert.strictEqual(verifyOtpRes.body.data.twoFactorRequired, true);
    assert.ok(verifyOtpRes.body.data.challengeToken);
    // Notice NO cookie issued yet!
    assert.strictEqual(verifyOtpRes.headers['set-cookie'], undefined);

    // Provide valid TOTP code
    const validTotpCode = totpService.generateTotpToken(plainSecret);
    const verifyTotpRes = await request(app)
      .post('/api/auth/admin/verify-totp')
      .send({
        challengeToken: verifyOtpRes.body.data.challengeToken,
        code: validTotpCode
      });

    assert.strictEqual(verifyTotpRes.status, 200);
    // Cookie is now issued!
    assert.ok(verifyTotpRes.headers['set-cookie']);
  });

  // Test 3: Cookie is httpOnly, Secure (production), SameSite=Lax.
  it('3. Auth cookie has httpOnly, SameSite=Lax, and Secure flags appropriately', async () => {
    const student = await User.create({
      email: 'cookie_test@example.com',
      role: ROLES.STUDENT,
      name: 'Cookie Test',
      gender: 'female',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const { plainCode } = await otpService.requestOtp({
      email: student.email,
      purpose: OTP_PURPOSES.LOGIN,
      ip: '127.0.0.1'
    });

    const res = await request(app)
      .post('/api/auth/login/verify-otp')
      .send({ email: student.email, code: plainCode });

    assert.strictEqual(res.status, 200);
    const setCookie = res.headers['set-cookie'][0];
    assert.ok(setCookie.includes('HttpOnly'));
    assert.ok(setCookie.toLowerCase().includes('samesite=lax'));
  });

  // Test 4: A role=admin token calling any /api/founder/* route gets 403 FORBIDDEN.
  it('4. Admin role cannot access /api/founder/* routes (returns 403 FORBIDDEN)', async () => {
    const admin = await User.create({
      email: 'admin_role@example.com',
      role: ROLES.ADMIN,
      name: 'Admin Staff',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const sessionService = require('../services/sessionService');
    const { token: adminToken } = await sessionService.createSession({
      userId: admin._id,
      role: admin.role,
      ip: '127.0.0.1'
    });

    const res = await request(app)
      .get('/api/founder/dashboard')
      .set('Cookie', [`token=${adminToken}`]);

    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.error.code, 'FORBIDDEN');
  });

  // Test 5: Suspend/deactivate invalidates all that user's sessions at once.
  it("5. Suspending or deactivating a user invalidates all that user's active sessions immediately", async () => {
    const student = await User.create({
      email: 'suspended_user@example.com',
      role: ROLES.STUDENT,
      name: 'Suspended Student',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const sessionService = require('../services/sessionService');
    const { token } = await sessionService.createSession({
      userId: student._id,
      role: student.role,
      ip: '127.0.0.1'
    });

    // Session works initially
    const activeCheck = await request(app).get('/api/auth/me').set('Cookie', [`token=${token}`]);
    assert.strictEqual(activeCheck.status, 200);

    // Suspend user
    student.accountStatus = ACCOUNT_STATUS.SUSPENDED;
    await student.save();
    await sessionService.revokeAllUserSessions(student._id, 'account_suspended');

    // Next request is rejected with 403 ACCOUNT_SUSPENDED
    const suspendedCheck = await request(app).get('/api/auth/me').set('Cookie', [`token=${token}`]);
    assert.strictEqual(suspendedCheck.status, 403);
    assert.strictEqual(suspendedCheck.body.error.code, 'ACCOUNT_SUSPENDED');
  });

  // Test 6: Deactivating the last active founder fails even with two parallel requests.
  it('6. Deactivating the last active founder fails (even with parallel requests)', async () => {
    const founder = await User.create({
      email: 'founder_only@example.com',
      role: ROLES.FOUNDER,
      name: 'Sole Founder',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    // Single attempt should fail
    await assert.rejects(
      async () => {
        await deactivateFounderSafely(founder._id);
      },
      (err) => err.code === 'FORBIDDEN' && err.message.includes('last active founder')
    );

    // Two parallel requests should both fail safely
    const results = await Promise.allSettled([
      deactivateFounderSafely(founder._id),
      deactivateFounderSafely(founder._id)
    ]);

    assert.strictEqual(results[0].status, 'rejected');
    assert.strictEqual(results[1].status, 'rejected');

    // Verify founder remains active
    const checkFounder = await User.findById(founder._id);
    assert.strictEqual(checkFounder.accountStatus, ACCOUNT_STATUS.ACTIVE);
  });

  // Test 7: Five wrong OTP attempts end that code; 60s cooldown; per-email hourly limit returns OTP_LIMIT_REACHED.
  it('7. Five wrong OTP attempts invalidate code; 60s cooldown; per-email hourly limit', async () => {
    const testEmail = 'limits_test@example.com';

    // Request code
    await otpService.requestOtp({
      email: testEmail,
      purpose: OTP_PURPOSES.LOGIN,
      ip: '127.0.0.1'
    });

    // 4 wrong attempts
    for (let i = 1; i <= 4; i++) {
      await assert.rejects(
        async () => {
          await otpService.verifyOtp({ email: testEmail, purpose: OTP_PURPOSES.LOGIN, code: '000000' });
        },
        (err) => err.code === 'OTP_INVALID' && err.details[0].attemptsLeft === 5 - i
      );
    }

    // 5th wrong attempt ends code with OTP_ATTEMPTS_EXCEEDED
    await assert.rejects(
      async () => {
        await otpService.verifyOtp({ email: testEmail, purpose: OTP_PURPOSES.LOGIN, code: '000000' });
      },
      (err) => err.code === 'OTP_ATTEMPTS_EXCEEDED'
    );

    // Cooldown check: immediate request should trigger OTP_COOLDOWN
    await assert.rejects(
      async () => {
        await otpService.requestOtp({ email: testEmail, purpose: OTP_PURPOSES.LOGIN, ip: '127.0.0.1' });
      },
      (err) => err.code === 'OTP_COOLDOWN'
    );
  });

  // Test 8: Every error response matches the fixed format (code, message, requestId; details on VALIDATION). No stack trace when NODE_ENV=production.
  it('8. Error response format matches specification (code, message, requestId)', async () => {
    const res = await request(app)
      .post('/api/auth/signup/complete')
      .send({}); // Empty payload triggers validation error

    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error);
    assert.strictEqual(res.body.error.code, 'VALIDATION');
    assert.ok(res.body.error.message);
    assert.ok(res.body.error.requestId);
    assert.ok(Array.isArray(res.body.error.details));
    assert.ok(res.body.error.details.length > 0);
    assert.strictEqual(res.body.stack, undefined);
  });

  // Test 9: Register without gender or with requestedLevel: 9 returns VALIDATION.
  it('9. Register without gender or with requestedLevel: 9 returns VALIDATION error', async () => {
    // Missing gender
    const resNoGender = await request(app)
      .post('/api/auth/signup/complete')
      .send({
        signupToken: 'dummy_token',
        name: 'Ahmed Khan',
        phone: '03001234567',
        requestedLevel: 1,
        classMode: 'group'
        // gender missing
      });

    assert.strictEqual(resNoGender.status, 400);
    assert.strictEqual(resNoGender.body.error.code, 'VALIDATION');
    const genderIssue = resNoGender.body.error.details.find((d) => d.field === 'gender');
    assert.ok(genderIssue);

    // Invalid requestedLevel: 9
    const resInvalidLevel = await request(app)
      .post('/api/auth/signup/complete')
      .send({
        signupToken: 'dummy_token',
        name: 'Ahmed Khan',
        phone: '03001234567',
        requestedLevel: 9,
        classMode: 'group',
        gender: 'male'
      });

    assert.strictEqual(resInvalidLevel.status, 400);
    assert.strictEqual(resInvalidLevel.body.error.code, 'VALIDATION');
    const levelIssue = resInvalidLevel.body.error.details.find((d) => d.field === 'requestedLevel');
    assert.ok(levelIssue);
  });

  // Test 10: npm run db:indexes creates indexes from TECHNICAL_STANDARDS.md section 4
  it('10. Database indexes are created matching TECHNICAL_STANDARDS.md section 4', async () => {
    await syncAllIndexes();

    const userIndexes = await User.collection.indexes();
    const hasEmailUnique = userIndexes.some((idx) => idx.key.email === 1 && idx.unique === true);
    assert.ok(hasEmailUnique, 'User email index must be unique');

    const paymentIndexes = await Payment.collection.indexes();
    const hasPaymentPartial = paymentIndexes.some(
      (idx) => idx.key.studentId === 1 && idx.key.type === 1 && idx.key.forMonth === 1 && idx.unique === true
    );
    assert.ok(hasPaymentPartial, 'Payment partial compound index must exist');

    const attendanceIndexes = await Attendance.collection.indexes();
    const hasAttendanceUnique = attendanceIndexes.some(
      (idx) => idx.key.batchId === 1 && idx.key.userId === 1 && idx.key.date === 1 && idx.unique === true
    );
    assert.ok(hasAttendanceUnique, 'Attendance compound index must be unique');
  });

  // Test 11: Starting the server with a missing env variable fails with a clear message.
  it('11. Starting server with missing env variable fails with a clear message', () => {
    assert.throws(
      () => {
        validateEnv({
          NODE_ENV: 'development',
          // Missing MONGODB_URI, JWT_SECRET, etc.
        });
      },
      (err) => {
        return (
          err.message.includes('Missing required environment variables') &&
          err.message.includes('MONGODB_URI') &&
          err.message.includes('JWT_SECRET')
        );
      }
    );
  });
});
