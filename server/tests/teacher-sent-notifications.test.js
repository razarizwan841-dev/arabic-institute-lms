// teacher-sent-notifications.test.js – N4-RECALL1-S Teacher sent notifications + recall tests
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
    Level.deleteMany({})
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

async function createTeacher(email, name) {
  return User.create({
    email,
    role: ROLES.TEACHER,
    name,
    gender: 'male',
    accountStatus: ACCOUNT_STATUS.ACTIVE,
    emailVerified: true
  });
}

async function createStudent(email, name) {
  return User.create({
    email,
    role: ROLES.STUDENT,
    name,
    gender: 'male',
    accountStatus: ACCOUNT_STATUS.ACTIVE,
    emailVerified: true
  });
}

async function createBatch({ teacher, student }) {
  levelCounter += 1;
  const level = await Level.create({
    number: levelCounter,
    category: 'basic',
    fee: 1000,
    title: { en: `Level ${levelCounter}`, ur: `Level ${levelCounter}`, ar: `Level ${levelCounter}` }
  });
  return Batch.create({
    name: 'N4 Recall Batch',
    levelId: level._id,
    teacherId: teacher._id,
    students: [student._id],
    schedule: { daysOfWeek: [1, 3], startTime: '18:00', endTime: '19:00', timezone: 'Asia/Karachi' },
    status: 'active',
    classMode: 'group'
  });
}

describe('Teacher sent notifications (N4-RECALL1-S)', () => {
  it('teacher lists only own sent notifications with recipientCount and no contact fields', async () => {
    const teacher = await createTeacher('recall.teacher@example.com', 'Recall Teacher');
    const student = await User.create({
      email: 'recall.student@example.com',
      role: ROLES.STUDENT,
      name: 'Recall Student',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const batch = await createBatch({ teacher, student });

    const sendRes = await request(app)
      .post('/api/teacher/notifications')
      .set('Cookie', `token=${await createSessionToken(teacher)}`)
      .send({
        target: { type: 'batch', batchId: String(batch._id) },
        title: 'Class reminder',
        message: 'Please attend class.'
      });
    assert.strictEqual(sendRes.status, 201);

    const listRes = await request(app)
      .get('/api/teacher/notifications/sent')
      .set('Cookie', `token=${await createSessionToken(teacher)}`);
    assert.strictEqual(listRes.status, 200);
    assert.ok(Array.isArray(listRes.body.data));
    assert.strictEqual(listRes.body.data.length, 1);

    const sent = listRes.body.data[0];
    assert.ok(sent.id);
    assert.strictEqual(sent.title, 'Class reminder');
    assert.ok(sent.createdAt);
    assert.strictEqual(sent.isHidden, false);
    assert.strictEqual(sent.recipientCount, 1);

    const text = JSON.stringify(listRes.body);
    assert.ok(!text.includes('recall.student@example.com'), 'email must not be returned');
    assert.ok(!text.includes(String(student._id)), 'userId must not be returned');

    const otherTeacher = await createTeacher('recall.teacher.other@example.com', 'Recall Teacher Other');
    const otherListRes = await request(app)
      .get('/api/teacher/notifications/sent')
      .set('Cookie', `token=${await createSessionToken(otherTeacher)}`);
    assert.strictEqual(otherListRes.status, 200);
    assert.strictEqual(otherListRes.body.data.length, 0);
  });

  it('recall hides sent notification from student bell', async () => {
    const teacher = await createTeacher('recall.teacher2@example.com', 'Recall Teacher 2');
    const student = await User.create({
      email: 'recall.student2@example.com',
      role: ROLES.STUDENT,
      name: 'Recall Student 2',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const batch = await createBatch({ teacher, student });

    const sendRes = await request(app)
      .post('/api/teacher/notifications')
      .set('Cookie', `token=${await createSessionToken(teacher)}`)
      .send({
        target: { type: 'batch', batchId: String(batch._id) },
        title: 'Class reminder',
        message: 'Please attend class.'
      });
    assert.strictEqual(sendRes.status, 201);

    const beforeRes = await request(app)
      .get('/api/notifications')
      .set('Cookie', `token=${await createSessionToken(student)}`)
      .query({ limit: 20 });
    assert.strictEqual(beforeRes.status, 200);
    assert.ok(beforeRes.body.data.some((n) => n.message === 'Please attend class.'));

    const notification = await Notification.findOne({ userId: student._id, type: 'custom' });
    assert.ok(notification);

    const recallRes = await request(app)
      .patch(`/api/teacher/notifications/${notification._id}/hide`)
      .set('Cookie', `token=${await createSessionToken(teacher)}`);
    assert.strictEqual(recallRes.status, 200);
    assert.strictEqual(recallRes.body.data.isHidden, true);

    const afterRes = await request(app)
      .get('/api/notifications')
      .set('Cookie', `token=${await createSessionToken(student)}`)
      .query({ limit: 20 });
    assert.strictEqual(afterRes.status, 200);
    const afterFound = afterRes.body.data.find((n) => n.message === 'Please attend class.');
    assert.strictEqual(afterFound, undefined);
  });

  it('teacher cannot recall another teacher batch message', async () => {
    const teacherA = await createTeacher('recall.teacher.a@example.com', 'Recall Teacher A');
    const teacherB = await createTeacher('recall.teacher.b@example.com', 'Recall Teacher B');
    const student = await User.create({
      email: 'recall.student3@example.com',
      role: ROLES.STUDENT,
      name: 'Recall Student 3',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const batch = await createBatch({ teacher: teacherA, student });

    const sendRes = await request(app)
      .post('/api/teacher/notifications')
      .set('Cookie', `token=${await createSessionToken(teacherA)}`)
      .send({
        target: { type: 'batch', batchId: String(batch._id) },
        title: 'Class reminder',
        message: 'Please attend class.'
      });
    assert.strictEqual(sendRes.status, 201);

    const notification = await Notification.findOne({ userId: student._id, type: 'custom' });
    assert.ok(notification);

    const recallRes = await request(app)
      .patch(`/api/teacher/notifications/${notification._id}/hide`)
      .set('Cookie', `token=${await createSessionToken(teacherB)}`);
    assert.strictEqual(recallRes.status, 403);
    assert.strictEqual(recallRes.body.error?.code, 'FORBIDDEN');
  });

  it('teacher unhide route is not available', async () => {
    const teacher = await createTeacher('recall.teacher.c@example.com', 'Recall Teacher C');
    const unhideRes = await request(app)
      .patch('/api/teacher/notifications/507f1f77bcf86cd799439011/unhide')
      .set('Cookie', `token=${await createSessionToken(teacher)}`);
    assert.strictEqual(unhideRes.status, 404);
  });
});
