// admin-teacher-summary.test.js – ATS-S1 teacher-wise summary + dashboard head counts
const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_super_secure_32_characters_minimum';
process.env.TOTP_ENC_KEY = Buffer.from('0123456789abcdef0123456789abcdef').toString('base64');
process.env.OTP_SECRET = Buffer.from('0123456789abcdef0123456789abcdef').toString('base64');
process.env.OTP_TTL_MINUTES = '10';
process.env.OTP_MAX_ATTEMPTS = '5';
process.env.OTP_RESEND_COOLDOWN_SECONDS = '2';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';

const app = require('../app');
const { User, Session, Otp, Level, Batch, Setting } = require('../models');
const sessionService = require('../services/sessionService');
const { ROLES, ACCOUNT_STATUS, BATCH_STATUS, CLASS_MODES } = require('../config/constants');

let mongoServer;

before(async () => {
  mongoServer = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  const uri = mongoServer.getUri();
  process.env.MONGODB_URI = uri;
  await mongoose.connect(uri);
});

after(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Session.deleteMany({}),
    Otp.deleteMany({}),
    Level.deleteMany({}),
    Setting.deleteMany({}),
    Batch.deleteMany({})
  ]);
});

async function createSessionToken(user) {
  const session = await sessionService.createSession({
    userId: user._id,
    role: user.role,
    ip: '127.0.0.1'
  });
  return session.token;
}

async function createUser({ email, role, name, phone, accountStatus = ACCOUNT_STATUS.ACTIVE }) {
  return User.create({
    email,
    role,
    name,
    phone,
    gender: 'male',
    accountStatus,
    emailVerified: true
  });
}

async function createLevel() {
  return Level.create({
    number: 1,
    category: 'basic',
    fee: 1000,
    title: { en: 'Level One', ur: 'Level One', ar: 'Level One' }
  });
}

async function createBatch({ teacher, level, students = [], name, classMode, status = BATCH_STATUS.ACTIVE }) {
  return Batch.create({
    name,
    levelId: level._id,
    teacherId: teacher._id,
    students: students.map((student) => student._id),
    classMode,
    status,
    schedule: { daysOfWeek: [1], startTime: '18:00', endTime: '19:00', timezone: 'Asia/Karachi' }
  });
}

async function getSummary(token) {
  return request(app).get('/api/admin/teachers/summary').set('Cookie', `token=${token}`);
}

describe('ATS-S1 – admin teacher summary + dashboard counts', () => {
  it('1. summary counts group/1-to-1 and excludes completed batches', async () => {
    const admin = await createUser({ email: 'ats-admin@example.com', role: ROLES.ADMIN, name: 'ATS Admin' });
    const adminToken = await createSessionToken(admin);
    const teacher = await createUser({ email: 'ats-teacher@example.com', role: ROLES.TEACHER, name: 'ATS Teacher' });
    const level = await createLevel();
    const s1 = await createUser({ email: 'ats-s1@example.com', role: ROLES.STUDENT, name: 'Student One' });
    const s2 = await createUser({ email: 'ats-s2@example.com', role: ROLES.STUDENT, name: 'Student Two' });
    const s3 = await createUser({ email: 'ats-s3@example.com', role: ROLES.STUDENT, name: 'Student Three' });

    const groupBatch = await createBatch({
      teacher, level, students: [s1, s2], name: 'Group Batch', classMode: CLASS_MODES.GROUP
    });
    const o2oBatch = await createBatch({
      teacher, level, students: [s3], name: 'One To One Batch', classMode: CLASS_MODES.ONE_TO_ONE
    });
    await createBatch({
      teacher, level, students: [s1], name: 'Completed Batch', classMode: CLASS_MODES.GROUP,
      status: BATCH_STATUS.COMPLETED
    });

    const res = await getSummary(adminToken);
    assert.strictEqual(res.status, 200);
    const entry = (res.body.data || []).find((item) => item.id === String(teacher._id));
    assert.ok(entry, 'teacher should appear in summary');
    assert.strictEqual(entry.batchCount, 2);
    assert.strictEqual(entry.groupCount, 1);
    assert.strictEqual(entry.oneToOneCount, 1);
    assert.strictEqual(entry.batches.length, 2);

    const names = entry.batches.map((batch) => batch.name);
    assert.ok(names.includes('Group Batch'));
    assert.ok(names.includes('One To One Batch'));
    assert.ok(!names.includes('Completed Batch'), 'completed batch must be excluded');

    const group = entry.batches.find((batch) => batch.id === String(groupBatch._id));
    assert.strictEqual(group.classMode, 'group');
    assert.strictEqual(group.studentCount, 2);
    const oneToOne = entry.batches.find((batch) => batch.id === String(o2oBatch._id));
    assert.strictEqual(oneToOne.classMode, 'one_to_one');
    assert.strictEqual(oneToOne.studentCount, 1);
  });

  it('2. summary exposes no email/phone and batch items only id/name/classMode/studentCount', async () => {
    const admin = await createUser({ email: 'ats-admin2@example.com', role: ROLES.ADMIN, name: 'ATS Admin 2' });
    const adminToken = await createSessionToken(admin);
    const teacher = await createUser({
      email: 'ats-teacher2@example.com', role: ROLES.TEACHER, name: 'ATS Teacher 2', phone: '03001112222'
    });
    const level = await createLevel();
    const student = await createUser({
      email: 'ats-student2@example.com', role: ROLES.STUDENT, name: 'Private Student', phone: '03003334444'
    });
    await createBatch({
      teacher, level, students: [student], name: 'Private Batch', classMode: CLASS_MODES.GROUP
    });

    const res = await getSummary(adminToken);
    assert.strictEqual(res.status, 200);

    const text = JSON.stringify(res.body);
    assert.ok(!text.includes(teacher.email), 'teacher email must be absent');
    assert.ok(!text.includes(teacher.phone), 'teacher phone must be absent');
    assert.ok(!text.includes(student.email), 'student email must be absent');
    assert.ok(!text.includes(student.phone), 'student phone must be absent');
    assert.ok(!text.includes(String(student._id)), 'student id must not leak in batch items');

    const entry = (res.body.data || []).find((item) => item.id === String(teacher._id));
    assert.ok(entry);
    entry.batches.forEach((batch) => {
      assert.deepStrictEqual(
        Object.keys(batch).sort(),
        ['classMode', 'id', 'name', 'studentCount'],
        'batch items expose only id/name/classMode/studentCount'
      );
    });
  });

  it('3. dashboard returns totalStudents/totalTeachers (active only) and keeps existing keys', async () => {
    const admin = await createUser({ email: 'ats-admin3@example.com', role: ROLES.ADMIN, name: 'ATS Admin 3' });
    const adminToken = await createSessionToken(admin);

    await createUser({ email: 'ats-a1@example.com', role: ROLES.STUDENT, name: 'Active A' });
    await createUser({ email: 'ats-a2@example.com', role: ROLES.STUDENT, name: 'Active B' });
    await createUser({ email: 'ats-a3@example.com', role: ROLES.STUDENT, name: 'Active C' });
    await createUser({
      email: 'ats-suspended@example.com', role: ROLES.STUDENT, name: 'Suspended',
      accountStatus: ACCOUNT_STATUS.SUSPENDED
    });
    await createUser({ email: 'ats-t1@example.com', role: ROLES.TEACHER, name: 'Active T1' });
    await createUser({ email: 'ats-t2@example.com', role: ROLES.TEACHER, name: 'Active T2' });
    await createUser({
      email: 'ats-t3@example.com', role: ROLES.TEACHER, name: 'Deactivated T3',
      accountStatus: ACCOUNT_STATUS.DEACTIVATED
    });

    const res = await request(app).get('/api/admin/dashboard').set('Cookie', `token=${adminToken}`);
    assert.strictEqual(res.status, 200);
    const data = res.body.data;

    assert.strictEqual(data.totalStudents, 3, 'totalStudents counts active students only');
    assert.strictEqual(data.totalTeachers, 2, 'totalTeachers counts active teachers only');

    // Regression – existing dashboard keys stay intact
    assert.strictEqual(data.newStudents, 4, '30-day newStudents counts every student (incl. suspended)');
    assert.ok(data.pendingReceipts && typeof data.pendingReceipts.total === 'number');
    assert.ok(typeof data.pendingReceipts.over48h === 'number');
    assert.ok(typeof data.pendingLeavesOver24h === 'number');
    assert.ok(typeof data.todaysClasses === 'number');
    assert.ok(typeof data.newPreRegistrations === 'number');
  });

  it('4. student and teacher get 403, founder gets 200', async () => {
    const student = await createUser({ email: 'ats-s403@example.com', role: ROLES.STUDENT, name: 'Student 403' });
    const studentToken = await createSessionToken(student);
    const teacher = await createUser({ email: 'ats-t403@example.com', role: ROLES.TEACHER, name: 'Teacher 403' });
    const teacherToken = await createSessionToken(teacher);
    const founder = await createUser({ email: 'ats-founder@example.com', role: ROLES.FOUNDER, name: 'ATS Founder' });
    const founderToken = await createSessionToken(founder);

    const studentRes = await getSummary(studentToken);
    assert.strictEqual(studentRes.status, 403);

    const teacherRes = await getSummary(teacherToken);
    assert.strictEqual(teacherRes.status, 403);

    const unauthRes = await request(app).get('/api/admin/teachers/summary');
    assert.strictEqual(unauthRes.status, 401);

    const founderRes = await getSummary(founderToken);
    assert.strictEqual(founderRes.status, 200, 'founder inherits admin access');
  });

  it('5. teacher without batches appears with batchCount 0 and empty batches', async () => {
    const admin = await createUser({ email: 'ats-admin5@example.com', role: ROLES.ADMIN, name: 'ATS Admin 5' });
    const adminToken = await createSessionToken(admin);
    await createUser({ email: 'ats-empty@example.com', role: ROLES.TEACHER, name: 'No Batch Teacher' });

    const res = await getSummary(adminToken);
    assert.strictEqual(res.status, 200);
    const entry = (res.body.data || []).find((item) => item.name === 'No Batch Teacher');
    assert.ok(entry, 'zero-batch teacher must still be listed');
    assert.strictEqual(entry.batchCount, 0);
    assert.deepStrictEqual(entry.batches, []);
    assert.strictEqual(entry.groupCount, 0);
    assert.strictEqual(entry.oneToOneCount, 0);
  });
});
