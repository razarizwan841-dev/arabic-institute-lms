// notification-target.test.js – N4-TGT2 Admin target teacher + all (students + teachers) + teacher options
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
const { User, Batch, Notification, Level } = require('../models');
const sessionService = require('../services/sessionService');
const { ROLES, ACCOUNT_STATUS } = require('../config/constants');

let mongoServer;
let levelCounter = 0;

before(async () => {
  mongoServer = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  const uri = mongoServer.getUri();
  process.env.MONGODB_URI = uri;
  await mongoose.connect(uri);
  await Promise.all([Level.init(), Batch.init(), Notification.init()]);
});

after(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Batch.deleteMany({}),
    Notification.deleteMany({}),
  ]);
});

async function createSessionToken(user) {
  const session = await sessionService.createSession({
    userId: user._id,
    role: user.role,
    ip: '127.0.0.1',
  });
  return session.token;
}

async function createUser({ email, name, role, accountStatus = ACCOUNT_STATUS.ACTIVE }) {
  return User.create({
    email,
    role,
    name,
    gender: 'male',
    accountStatus,
    emailVerified: true,
  });
}

describe('Notification targets (N4-TGT2)', () => {
  it('admin sends to teacher: 201, teacher bell par message with senderName/senderRole', async () => {
    const admin = await createUser({ email: 'tgt.admin@example.com', name: 'TGT Admin', role: ROLES.ADMIN });
    const teacher = await createUser({ email: 'tgt.teacher@example.com', name: 'TGT Teacher', role: ROLES.TEACHER });

    const sendRes = await request(app)
      .post('/api/admin/notifications')
      .set('Cookie', `token=${await createSessionToken(admin)}`)
      .send({
        target: { type: 'teacher', teacherId: String(teacher._id) },
        title: 'Staff meeting',
        message: 'Please join the staff meeting.',
      });
    assert.strictEqual(sendRes.status, 201);
    assert.strictEqual(sendRes.body.data.sentCount, 1);

    const bellRes = await request(app)
      .get('/api/notifications')
      .set('Cookie', `token=${await createSessionToken(teacher)}`)
      .query({ limit: 20 });
    assert.strictEqual(bellRes.status, 200);
    const found = bellRes.body.data.find((n) => n.message === 'Please join the staff meeting.');
    assert.ok(found, 'teacher should see the message');
    assert.strictEqual(found.senderName, 'TGT Admin');
    assert.strictEqual(found.senderRole, ROLES.ADMIN);
  });

  it('admin sends to all: students + teachers (active) dono ko message, sentCount sahi', async () => {
    const admin = await createUser({ email: 'tgt.admin2@example.com', name: 'TGT Admin 2', role: ROLES.ADMIN });
    const student1 = await createUser({ email: 'tgt.s1@example.com', name: 'TGT Student 1', role: ROLES.STUDENT });
    const student2 = await createUser({ email: 'tgt.s2@example.com', name: 'TGT Student 2', role: ROLES.STUDENT });
    const teacher1 = await createUser({ email: 'tgt.t1@example.com', name: 'TGT Teacher 1', role: ROLES.TEACHER });
    const suspendedTeacher = await createUser({
      email: 'tgt.t.suspended@example.com',
      name: 'TGT Suspended Teacher',
      role: ROLES.TEACHER,
      accountStatus: ACCOUNT_STATUS.SUSPENDED,
    });

    const sendRes = await request(app)
      .post('/api/admin/notifications')
      .set('Cookie', `token=${await createSessionToken(admin)}`)
      .send({
        target: { type: 'all' },
        title: 'Institute announcement',
        message: 'Institute will be closed tomorrow.',
      });
    assert.strictEqual(sendRes.status, 201);
    assert.strictEqual(sendRes.body.data.sentCount, 3); // 2 students + 1 active teacher

    for (const user of [student1, student2, teacher1]) {
      const bellRes = await request(app)
        .get('/api/notifications')
        .set('Cookie', `token=${await createSessionToken(user)}`)
        .query({ limit: 20 });
      const found = bellRes.body.data.find((n) => n.message === 'Institute will be closed tomorrow.');
      assert.ok(found, `${user.role} should see the announcement`);
      assert.strictEqual(found.senderName, 'TGT Admin 2');
      assert.strictEqual(found.senderRole, ROLES.ADMIN);
    }

    const suspendedBell = await request(app)
      .get('/api/notifications')
      .set('Cookie', `token=${await createSessionToken(suspendedTeacher)}`)
      .query({ limit: 20 });
    const suspendedFound = suspendedBell.status === 200
      ? suspendedBell.body.data.find((n) => n.message === 'Institute will be closed tomorrow.')
      : undefined;
    assert.strictEqual(suspendedFound, undefined, 'suspended teacher must not receive');
  });

  it('teacher cannot send to teacher target: 403 FORBIDDEN', async () => {
    const teacherA = await createUser({ email: 'tgt.ta@example.com', name: 'TGT Teacher A', role: ROLES.TEACHER });
    const teacherB = await createUser({ email: 'tgt.tb@example.com', name: 'TGT Teacher B', role: ROLES.TEACHER });

    const sendRes = await request(app)
      .post('/api/teacher/notifications')
      .set('Cookie', `token=${await createSessionToken(teacherA)}`)
      .send({
        target: { type: 'teacher', teacherId: String(teacherB._id) },
        title: 'Hello',
        message: 'Hello from teacher A.',
      });
    assert.strictEqual(sendRes.status, 403);
    assert.strictEqual(sendRes.body.error?.code, 'FORBIDDEN');
  });

  it('teacher cannot send to all target: 403 FORBIDDEN', async () => {
    const teacher = await createUser({ email: 'tgt.tall@example.com', name: 'TGT Teacher All', role: ROLES.TEACHER });

    const sendRes = await request(app)
      .post('/api/teacher/notifications')
      .set('Cookie', `token=${await createSessionToken(teacher)}`)
      .send({
        target: { type: 'all' },
        title: 'Hello',
        message: 'Hello to everyone.',
      });
    assert.strictEqual(sendRes.status, 403);
    assert.strictEqual(sendRes.body.error?.code, 'FORBIDDEN');
  });

  it('admin teachers/options returns only id + name for active teachers', async () => {
    const admin = await createUser({ email: 'tgt.opts.admin@example.com', name: 'TGT Opts Admin', role: ROLES.ADMIN });
    await createUser({ email: 'tgt.opts.t1@example.com', name: 'AAA Teacher', role: ROLES.TEACHER });
    await createUser({ email: 'tgt.opts.t2@example.com', name: 'BBB Teacher', role: ROLES.TEACHER });

    const listRes = await request(app)
      .get('/api/admin/teachers/options')
      .set('Cookie', `token=${await createSessionToken(admin)}`);
    assert.strictEqual(listRes.status, 200);
    assert.ok(Array.isArray(listRes.body.data));
    assert.strictEqual(listRes.body.data.length, 2);

    const sortedNames = listRes.body.data.map((t) => t.name);
    assert.deepStrictEqual(sortedNames, ['AAA Teacher', 'BBB Teacher']);
    for (const teacher of listRes.body.data) {
      assert.ok(teacher.id);
      assert.ok(teacher.name);
      assert.strictEqual(teacher.email, undefined);
      assert.strictEqual(teacher.phone, undefined);
    }

    const text = JSON.stringify(listRes.body);
    assert.ok(!text.includes('tgt.opts.t1@example.com'), 'email must not be returned');
    assert.ok(!text.includes('tgt.opts.t2@example.com'), 'email must not be returned');
  });

  it('student cannot send notifications: 403', async () => {
    const student = await createUser({ email: 'tgt.s.send@example.com', name: 'TGT Student Send', role: ROLES.STUDENT });
    const teacher = await createUser({ email: 'tgt.t.send@example.com', name: 'TGT Teacher Send', role: ROLES.TEACHER });

    const sendRes = await request(app)
      .post('/api/teacher/notifications')
      .set('Cookie', `token=${await createSessionToken(student)}`)
      .send({
        target: { type: 'teacher', teacherId: String(teacher._id) },
        title: 'Hello',
        message: 'Hello from student.',
      });
    assert.strictEqual(sendRes.status, 403);
  });
});
