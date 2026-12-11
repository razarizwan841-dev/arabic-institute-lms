// classes.test.js – M3 (Classes & Attendance) acceptance tests
// Uses the real Express app (app.js) via SuperTest, in-memory MongoDB and OTP login.
// Classes are Batches (Naming Overrides): Batch + Attendance models only.

const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

// Test environment variables (same as the other suites)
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
const { ROLES, ACCOUNT_STATUS, OTP_PURPOSES } = require('../config/constants');

let mongoServer;
let levelCounter = 0;

before(async () => {
  mongoServer = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  const uri = mongoServer.getUri();
  process.env.MONGODB_URI = uri;
  await mongoose.connect(uri);
  // Build the Attendance unique index (batchId + userId + date).
  await Promise.all([Level.init(), Batch.init(), Attendance.init()]);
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

  // Admin/Founder need a second TOTP step before the session cookie is issued.
  if (!cookie && res.body.data?.twoFactorRequired) {
    assert.ok(plainTotpSecret, 'Admin login needs a TOTP secret');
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
  return { user, cookie };
}

async function createLevel(name = 'Level X') {
  levelCounter += 1;
  return Level.create({
    number: levelCounter,
    category: 'basic',
    fee: 5000,
    title: { en: name, ur: name, ar: name }
  });
}

async function createBatch({ teacher, students = [], name = 'Batch X', schedule } = {}) {
  const level = await createLevel();
  return Batch.create({
    name,
    levelId: level._id,
    teacherId: teacher._id,
    students: students.map((student) => student._id),
    schedule: schedule || {
      daysOfWeek: [1, 3],
      startTime: '18:00',
      endTime: '19:00',
      timezone: 'Asia/Karachi'
    },
    zoomMeetingId: 'zoom-secret-meeting-id',
    zoomJoinUrl: 'https://zoom.example.test/j/123456'
  });
}

function schedulePayload() {
  return {
    daysOfWeek: [1, 3],
    startTime: '18:00',
    endTime: '19:00',
    timezone: 'Asia/Karachi'
  };
}

function assertNoUrlLeak(body, { allowJoinUrl = false } = {}) {
  const text = JSON.stringify(body);
  assert.ok(!text.includes('zoom-secret-meeting-id'), 'zoomMeetingId must never be returned');
  assert.ok(!text.includes('startUrl'), 'startUrl must not appear in this response');
  if (!allowJoinUrl) {
    assert.ok(!text.includes('joinUrl'), 'joinUrl must not appear in this response');
  }
}

describe('M3 – Classes & Attendance acceptance tests', () => {
  it('A locked student calling join gets 403 LOCKED and never receives a URL', async () => {
    const { user: teacher } = await createUserAndLogin(ROLES.TEACHER, 'locked.teacher@example.com');
    const { user: student, cookie: studentCookie } = await createUserAndLogin(
      ROLES.STUDENT,
      'locked.student@example.com',
      { nextFeeDueDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000) }
    );
    const batch = await createBatch({ teacher, students: [student], name: 'Locked Batch' });

    const res = await request(app)
      .post(`/api/classes/${batch._id}/join`)
      .set('Cookie', studentCookie)
      .send();

    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.error.code, 'LOCKED');
    assert.ok(!('joinUrl' in (res.body.data || {})), 'Locked student must not receive joinUrl');
    assert.ok(!JSON.stringify(res.body).includes('zoom.example.test'));
  });

  it('A student not in the batch cannot join it', async () => {
    const { user: teacher } = await createUserAndLogin(ROLES.TEACHER, 'member.teacher@example.com');
    const { cookie: studentCookie } = await createUserAndLogin(
      ROLES.STUDENT,
      'outsider.student@example.com'
    );
    const batch = await createBatch({ teacher, name: 'Members Only Batch' });

    const res = await request(app)
      .post(`/api/classes/${batch._id}/join`)
      .set('Cookie', studentCookie)
      .send();

    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.error.code, 'FORBIDDEN');
    assertNoUrlLeak(res.body, { allowJoinUrl: false });
  });

  it("A teacher who is not the batch's teacher/substitute cannot get start_url", async () => {
    const { user: owner } = await createUserAndLogin(ROLES.TEACHER, 'owner.teacher@example.com');
    const { cookie: otherCookie } = await createUserAndLogin(
      ROLES.TEACHER,
      'other.teacher@example.com'
    );
    const batch = await createBatch({ teacher: owner, name: 'Owned Batch' });

    const res = await request(app)
      .post(`/api/classes/${batch._id}/join`)
      .set('Cookie', otherCookie)
      .send();

    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.error.code, 'FORBIDDEN');
    assert.ok(!('startUrl' in (res.body.data || {})), 'Non-owner teacher must not get start_url');
    assert.ok(!JSON.stringify(res.body).includes('zoom.example.test'));
  });

  it('start_url and zoomMeetingId appear in no log and no other response', async () => {
    const { user: teacher, cookie: teacherCookie } = await createUserAndLogin(
      ROLES.TEACHER,
      'leak.teacher@example.com'
    );
    const { user: student, cookie: studentCookie } = await createUserAndLogin(
      ROLES.STUDENT,
      'leak.student@example.com'
    );
    const batch = await createBatch({ teacher, students: [student], name: 'Leak Check Batch' });

    const logs = [];
    const originalLog = console.log;
    const originalError = console.error;
    console.log = (...args) => {
      logs.push(args.map(String).join(' '));
      originalLog(...args);
    };
    console.error = (...args) => {
      logs.push(args.map(String).join(' '));
      originalError(...args);
    };

    try {
      const listRes = await request(app).get('/api/classes').set('Cookie', teacherCookie);
      assert.strictEqual(listRes.status, 200);
      assertNoUrlLeak(listRes.body);

      const getRes = await request(app)
        .get(`/api/classes/${batch._id}`)
        .set('Cookie', teacherCookie);
      assert.strictEqual(getRes.status, 200);
      assertNoUrlLeak(getRes.body);

      const joinRes = await request(app)
        .post(`/api/classes/${batch._id}/join`)
        .set('Cookie', studentCookie)
        .send();
      assert.strictEqual(joinRes.status, 200);
      assert.ok(joinRes.body.data.joinUrl, 'Student join should return joinUrl');
      assertNoUrlLeak(joinRes.body, { allowJoinUrl: true });
    } finally {
      console.log = originalLog;
      console.error = originalError;
    }

    assert.ok(!logs.join('\n').includes('zoom-secret-meeting-id'), 'zoomMeetingId must not be logged');
    assert.ok(!logs.join('\n').includes('startUrl'), 'start_url must not be logged');
  });

  it('Two overlapping batches return a warning', async () => {
    const { user: teacher, cookie } = await createUserAndLogin(
      ROLES.TEACHER,
      'overlap.teacher@example.com'
    );
    const level = await createLevel();

    const first = await request(app)
      .post('/api/classes')
      .set('Cookie', cookie)
      .send({ name: 'Overlap A', levelId: level._id, schedule: schedulePayload() });
    assert.strictEqual(first.status, 201);

    const second = await request(app)
      .post('/api/classes')
      .set('Cookie', cookie)
      .send({ name: 'Overlap B', levelId: level._id, schedule: schedulePayload() });

    assert.strictEqual(second.status, 201);
    assert.ok(Array.isArray(second.body.warnings), 'warnings array should be present');
    assert.ok(second.body.warnings.length > 0, 'Overlapping schedule should produce a warning');
    assert.strictEqual(second.body.warnings[0].code, 'OVERLAP');
  });

  it('Creating a class with a student already in an overlapping batch returns STUDENT_OVERLAP', async () => {
    const { user: teacher, cookie } = await createUserAndLogin(
      ROLES.TEACHER,
      'student.overlap.teacher@example.com'
    );
    const { user: student } = await createUserAndLogin(
      ROLES.STUDENT,
      'student.overlap.student@example.com'
    );
    const level = await createLevel();

    const first = await request(app)
      .post('/api/classes')
      .set('Cookie', cookie)
      .send({
        name: 'Student Overlap A',
        levelId: level._id,
        students: [String(student._id)],
        schedule: schedulePayload()
      });
    assert.strictEqual(first.status, 201);

    const second = await request(app)
      .post('/api/classes')
      .set('Cookie', cookie)
      .send({
        name: 'Student Overlap B',
        levelId: level._id,
        students: [String(student._id)],
        schedule: schedulePayload()
      });

    assert.strictEqual(second.status, 201, 'warnings must not block class creation');
    assert.ok(Array.isArray(second.body.warnings), 'warnings array should be present');
    const warning = second.body.warnings.find((entry) => entry.code === 'STUDENT_OVERLAP');
    assert.ok(warning, 'STUDENT_OVERLAP warning expected');
    assert.strictEqual(String(warning.studentId), String(student._id));

    const created = await Batch.find({ name: { $in: ['Student Overlap A', 'Student Overlap B'] } }).lean();
    assert.strictEqual(created.length, 2, 'both classes must be created despite the warning');
    assert.strictEqual(String(warning.batchId), String(created.find((b) => b.name === 'Student Overlap A')._id));
  });

  it('Teacher responses contain no student phone/whatsapp/email', async () => {
    const { user: teacher, cookie: teacherCookie } = await createUserAndLogin(
      ROLES.TEACHER,
      'roster.teacher@example.com'
    );
    const { user: student } = await createUserAndLogin(ROLES.STUDENT, 'private.student@example.com', {
      phone: '+920000000001'
    });
    const batch = await createBatch({ teacher, students: [student], name: 'Roster Batch' });

    const res = await request(app)
      .get(`/api/classes/${batch._id}/roster`)
      .set('Cookie', teacherCookie);

    assert.strictEqual(res.status, 200);
    const text = JSON.stringify(res.body);
    assert.ok(!text.includes('private.student@example.com'), 'Email must be hidden');
    assert.ok(!text.includes('+920000000001'), 'Phone must be hidden');
    assert.ok(!text.includes('whatsapp'), 'WhatsApp must be hidden');
    assert.deepStrictEqual(Object.keys(res.body.data[0]).sort(), ['id', 'name']);
  });

  it('Teacher approves a leave, then Admin tries -> CONFLICT (unless override with X-Reauth + reason)', async () => {
    const { user: teacher, cookie: teacherCookie } = await createUserAndLogin(
      ROLES.TEACHER,
      'leave.teacher@example.com'
    );
    const { user: student, cookie: studentCookie } = await createUserAndLogin(
      ROLES.STUDENT,
      'leave.student@example.com'
    );
    const { cookie: adminCookie } = await createUserAndLogin(ROLES.ADMIN, 'leave.admin@example.com');
    const batch = await createBatch({ teacher, students: [student], name: 'Leave Batch' });
    const date = '2026-11-20';

    const requestLeave = await request(app)
      .post(`/api/classes/${batch._id}/leave`)
      .set('Cookie', studentCookie)
      .send({ date, reason: 'Medical' });
    assert.strictEqual(requestLeave.status, 201);
    assert.strictEqual(requestLeave.body.data.leaveStatus, 'pending');

    const teacherDecision = await request(app)
      .post(`/api/classes/${batch._id}/leave`)
      .set('Cookie', teacherCookie)
      .send({ studentId: student._id, date, decision: 'approved' });
    assert.strictEqual(teacherDecision.status, 200);
    assert.strictEqual(teacherDecision.body.data.leaveStatus, 'approved');

    const adminDecision = await request(app)
      .post(`/api/classes/${batch._id}/leave`)
      .set('Cookie', adminCookie)
      .send({ studentId: student._id, date, decision: 'approved' });
    assert.strictEqual(adminDecision.status, 409);
    assert.strictEqual(adminDecision.body.error.code, 'CONFLICT');
  });

  it('A student cannot create an attendance record with status present', async () => {
    const { user: teacher } = await createUserAndLogin(ROLES.TEACHER, 'att.teacher@example.com');
    const { user: student, cookie: studentCookie } = await createUserAndLogin(
      ROLES.STUDENT,
      'att.student@example.com'
    );
    const batch = await createBatch({ teacher, students: [student], name: 'Attendance Guard Batch' });

    const res = await request(app)
      .post(`/api/classes/${batch._id}/attendance`)
      .set('Cookie', studentCookie)
      .send({ studentId: student._id, status: 'present' });

    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.error.code, 'FORBIDDEN');
    assert.strictEqual(await Attendance.countDocuments({}), 0);
  });

  it('Creating a second attendance record for the same batch/student/date fails (unique index)', async () => {
    const { user: teacher, cookie: teacherCookie } = await createUserAndLogin(
      ROLES.TEACHER,
      'unique.teacher@example.com'
    );
    const { user: student } = await createUserAndLogin(ROLES.STUDENT, 'unique.student@example.com');
    const batch = await createBatch({ teacher, students: [student], name: 'Unique Attendance Batch' });
    const payload = {
      date: '2026-11-21',
      records: [{ studentId: student._id, status: 'present' }]
    };

    const first = await request(app)
      .post(`/api/classes/${batch._id}/attendance`)
      .set('Cookie', teacherCookie)
      .send(payload);
    assert.strictEqual(first.status, 201);

    const second = await request(app)
      .post(`/api/classes/${batch._id}/attendance`)
      .set('Cookie', teacherCookie)
      .send(payload);
    assert.strictEqual(second.status, 409);
    assert.strictEqual(second.body.error.code, 'CONFLICT');
  });
});
