// admin-options.test.js – N4-UX2 Admin batches + students options endpoints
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
const { ROLES, ACCOUNT_STATUS } = require('../config/constants');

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

async function createAdmin() {
  return User.create({
    email: 'admin-options@example.com',
    role: ROLES.ADMIN,
    name: 'Admin Options',
    gender: 'male',
    accountStatus: ACCOUNT_STATUS.ACTIVE,
    emailVerified: true
  });
}

async function createStudent() {
  return User.create({
    email: 'student-options@example.com',
    role: ROLES.STUDENT,
    name: 'Student Options',
    gender: 'male',
    accountStatus: ACCOUNT_STATUS.ACTIVE,
    emailVerified: true
  });
}

describe('Admin options for notify (N4-UX2)', () => {
  it('admin GET /api/admin/batches returns only active batches with teacherId/student ids (no PII/zoom)', async () => {
    const admin = await createAdmin();
    const adminToken = await createSessionToken(admin);

    const teacher = await User.create({
      email: 'batch.teacher.options@example.com',
      role: ROLES.TEACHER,
      name: 'Batch Teacher Options',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const level = await Level.create({
      number: 1,
      category: 'basic',
      fee: 1000,
      title: { en: 'Level One', ur: 'Level One', ar: 'Level One' }
    });

    const activeBatch = await Batch.create({
      name: 'Active Batch',
      levelId: level._id,
      teacherId: teacher._id,
      students: [],
      status: 'active',
      classMode: 'group'
    });

    const completedBatch = await Batch.create({
      name: 'Completed Batch',
      levelId: level._id,
      teacherId: teacher._id,
      students: [],
      status: 'completed',
      classMode: 'group'
    });

    const res = await request(app).get('/api/admin/batches').set('Cookie', `token=${adminToken}`);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.length, 1);

    const batch = res.body.data[0];
    assert.strictEqual(batch.name, 'Active Batch');
    assert.ok(batch.id);
    assert.strictEqual(String(batch.levelId), String(level._id));
    assert.ok(batch.levelName, 'levelName should be present');
    assert.strictEqual(batch.classMode, 'group');
    assert.strictEqual(batch.status, 'active');

    // BT-S1: the admin edit form needs teacherId + student ids (ids only, no names/emails/zoom)
    assert.strictEqual(batch.teacherId, String(teacher._id));
    assert.ok(Array.isArray(batch.students), 'students ids array should be present');
    assert.ok(
      batch.students.every((id) => typeof id === 'string'),
      'students must be plain id strings'
    );

    const text = JSON.stringify(res.body);
    assert.ok(!text.includes('batch.teacher.options@example.com'), 'teacher email must not be returned');
    assert.ok(!text.includes('zoom'), 'zoom fields must not be returned');
    assert.ok(!text.includes(String(completedBatch._id)), 'completed batch must not be returned');
  });

  it('admin GET /api/admin/students/options returns only id + name for active students', async () => {
    const admin = await createAdmin();
    const adminToken = await createSessionToken(admin);

    const studentA = await User.create({
      email: 'opt.student.a@example.com',
      role: ROLES.STUDENT,
      name: 'Option Student A',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const studentB = await User.create({
      email: 'opt.student.b@example.com',
      role: ROLES.STUDENT,
      name: 'Option Student B',
      gender: 'female',
      accountStatus: ACCOUNT_STATUS.SUSPENDED,
      emailVerified: true
    });

    const res = await request(app).get('/api/admin/students/options').set('Cookie', `token=${adminToken}`);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.length, 1);

    assert.strictEqual(String(res.body.data[0].id), String(studentA._id));
    assert.strictEqual(res.body.data[0].name, 'Option Student A');

    const text = JSON.stringify(res.body);
    assert.ok(!text.includes('opt.student.a@example.com'), 'email must not be returned');
    assert.ok(!text.includes('opt.student.b@example.com'), 'email must not be returned');
  });

  it('student cannot access admin batches / students options (403)', async () => {
    const student = await createStudent();
    const studentToken = await createSessionToken(student);

    const batchesRes = await request(app).get('/api/admin/batches').set('Cookie', `token=${studentToken}`);
    assert.strictEqual(batchesRes.status, 403);

    const optionsRes = await request(app).get('/api/admin/students/options').set('Cookie', `token=${studentToken}`);
    assert.strictEqual(optionsRes.status, 403);
  });
});
