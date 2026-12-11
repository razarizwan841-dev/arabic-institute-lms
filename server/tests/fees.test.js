// Automated Acceptance Tests for Milestone M2 (Fees, Receipts, Vouchers, Locking, Reminders)
const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_super_secure_32_characters_minimum';
process.env.TOTP_ENC_KEY = Buffer.from('0123456789abcdef0123456789abcdef').toString('base64');
process.env.OTP_SECRET = Buffer.from('0123456789abcdef0123456789abcdef').toString('base64');
process.env.CLIENT_ORIGIN = 'http://localhost:5173';
process.env.JOBS_SECRET = 'test_jobs_secret_key_123';

const app = require('../app');
const { User, Session, Payment, Level, Setting, Counter, Notification } = require('../models');
const sessionService = require('../services/sessionService');
const { runGraceReminders } = require('../jobs/graceReminders');
const { ROLES, ACCOUNT_STATUS, PAYMENT_STATUS } = require('../config/constants');
const { addDays } = require('../utils/dates');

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

  // Seed default Level and Settings for test
  await Level.create({
    course: 'arabic',
    number: 1,
    category: 'basic',
    fee: 5000,
    title: { en: 'Level 1', ur: 'لیول 1', ar: 'المستوى 1' }
  });

  await Setting.create({
    key: 'graceDays',
    value: 3
  });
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
  await Payment.deleteMany({});
  await Counter.deleteMany({});
  await Notification.deleteMany({});
});

// Helper to quickly generate a valid session cookie for any user
async function getUserCookie(user) {
  const { token } = await sessionService.createSession({
    userId: user._id,
    role: user.role
  });
  return [`token=${token}; Path=/; HttpOnly`];
}

// Helper to generate a reauth token for admin sensitive actions (X-Reauth header)
async function getReauthToken(adminEmail) {
  const admin = await User.findOne({ email: adminEmail });
  const reauthToken = jwt.sign(
    {
      userId: admin._id.toString(),
      purpose: 'reauth'
    },
    process.env.JWT_SECRET,
    { expiresIn: '5m' }
  );
  return reauthToken;
}

describe('Milestone M2 Acceptance Tests', () => {
  // Test 1: A student cannot read another student's receipt (403/404)
  it("1. A student cannot read another student's receipt (403/404)", async () => {
    const studentA = await User.create({
      email: 'studentA@example.com',
      role: ROLES.STUDENT,
      name: 'Student A',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const studentB = await User.create({
      email: 'studentB@example.com',
      role: ROLES.STUDENT,
      name: 'Student B',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const paymentA = await Payment.create({
      studentId: studentA._id,
      forMonth: '2026-11',
      amount: 5000,
      receiptKey: 'receipts/test-a.jpg',
      status: PAYMENT_STATUS.PENDING
    });

    const cookieB = await getUserCookie(studentB);

    // Student B attempts to read Student A's receipt -> 403 FORBIDDEN
    const resB = await request(app)
      .get(`/api/student/payments/${paymentA._id}/receipt`)
      .set('Cookie', cookieB);

    assert.strictEqual(resB.status, 403);
    assert.strictEqual(resB.body.error.code, 'FORBIDDEN');

    // Student A reads their own receipt -> 200 OK
    const cookieA = await getUserCookie(studentA);
    const resA = await request(app)
      .get(`/api/student/payments/${paymentA._id}/receipt`)
      .set('Cookie', cookieA);

    assert.strictEqual(resA.status, 200);
    assert.ok(resA.body.data.signedUrl);
  });

  // Test 2: An .exe renamed to .png is rejected with FILE_TYPE_NOT_ALLOWED; a 6 MB file with FILE_TOO_LARGE
  it('2. An .exe renamed to .png is rejected with FILE_TYPE_NOT_ALLOWED; a 6 MB file with FILE_TOO_LARGE', async () => {
    const student = await User.create({
      email: 'student_upload@example.com',
      role: ROLES.STUDENT,
      name: 'Upload Student',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true,
      confirmedLevel: 1
    });

    const cookie = await getUserCookie(student);

    // 1. EXE fake file (MZ header disguised as png)
    const fakeExeBuffer = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
    const resExe = await request(app)
      .post('/api/student/fees/receipt')
      .set('Cookie', cookie)
      .field('forMonth', '2026-11')
      .attach('file', fakeExeBuffer, 'receipt.png');

    assert.ok([400, 415].includes(resExe.status));
    assert.strictEqual(resExe.body.error.code, 'FILE_TYPE_NOT_ALLOWED');

    // 2. 6 MB oversized file
    const largeBuffer = Buffer.alloc(6 * 1024 * 1024 + 100);
    const resLarge = await request(app)
      .post('/api/student/fees/receipt')
      .set('Cookie', cookie)
      .field('forMonth', '2026-11')
      .attach('file', largeBuffer, 'large_receipt.jpg');

    assert.strictEqual(resLarge.status, 413);
    assert.strictEqual(resLarge.body.error.code, 'FILE_TOO_LARGE');
  });

  // Test 3: Two simultaneous voucher requests never get the same voucherNo
  it('3. Two simultaneous voucher requests never get the same voucherNo', async () => {
    const student = await User.create({
      email: 'voucher_student@example.com',
      role: ROLES.STUDENT,
      name: 'Voucher Student',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true,
      confirmedLevel: 1,
      monthlyFee: 5000
    });

    const cookie = await getUserCookie(student);

    // Fire two simultaneous requests
    const [res1, res2] = await Promise.all([
      request(app)
        .post('/api/student/fees/voucher')
        .set('Cookie', cookie)
        .send({ forMonth: '2026-11' }),
      request(app)
        .post('/api/student/fees/voucher')
        .set('Cookie', cookie)
        .send({ forMonth: '2026-11' })
    ]);

    assert.strictEqual(res1.status, 200);
    assert.strictEqual(res2.status, 200);

    const voucherNo1 = res1.body.data.voucherNo;
    const voucherNo2 = res2.body.data.voucherNo;

    assert.ok(voucherNo1.startsWith('FV-2026-11-'));
    assert.ok(voucherNo2.startsWith('FV-2026-11-'));
    assert.notStrictEqual(voucherNo1, voucherNo2, 'Simultaneous requests must get distinct voucher numbers');
  });

  // Test 4: Reject without reason fails with VALIDATION
  it('4. Reject without reason fails with VALIDATION', async () => {
    const admin = await User.create({
      email: 'admin_reject@example.com',
      role: ROLES.ADMIN,
      name: 'Admin User',
      accountStatus: ACCOUNT_STATUS.ACTIVE
    });

    const student = await User.create({
      email: 'student_reject@example.com',
      role: ROLES.STUDENT,
      name: 'Student User',
      accountStatus: ACCOUNT_STATUS.ACTIVE
    });

    const payment = await Payment.create({
      studentId: student._id,
      forMonth: '2026-11',
      amount: 5000,
      receiptKey: 'receipts/valid.jpg',
      status: PAYMENT_STATUS.PENDING
    });

    const adminCookie = await getUserCookie(admin);
    const reauthToken = await getReauthToken('admin_reject@example.com');

    // Empty reason
    const res = await request(app)
      .post(`/api/admin/payments/${payment._id}/reject`)
      .set('Cookie', adminCookie)
      .set('X-Reauth', reauthToken)
      .send({ reason: '' });

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION');
  });

  // Test 5: Reject during grace does not lock; reject after grace locks immediately
  it('5. Reject during grace does not lock; reject after grace locks immediately', async () => {
    const admin = await User.create({
      email: 'admin_grace@example.com',
      role: ROLES.ADMIN,
      name: 'Admin Grace',
      accountStatus: ACCOUNT_STATUS.ACTIVE
    });
    const adminCookie = await getUserCookie(admin);
    const reauthToken = await getReauthToken('admin_grace@example.com');

    // Case A: Student within grace period (due date is today, grace is 3 days)
    const studentInGrace = await User.create({
      email: 'ingrace@example.com',
      role: ROLES.STUDENT,
      name: 'Student In Grace',
      nextFeeDueDate: new Date(),
      isLocked: false,
      accountStatus: ACCOUNT_STATUS.ACTIVE
    });

    const paymentA = await Payment.create({
      studentId: studentInGrace._id,
      forMonth: '2026-11',
      amount: 5000,
      status: PAYMENT_STATUS.PENDING
    });

    const resA = await request(app)
      .post(`/api/admin/payments/${paymentA._id}/reject`)
      .set('Cookie', adminCookie)
      .set('X-Reauth', reauthToken)
      .send({ reason: 'Receipt is blurry' });

    assert.strictEqual(resA.status, 200);

    const updatedStudentA = await User.findById(studentInGrace._id);
    assert.strictEqual(updatedStudentA.isLocked, false, 'Reject during grace must not lock student');

    // Case B: Student after grace period (due date was 10 days ago)
    const studentPastGrace = await User.create({
      email: 'pastgrace@example.com',
      role: ROLES.STUDENT,
      name: 'Student Past Grace',
      nextFeeDueDate: addDays(new Date(), -10),
      isLocked: false,
      accountStatus: ACCOUNT_STATUS.ACTIVE
    });

    const paymentB = await Payment.create({
      studentId: studentPastGrace._id,
      forMonth: '2026-11',
      amount: 5000,
      status: PAYMENT_STATUS.PENDING
    });

    const resB = await request(app)
      .post(`/api/admin/payments/${paymentB._id}/reject`)
      .set('Cookie', adminCookie)
      .set('X-Reauth', reauthToken)
      .send({ reason: 'Fake transaction reference' });

    assert.strictEqual(resB.status, 200);

    const updatedStudentB = await User.findById(studentPastGrace._id);
    assert.strictEqual(updatedStudentB.isLocked, true, 'Reject after grace must lock student immediately');
  });

  // Test 6: A student with a pending receipt is NOT locked by the daily job after grace
  it('6. A student with a pending receipt is NOT locked by the daily job after grace', async () => {
    // Due date was 10 days ago (past grace period)
    const student = await User.create({
      email: 'pending_receipt_student@example.com',
      role: ROLES.STUDENT,
      name: 'Pending Receipt Student',
      nextFeeDueDate: addDays(new Date(), -10),
      isLocked: false,
      accountStatus: ACCOUNT_STATUS.ACTIVE
    });

    // Student uploaded receipt, now pending admin review
    await Payment.create({
      studentId: student._id,
      forMonth: '2026-11',
      amount: 5000,
      status: PAYMENT_STATUS.PENDING
    });

    // Run grace reminders job
    await runGraceReminders();

    const checkedStudent = await User.findById(student._id);
    assert.strictEqual(
      checkedStudent.isLocked,
      false,
      'Student with a pending receipt must not be locked by daily job'
    );
  });

  // Test 7: Approve unlocks instantly and moves nextFeeDueDate by 30 days
  it('7. Approve unlocks instantly and moves nextFeeDueDate by 30 days', async () => {
    const admin = await User.create({
      email: 'admin_approve@example.com',
      role: ROLES.ADMIN,
      name: 'Admin Approve',
      accountStatus: ACCOUNT_STATUS.ACTIVE
    });
    const adminCookie = await getUserCookie(admin);
    const reauthToken = await getReauthToken('admin_approve@example.com');

    const initialDueDate = new Date('2026-12-01T00:00:00.000Z');
    const student = await User.create({
      email: 'locked_student@example.com',
      role: ROLES.STUDENT,
      name: 'Locked Student',
      nextFeeDueDate: initialDueDate,
      isLocked: true,
      accountStatus: ACCOUNT_STATUS.ACTIVE
    });

    const payment = await Payment.create({
      studentId: student._id,
      forMonth: '2026-12',
      amount: 5000,
      status: PAYMENT_STATUS.PENDING
    });

    const res = await request(app)
      .post(`/api/admin/payments/${payment._id}/approve`)
      .set('Cookie', adminCookie)
      .set('X-Reauth', reauthToken);

    assert.strictEqual(res.status, 200);

    const updatedStudent = await User.findById(student._id);
    assert.strictEqual(updatedStudent.isLocked, false, 'Student must be unlocked instantly on approval');

    const expectedDueDate = addDays(initialDueDate, 30);
    assert.strictEqual(
      new Date(updatedStudent.nextFeeDueDate).toISOString().slice(0, 10),
      expectedDueDate.toISOString().slice(0, 10),
      'nextFeeDueDate must move forward by 30 days'
    );
  });

  // Test 8: Daily job twice the same day sends one warning email per student
  it('8. Daily job twice the same day sends one warning email per student', async () => {
    const student = await User.create({
      email: 'reminder_student@example.com',
      role: ROLES.STUDENT,
      name: 'Reminder Student',
      nextFeeDueDate: new Date(), // due today
      accountStatus: ACCOUNT_STATUS.ACTIVE
    });

    // First run
    const result1 = await runGraceReminders();
    assert.strictEqual(result1.reminded, 1);

    // Second run on same date
    const result2 = await runGraceReminders();
    assert.strictEqual(result2.reminded, 0, 'Second run on same day must not send duplicate reminder email');
    assert.strictEqual(result2.skippedSameDay, 1);
  });

  // Test 9: Daily job without the correct bearer secret sends nothing
  it('9. Daily job without the correct bearer secret sends nothing', async () => {
    // Missing header
    const resNoAuth = await request(app).post('/api/jobs/daily');
    assert.strictEqual(resNoAuth.status, 401);

    // Invalid secret
    const resWrongAuth = await request(app)
      .post('/api/jobs/daily')
      .set('Authorization', 'Bearer invalid_secret');
    assert.strictEqual(resWrongAuth.status, 401);

    // Correct secret returns 202 Accepted
    const resOk = await request(app)
      .post('/api/jobs/daily')
      .set('Authorization', `Bearer ${process.env.JOBS_SECRET}`);
    assert.strictEqual(resOk.status, 202);
  });

  // Test 10: Voucher request before email verified -> EMAIL_NOT_VERIFIED; before level confirmed -> LEVEL_NOT_CONFIRMED
  it('10. Voucher request before email verified -> EMAIL_NOT_VERIFIED; before level confirmed -> LEVEL_NOT_CONFIRMED', async () => {
    // Case A: Email not verified
    const unverifiedStudent = await User.create({
      email: 'unverified@example.com',
      role: ROLES.STUDENT,
      name: 'Unverified Student',
      emailVerified: false,
      confirmedLevel: 1,
      accountStatus: ACCOUNT_STATUS.ACTIVE
    });
    const cookieA = await getUserCookie(unverifiedStudent);

    const resA = await request(app)
      .post('/api/student/fees/voucher')
      .set('Cookie', cookieA)
      .send({ forMonth: '2026-11' });

    assert.strictEqual(resA.status, 403);
    assert.strictEqual(resA.body.error.code, 'EMAIL_NOT_VERIFIED');

    // Case B: Level not confirmed
    const unconfirmedStudent = await User.create({
      email: 'unconfirmed@example.com',
      role: ROLES.STUDENT,
      name: 'Unconfirmed Student',
      emailVerified: true,
      confirmedLevel: null,
      accountStatus: ACCOUNT_STATUS.ACTIVE
    });
    const cookieB = await getUserCookie(unconfirmedStudent);

    const resB = await request(app)
      .post('/api/student/fees/voucher')
      .set('Cookie', cookieB)
      .send({ forMonth: '2026-11' });

    assert.strictEqual(resB.status, 403);
    assert.strictEqual(resB.body.error.code, 'LEVEL_NOT_CONFIRMED');
  });

  // Test 11: Admin payments list for the "pending" filter uses the {status, createdAt} index (show explain())
  it('11. Admin payments list for the "pending" filter uses the {status, createdAt} index (show explain())', async () => {
    // Ensure indexes are synced
    await Payment.syncIndexes();

    const explainResult = await Payment.find({ status: 'pending' })
      .sort({ createdAt: 1 })
      .explain('executionStats');

    // Winning plan should use index scan (IXSCAN)
    const winningPlan = explainResult.queryPlanner.winningPlan;
    const planJson = JSON.stringify(winningPlan);

    assert.ok(
      planJson.includes('IXSCAN') || planJson.includes('status_1_createdAt_1'),
      'Query must utilize index scan on { status: 1, createdAt: 1 }'
    );
  });
});
