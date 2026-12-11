// leaves.test.js – L2 leave and admin attendance tests
// Uses real Express app, in-memory MongoDB and OTP login.

const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_super_secure_32_characters_minimum';
process.env.TOTP_ENC_KEY = Buffer.from('0123456789abcdef0123456789abcdef').toString('base64');
process.env.OTP_SECRET = Buffer.from('0123456789abcdef0123456789abcdef').toString('base64');
process.env.OTP_TTL_MINUTES = '10';
process.env.OTP_MAX_ATTEMPTS = '5';
process.env.OTP_RESEND_COOLDOWN_SECONDS = '2';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';

const app = require('../app');
const { User, Otp, Level, Batch, Attendance } = require('../models');
const otpService = require('../services/otpService');
const totpService = require('../services/totpService');
const { ROLES, ACCOUNT_STATUS, OTP_PURPOSES, BATCH_STATUS } = require('../config/constants');

let mongoServer;
let levelCounter = 0;

before(async () => {
  mongoServer = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  const uri = mongoServer.getUri();
  process.env.MONGODB_URI = uri;
  await mongoose.connect(uri);
  await Promise.all([User.init(), Level.init(), Batch.init(), Attendance.init()]);
});

after(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

beforeEach(async () => {
  levelCounter = 0;
  await Promise.all([
    Attendance.deleteMany({}),
    Batch.deleteMany({}),
    Level.deleteMany({}),
    User.deleteMany({}),
    Otp.deleteMany({})
  ]);
});

async function createUser(role, email, extra = {}) {
  return User.create({
    email,
    role,
    name: `${role} user`,
    gender: 'male',
    accountStatus: ACCOUNT_STATUS.ACTIVE,
    emailVerified: true,
    ...extra
  });
}

async function login(user, plainTotpSecret) {
  const { plainCode } = await otpService.requestOtp({
    email: user.email,
    purpose: OTP_PURPOSES.LOGIN,
    ip: '127.0.0.1'
  });
  const res = await request(app)
    .post('/api/auth/login/verify-otp')
    .send({ email: user.email, code: plainCode });
  assert.strictEqual(res.status, 200, 'OTP login should succeed');

  let cookie = res.headers['set-cookie'];
  if (!cookie && res.body.data?.twoFactorRequired) {
    const totpRes = await request(app)
      .post('/api/auth/admin/verify-totp')
      .send({
        challengeToken: res.body.data.challengeToken,
        code: totpService.generateTotpToken(plainTotpSecret)
      });
    assert.strictEqual(totpRes.status, 200, 'TOTP verification should succeed');
    cookie = totpRes.headers['set-cookie'];
  }
  assert.ok(cookie, 'Login should set a session cookie');
  return cookie;
}

async function createUserAndLogin(role, email, extra = {}) {
  let plainTotpSecret;
  const userData = { ...extra };
  if (role === ROLES.ADMIN || role === ROLES.FOUNDER) {
    plainTotpSecret = totpService.generateTotpSecret();
    userData.totpEnabled = true;
    userData.totpSecret = totpService.encryptTotpSecret(plainTotpSecret);
  }
  const user = await createUser(role, email, userData);
  const cookie = await login(user, plainTotpSecret);
  return { user, cookie, plainTotpSecret };
}

async function createLevel() {
  levelCounter += 1;
  return Level.create({
    number: levelCounter,
    category: 'basic',
    fee: 5000,
    title: { en: `Level ${levelCounter}`, ur: `Level ${levelCounter}`, ar: `Level ${levelCounter}` }
  });
}

async function createBatch({ teacher, students = [], name = 'Batch X' }) {
  const level = await createLevel();
  return Batch.create({
    name,
    levelId: level._id,
    teacherId: teacher._id,
    students: students.map((student) => student._id),
    schedule: {
      daysOfWeek: [1, 3],
      startTime: '18:00',
      endTime: '19:00',
      timezone: 'Asia/Karachi'
    },
    status: BATCH_STATUS.ACTIVE
  });
}

function makeReauthToken(user) {
  return jwt.sign(
    { userId: user._id.toString(), purpose: 'reauth' },
    process.env.JWT_SECRET,
    { expiresIn: '5m' }
  );
}

describe('Leave endpoints (L2)', () => {
  it('Student creates a leave and duplicate returns 409', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'leave.teacher.l2@example.com');
    const { user: student, cookie } = await createUserAndLogin(
      ROLES.STUDENT,
      'leave.student.l2@example.com'
    );
    await createBatch({ teacher, students: [student], name: 'Leave Batch' });

    const first = await request(app)
      .post('/api/student/leaves')
      .set('Cookie', cookie)
      .send({ date: '2026-11-20', reason: 'Medical' });
    assert.strictEqual(first.status, 201);
    assert.strictEqual(first.body.data.leaveStatus, 'pending');
    assert.strictEqual(first.body.data.status, 'leave');

    const duplicate = await request(app)
      .post('/api/student/leaves')
      .set('Cookie', cookie)
      .send({ date: '2026-11-20', reason: 'Again' });
    assert.strictEqual(duplicate.status, 409);
    assert.strictEqual(duplicate.body.error.code, 'CONFLICT');
  });

  it('Teacher lists only own leaves and can decide once', async () => {
    const { user: teacherA, cookie: cookieA } = await createUserAndLogin(
      ROLES.TEACHER,
      'leave.teacher.a.l2@example.com'
    );
    const { user: teacherB } = await createUserAndLogin(ROLES.TEACHER, 'leave.teacher.b.l2@example.com');
    const studentA = await createUser(ROLES.STUDENT, 'leave.student.a.l2@example.com');
    const studentB = await createUser(ROLES.STUDENT, 'leave.student.b.l2@example.com');

    const batchA = await createBatch({ teacher: teacherA, students: [studentA], name: 'Leave Batch A' });
    const batchB = await createBatch({ teacher: teacherB, students: [studentB], name: 'Leave Batch B' });

    const leaveA = await Attendance.create({
      batchId: batchA._id,
      userId: studentA._id,
      date: new Date('2026-11-20T00:00:00.000Z'),
      status: 'leave',
      leaveStatus: 'pending',
      leaveReason: 'Medical A'
    });
    await Attendance.create({
      batchId: batchB._id,
      userId: studentB._id,
      date: new Date('2026-11-20T00:00:00.000Z'),
      status: 'leave',
      leaveStatus: 'pending',
      leaveReason: 'Medical B'
    });

    const list = await request(app)
      .get('/api/teacher/leaves?status=pending')
      .set('Cookie', cookieA);
    assert.strictEqual(list.status, 200);
    const ids = list.body.data.map((item) => String(item._id));
    assert.ok(ids.includes(String(leaveA._id)));
    assert.strictEqual(list.body.data.length, 1);

    const approve = await request(app)
      .patch(`/api/teacher/leaves/${leaveA._id}`)
      .set('Cookie', cookieA)
      .send({ decision: 'approved' });
    assert.strictEqual(approve.status, 200);
    assert.strictEqual(approve.body.data.leaveStatus, 'approved');

    const duplicate = await request(app)
      .patch(`/api/teacher/leaves/${leaveA._id}`)
      .set('Cookie', cookieA)
      .send({ decision: 'rejected' });
    assert.strictEqual(duplicate.status, 409);
    assert.strictEqual(duplicate.body.error.code, 'CONFLICT');
  });

  it('Admin leave decision requires X-Reauth', async () => {
    const { user: admin, cookie } = await createUserAndLogin(ROLES.ADMIN, 'leave.admin.l2@example.com');
    const teacher = await createUser(ROLES.TEACHER, 'leave.teacher.admin.l2@example.com');
    const student = await createUser(ROLES.STUDENT, 'leave.student.admin.l2@example.com');
    const batch = await createBatch({ teacher, students: [student], name: 'Admin Leave Batch' });
    const leave = await Attendance.create({
      batchId: batch._id,
      userId: student._id,
      date: new Date('2026-11-20T00:00:00.000Z'),
      status: 'leave',
      leaveStatus: 'pending'
    });

    const withoutReauth = await request(app)
      .patch(`/api/admin/leaves/${leave._id}`)
      .set('Cookie', cookie)
      .send({ decision: 'approved' });
    assert.strictEqual(withoutReauth.status, 403);
    assert.strictEqual(withoutReauth.body.error.code, 'REAUTH_REQUIRED');
  });

  it('Admin attendance view returns only studentId, name and status', async () => {
    const { user: admin, cookie } = await createUserAndLogin(ROLES.ADMIN, 'attendance.admin.l2@example.com');
    const teacher = await createUser(ROLES.TEACHER, 'attendance.teacher.l2@example.com');
    const student = await createUser(ROLES.STUDENT, 'attendance.student.l2@example.com', {
      name: 'Attendance Student',
      phone: '+920000000077',
      email: 'attendance.student.l2@example.com'
    });
    const batch = await createBatch({ teacher, students: [student], name: 'Attendance Batch' });
    await Attendance.create({
      batchId: batch._id,
      userId: student._id,
      date: new Date('2026-11-20T00:00:00.000Z'),
      status: 'present'
    });

    const res = await request(app)
      .get(`/api/admin/batches/${batch._id}/attendance?date=2026-11-20`)
      .set('Cookie', cookie);

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.length, 1);
    assert.deepStrictEqual(Object.keys(res.body.data[0]).sort(), ['name', 'status', 'studentId']);
    assert.strictEqual(res.body.data[0].status, 'present');

    const text = JSON.stringify(res.body);
    assert.ok(!text.includes('attendance.student.l2@example.com'), 'Email must not be returned');
    assert.ok(!text.includes('+920000000077'), 'Phone must not be returned');
  });
});
