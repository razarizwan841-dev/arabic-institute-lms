// notification-send.test.js – Custom notification send endpoint tests (N4-S1)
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
    // Session is imported lazily here to avoid an unused-var lint issue in the test file.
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

let levelCounter = 0;

async function createLevel() {
  const level = await Level.create({
    number: ++levelCounter,
    category: 'basic',
    fee: 5000,
    title: {
      en: `Level ${levelCounter}`,
      ur: `Level ${levelCounter}`,
      ar: `Level ${levelCounter}`,
    },
  });
  return level;
}

async function createBatch({ teacher, students = [] }) {
  const level = await createLevel();
  return Batch.create({
    name: 'N4 Batch',
    levelId: level._id,
    teacherId: teacher._id,
    students: students.map((student) => student._id),
    schedule: {
      daysOfWeek: [1, 3],
      startTime: '18:00',
      endTime: '19:00',
      timezone: 'Asia/Karachi',
    },
    zoomMeetingId: 'zoom-secret-meeting-id',
    zoomJoinUrl: 'https://zoom.example.test/j/123456',
  });
}

describe('Custom notification send endpoint (N4-S1)', () => {
  it('admin sends custom notification to student and stores it', async () => {
    const admin = await User.create({
      email: 'n4.admin@example.com',
      role: ROLES.ADMIN,
      name: 'N4 Admin',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true,
    });
    const student = await User.create({
      email: 'n4.student@example.com',
      role: ROLES.STUDENT,
      name: 'N4 Student',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true,
    });

    const adminToken = await createSessionToken(admin);

    const res = await request(app)
      .post('/api/admin/notifications')
      .set('Cookie', `token=${adminToken}`)
      .send({
        target: { type: 'student', studentId: String(student._id) },
        title: 'Class reminder',
        message: 'Please attend class.',
      });

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.data.sentCount, 1);

    const notification = await Notification.findOne({
      userId: student._id,
      type: 'custom',
    });
    assert.ok(notification);
    assert.strictEqual(String(notification.sentBy), String(admin._id));
    assert.strictEqual(notification.title, 'Class reminder');
    assert.strictEqual(notification.message, 'Please attend class.');
  });

  it('teacher sends custom notification to student in own batch and stores it', async () => {
    const teacher = await User.create({
      email: 'n4.teacher@example.com',
      role: ROLES.TEACHER,
      name: 'N4 Teacher',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true,
    });
    const student = await User.create({
      email: 'n4.batch.student@example.com',
      role: ROLES.STUDENT,
      name: 'N4 Batch Student',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true,
    });

    const level = await createLevel();
    const batch = await Batch.create({
      name: 'N4 Own Batch',
      levelId: level._id,
      teacherId: teacher._id,
      students: [student._id],
      schedule: {
        daysOfWeek: [1, 3],
        startTime: '18:00',
        endTime: '19:00',
        timezone: 'Asia/Karachi',
      },
      zoomMeetingId: 'zoom-secret-meeting-id',
      zoomJoinUrl: 'https://zoom.example.test/j/123456',
    });

    const teacherToken = await createSessionToken(teacher);

    const res = await request(app)
      .post('/api/teacher/notifications')
      .set('Cookie', `token=${teacherToken}`)
      .send({
        target: { type: 'batch', batchId: String(batch._id) },
        title: 'Class reminder',
        message: 'Please attend class.',
      });

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.data.sentCount, 1);

    const notifications = await Notification.find({ userId: student._id, type: 'custom' });
    assert.strictEqual(notifications.length, 1);
  });

  it('teacher cannot send custom notification to another teacher batch', async () => {
    const teacherA = await User.create({
      email: 'n4.teacher.a@example.com',
      role: ROLES.TEACHER,
      name: 'N4 Teacher A',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true,
    });
    const teacherB = await User.create({
      email: 'n4.teacher.b@example.com',
      role: ROLES.TEACHER,
      name: 'N4 Teacher B',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true,
    });
    const studentB = await User.create({
      email: 'n4.student.b@example.com',
      role: ROLES.STUDENT,
      name: 'N4 Student B',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true,
    });

    const level = await createLevel();
    const batchB = await Batch.create({
      name: 'N4 Other Batch',
      levelId: level._id,
      teacherId: teacherB._id,
      students: [studentB._id],
      schedule: {
        daysOfWeek: [1, 3],
        startTime: '18:00',
        endTime: '19:00',
        timezone: 'Asia/Karachi',
      },
      zoomMeetingId: 'zoom-secret-meeting-id',
      zoomJoinUrl: 'https://zoom.example.test/j/123456',
    });

    const teacherAToken = await createSessionToken(teacherA);

    const res = await request(app)
      .post('/api/teacher/notifications')
      .set('Cookie', `token=${teacherAToken}`)
      .send({
        target: { type: 'batch', batchId: String(batchB._id) },
        title: 'Class reminder',
        message: 'Please attend class.',
      });

    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.error?.code, 'FORBIDDEN');
  });

  it('teacher cannot send custom notification to all students', async () => {
    const teacher = await User.create({
      email: 'n4.teacher.all@example.com',
      role: ROLES.TEACHER,
      name: 'N4 Teacher All',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true,
    });
    const teacherToken = await createSessionToken(teacher);

    const res = await request(app)
      .post('/api/teacher/notifications')
      .set('Cookie', `token=${teacherToken}`)
      .send({
        target: { type: 'all' },
        title: 'Class reminder',
        message: 'Please attend class.',
      });

    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.error?.code, 'FORBIDDEN');
  });

  it('student cannot send custom notification', async () => {
    const student = await User.create({
      email: 'n4.student.send@example.com',
      role: ROLES.STUDENT,
      name: 'N4 Student Send',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true,
    });
    const studentToken = await createSessionToken(student);

    const res = await request(app)
      .post('/api/teacher/notifications')
      .set('Cookie', `token=${studentToken}`)
      .send({
        target: { type: 'student', studentId: String(student._id) },
        title: 'Class reminder',
        message: 'Please attend class.',
      });

    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.error?.code, 'FORBIDDEN');
  });

  it('student notifications list returns sent message', async () => {
    const student = await User.create({
      email: 'n4.student.list@example.com',
      role: ROLES.STUDENT,
      name: 'N4 Student List',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true,
    });
    const admin = await User.create({
      email: 'n4.admin.list@example.com',
      role: ROLES.ADMIN,
      name: 'N4 Admin List',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true,
    });

    const studentToken = await createSessionToken(student);
    const adminToken = await createSessionToken(admin);

    const sendRes = await request(app)
      .post('/api/admin/notifications')
      .set('Cookie', `token=${adminToken}`)
      .send({
        target: { type: 'student', studentId: String(student._id) },
        title: 'Class reminder',
        message: 'Please attend class.',
      });
    assert.strictEqual(sendRes.status, 201);

    const listRes = await request(app)
      .get('/api/notifications')
      .set('Cookie', `token=${studentToken}`)
      .query({ limit: 20 });

    assert.strictEqual(listRes.status, 200);
    assert.ok(Array.isArray(listRes.body.data));
    const found = listRes.body.data.find(
      (notification) => notification.message === 'Please attend class.' && notification.type === 'custom'
    );
    assert.ok(found);
  });
});
