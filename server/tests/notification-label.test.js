// notification-label.test.js – N4-LBL1-S target label save + group response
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

async function createUser({ email, name, role, accountStatus = ACCOUNT_STATUS.ACTIVE }) {
  return User.create({
    email,
    role,
    name,
    gender: 'male',
    accountStatus,
    emailVerified: true
  });
}

async function createBatch({ teacher, students }) {
  levelCounter += 1;
  const level = await Level.create({
    number: levelCounter,
    category: 'basic',
    fee: 1000,
    title: { en: `Level ${levelCounter}`, ur: `Level ${levelCounter}`, ar: `Level ${levelCounter}` }
  });
  return Batch.create({
    name: `LBL Batch ${levelCounter}`,
    levelId: level._id,
    teacherId: teacher._id,
    students: students.map((student) => student._id),
    schedule: { daysOfWeek: [1, 3], startTime: '18:00', endTime: '19:00', timezone: 'Asia/Karachi' },
    status: 'active',
    classMode: 'group'
  });
}

describe('Notification target labels (N4-LBL1-S)', () => {
  it('batch send stores "Batch: X" label (name only, no email/phone) and returns it in teacher sent list', async () => {
    const teacher = await createUser({ email: 'lbl.teacher@example.com', name: 'LBL Teacher', role: ROLES.TEACHER });
    const student = await createUser({ email: 'lbl.s1@example.com', name: 'LBL Student 1', role: ROLES.STUDENT });
    const batch = await createBatch({ teacher, students: [student] });

    const sendRes = await request(app)
      .post('/api/teacher/notifications')
      .set('Cookie', `token=${await createSessionToken(teacher)}`)
      .send({
        target: { type: 'batch', batchId: String(batch._id) },
        title: 'LBL batch title',
        message: 'LBL batch message.'
      });
    assert.strictEqual(sendRes.status, 201);
    assert.strictEqual(sendRes.body.data.sentCount, 1);

    const record = await Notification.findOne({ userId: student._id, type: 'custom' }).lean();
    assert.ok(record);
    assert.strictEqual(record.targetLabel, `Batch: ${batch.name}`);
    assert.ok(!record.targetLabel.includes('@'), 'label must not contain email');
    assert.ok(!record.targetLabel.includes('lbl.s1'), 'label must not contain contact info');

    const listRes = await request(app)
      .get('/api/teacher/notifications/sent')
      .set('Cookie', `token=${await createSessionToken(teacher)}`);
    assert.strictEqual(listRes.status, 200);
    assert.strictEqual(listRes.body.data.length, 1);
    assert.strictEqual(listRes.body.data[0].targetLabel, `Batch: ${batch.name}`);
  });

  it('student send stores "Student: Y" label and returns it in admin sent list', async () => {
    const admin = await createUser({ email: 'lbl.admin@example.com', name: 'LBL Admin', role: ROLES.ADMIN });
    const student = await createUser({ email: 'lbl.s2@example.com', name: 'LBL Student 2', role: ROLES.STUDENT });

    const sendRes = await request(app)
      .post('/api/admin/notifications')
      .set('Cookie', `token=${await createSessionToken(admin)}`)
      .send({
        target: { type: 'student', studentId: String(student._id) },
        title: 'LBL student title',
        message: 'LBL student message.'
      });
    assert.strictEqual(sendRes.status, 201);

    const record = await Notification.findOne({ userId: student._id, type: 'custom' }).lean();
    assert.strictEqual(record.targetLabel, 'Student: LBL Student 2');

    const listRes = await request(app)
      .get('/api/admin/notifications/sent')
      .set('Cookie', `token=${await createSessionToken(admin)}`);
    assert.strictEqual(listRes.status, 200);
    assert.strictEqual(listRes.body.data[0].targetLabel, 'Student: LBL Student 2');
  });

  it('admin teacher send stores "Teacher: Z" label and returns it in admin sent list', async () => {
    const admin = await createUser({ email: 'lbl.admin2@example.com', name: 'LBL Admin 2', role: ROLES.ADMIN });
    const teacher = await createUser({ email: 'lbl.t2@example.com', name: 'LBL Teacher 2', role: ROLES.TEACHER });

    const sendRes = await request(app)
      .post('/api/admin/notifications')
      .set('Cookie', `token=${await createSessionToken(admin)}`)
      .send({
        target: { type: 'teacher', teacherId: String(teacher._id) },
        title: 'LBL teacher title',
        message: 'LBL teacher message.'
      });
    assert.strictEqual(sendRes.status, 201);

    const record = await Notification.findOne({ userId: teacher._id, type: 'custom' }).lean();
    assert.strictEqual(record.targetLabel, 'Teacher: LBL Teacher 2');

    const listRes = await request(app)
      .get('/api/admin/notifications/sent')
      .set('Cookie', `token=${await createSessionToken(admin)}`);
    assert.strictEqual(listRes.status, 200);
    assert.strictEqual(listRes.body.data[0].targetLabel, 'Teacher: LBL Teacher 2');
  });

  it('all send stores "All students and teachers" label on every recipient', async () => {
    const admin = await createUser({ email: 'lbl.admin3@example.com', name: 'LBL Admin 3', role: ROLES.ADMIN });
    const student = await createUser({ email: 'lbl.s3@example.com', name: 'LBL Student 3', role: ROLES.STUDENT });
    const teacher = await createUser({ email: 'lbl.t3@example.com', name: 'LBL Teacher 3', role: ROLES.TEACHER });

    const sendRes = await request(app)
      .post('/api/admin/notifications')
      .set('Cookie', `token=${await createSessionToken(admin)}`)
      .send({
        target: { type: 'all' },
        title: 'LBL all title',
        message: 'LBL all message.'
      });
    assert.strictEqual(sendRes.status, 201);
    assert.strictEqual(sendRes.body.data.sentCount, 2);

    const records = await Notification.find({ type: 'custom' }).lean();
    assert.strictEqual(records.length, 2);
    for (const record of records) {
      assert.strictEqual(record.targetLabel, 'All students and teachers');
    }

    const listRes = await request(app)
      .get('/api/admin/notifications/sent')
      .set('Cookie', `token=${await createSessionToken(admin)}`);
    assert.strictEqual(listRes.status, 200);
    assert.strictEqual(listRes.body.data[0].targetLabel, 'All students and teachers');
  });

  it('legacy record without targetLabel returns null in group response', async () => {
    const admin = await createUser({ email: 'lbl.legacy.admin@example.com', name: 'LBL Legacy Admin', role: ROLES.ADMIN });
    const student = await createUser({ email: 'lbl.legacy.s@example.com', name: 'LBL Legacy Student', role: ROLES.STUDENT });

    await Notification.create({
      userId: student._id,
      title: 'LBL legacy title',
      message: 'LBL legacy message.',
      type: 'custom',
      sentBy: admin._id,
      senderName: 'LBL Legacy Admin',
      senderRole: ROLES.ADMIN
    });

    const listRes = await request(app)
      .get('/api/admin/notifications/sent')
      .set('Cookie', `token=${await createSessionToken(admin)}`);
    assert.strictEqual(listRes.status, 200);
    assert.strictEqual(listRes.body.data.length, 1);
    assert.strictEqual(listRes.body.data[0].targetLabel, null);
  });
});
