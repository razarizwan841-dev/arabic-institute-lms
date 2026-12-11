// notification-moderation.test.js – N4-MOD1-S Admin notification moderation tests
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
    Notification.deleteMany({})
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

describe('Admin notification moderation (N4-MOD1-S)', () => {
  it('admin send stores senderName and senderRole', async () => {
    const admin = await User.create({
      email: 'mod.admin@example.com',
      role: ROLES.ADMIN,
      name: 'N4 Mod Admin',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const student = await User.create({
      email: 'mod.student@example.com',
      role: ROLES.STUDENT,
      name: 'N4 Mod Student',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const sendRes = await request(app)
      .post('/api/admin/notifications')
      .set('Cookie', `token=${await createSessionToken(admin)}`)
      .send({
        target: { type: 'student', studentId: String(student._id) },
        title: 'Class reminder',
        message: 'Please attend class.'
      });

    assert.strictEqual(sendRes.status, 201);
    assert.strictEqual(sendRes.body.data.sentCount, 1);

    const notification = await Notification.findOne({ userId: student._id, type: 'custom' });
    assert.ok(notification);
    assert.strictEqual(String(notification.sentBy), String(admin._id));
    assert.strictEqual(notification.senderName, 'N4 Mod Admin');
    assert.strictEqual(notification.senderRole, 'admin');
  });

  it('hidden notification is not visible to student and unhide brings it back', async () => {
    const admin = await User.create({
      email: 'mod.admin2@example.com',
      role: ROLES.ADMIN,
      name: 'N4 Mod Admin 2',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const student = await User.create({
      email: 'mod.student2@example.com',
      role: ROLES.STUDENT,
      name: 'N4 Mod Student 2',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const sendRes = await request(app)
      .post('/api/admin/notifications')
      .set('Cookie', `token=${await createSessionToken(admin)}`)
      .send({
        target: { type: 'student', studentId: String(student._id) },
        title: 'Class reminder',
        message: 'Please attend class.'
      });
    assert.strictEqual(sendRes.status, 201);

    const notification = await Notification.findOne({ userId: student._id, type: 'custom' });
    assert.ok(notification);

    const hideRes = await request(app)
      .patch(`/api/admin/notifications/${notification._id}/hide`)
      .set('Cookie', `token=${await createSessionToken(admin)}`);
    assert.strictEqual(hideRes.status, 200);
    assert.strictEqual(hideRes.body.data.isHidden, true);

    const listRes = await request(app)
      .get('/api/notifications')
      .set('Cookie', `token=${await createSessionToken(student)}`)
      .query({ limit: 20 });
    assert.strictEqual(listRes.status, 200);
    const foundHidden = listRes.body.data.find(
      (item) => String(item._id || item.id) === String(notification._id)
    );
    assert.strictEqual(foundHidden, undefined);

    const unhideRes = await request(app)
      .patch(`/api/admin/notifications/${notification._id}/unhide`)
      .set('Cookie', `token=${await createSessionToken(admin)}`);
    assert.strictEqual(unhideRes.status, 200);
    assert.strictEqual(unhideRes.body.data.isHidden, false);

    const listRes2 = await request(app)
      .get('/api/notifications')
      .set('Cookie', `token=${await createSessionToken(student)}`)
      .query({ limit: 20 });
    assert.strictEqual(listRes2.status, 200);
    const foundAfterUnhide = listRes2.body.data.find(
      (item) => String(item._id || item.id) === String(notification._id)
    );
    assert.ok(foundAfterUnhide);
  });

  it('delete without reauth returns 403 REAUTH_REQUIRED', async () => {
    const admin = await User.create({
      email: 'mod.admin3@example.com',
      role: ROLES.ADMIN,
      name: 'N4 Mod Admin 3',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const student = await User.create({
      email: 'mod.student3@example.com',
      role: ROLES.STUDENT,
      name: 'N4 Mod Student 3',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const sendRes2 = await request(app)
      .post('/api/admin/notifications')
      .set('Cookie', `token=${await createSessionToken(admin)}`)
      .send({
        target: { type: 'student', studentId: String(student._id) },
        title: 'Class reminder',
        message: 'Please attend class.'
      });
    assert.strictEqual(sendRes2.status, 201);

    const notification = await Notification.findOne({ userId: student._id, type: 'custom' });
    assert.ok(notification);

    const delRes = await request(app)
      .delete(`/api/admin/notifications/${notification._id}`)
      .set('Cookie', `token=${await createSessionToken(admin)}`);
    assert.strictEqual(delRes.status, 403);
    assert.strictEqual(delRes.body.error?.code, 'REAUTH_REQUIRED');
  });

  it('sent log returns senderName and student cannot access it', async () => {
    const admin = await User.create({
      email: 'mod.admin4@example.com',
      role: ROLES.ADMIN,
      name: 'N4 Mod Admin 4',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const student = await User.create({
      email: 'mod.student4@example.com',
      role: ROLES.STUDENT,
      name: 'N4 Mod Student 4',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const sendRes = await request(app)
      .post('/api/admin/notifications')
      .set('Cookie', `token=${await createSessionToken(admin)}`)
      .send({
        target: { type: 'student', studentId: String(student._id) },
        title: 'Class reminder',
        message: 'Please attend class.'
      });
    assert.strictEqual(sendRes.status, 201);

    const sentRes = await request(app)
      .get('/api/admin/notifications/sent')
      .set('Cookie', `token=${await createSessionToken(admin)}`);
    assert.strictEqual(sentRes.status, 200);
    assert.ok(Array.isArray(sentRes.body.data));
    const found = sentRes.body.data.find(
      (item) => item.title === 'Class reminder' && item.senderName === 'N4 Mod Admin 4'
    );
    assert.ok(found);

    const studentSentRes = await request(app)
      .get('/api/admin/notifications/sent')
      .set('Cookie', `token=${await createSessionToken(student)}`);
    assert.strictEqual(studentSentRes.status, 403);
  });

  it('teacher can recall own sent notification and cannot recall another teacher batch message', async () => {
    const teacherA = await User.create({
      email: 'mod.teacher.a@example.com',
      role: ROLES.TEACHER,
      name: 'N4 Mod Teacher A',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const teacherB = await User.create({
      email: 'mod.teacher.b@example.com',
      role: ROLES.TEACHER,
      name: 'N4 Mod Teacher B',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const student = await User.create({
      email: 'mod.student5@example.com',
      role: ROLES.STUDENT,
      name: 'N4 Mod Student 5',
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
    const batch = await Batch.create({
      name: 'N4 Mod Batch',
      levelId: level._id,
      teacherId: teacherA._id,
      students: [student._id],
      schedule: { daysOfWeek: [1, 3], startTime: '18:00', endTime: '19:00', timezone: 'Asia/Karachi' },
      status: 'active',
      classMode: 'group'
    });

    const teacherASendRes = await request(app)
      .post('/api/teacher/notifications')
      .set('Cookie', `token=${await createSessionToken(teacherA)}`)
      .send({
        target: { type: 'batch', batchId: String(batch._id) },
        title: 'Class reminder',
        message: 'Please attend class.'
      });
    assert.strictEqual(teacherASendRes.status, 201);

    const notification = await Notification.findOne({ userId: student._id, type: 'custom' });
    assert.ok(notification);

    const teacherBRevertRes = await request(app)
      .patch(`/api/teacher/notifications/${notification._id}/hide`)
      .set('Cookie', `token=${await createSessionToken(teacherB)}`);
    assert.strictEqual(teacherBRevertRes.status, 403);
    assert.strictEqual(teacherBRevertRes.body.error?.code, 'FORBIDDEN');

    const teacherARecallRes = await request(app)
      .patch(`/api/teacher/notifications/${notification._id}/hide`)
      .set('Cookie', `token=${await createSessionToken(teacherA)}`);
    assert.strictEqual(teacherARecallRes.status, 200);
    assert.strictEqual(teacherARecallRes.body.data.isHidden, true);
  });

  it('founder can hide and unhide admin notifications', async () => {
    const founder = await User.create({
      email: 'mod.founder@example.com',
      role: ROLES.FOUNDER,
      name: 'N4 Mod Founder',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const student = await User.create({
      email: 'mod.student6@example.com',
      role: ROLES.STUDENT,
      name: 'N4 Mod Student 6',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const sendRes = await request(app)
      .post('/api/admin/notifications')
      .set('Cookie', `token=${await createSessionToken(founder)}`)
      .send({
        target: { type: 'student', studentId: String(student._id) },
        title: 'Class reminder',
        message: 'Please attend class.'
      });
    assert.strictEqual(sendRes.status, 201);

    const notification = await Notification.findOne({ userId: student._id, type: 'custom' });
    assert.ok(notification);

    const founderHideRes = await request(app)
      .patch(`/api/admin/notifications/${notification._id}/hide`)
      .set('Cookie', `token=${await createSessionToken(founder)}`);
    assert.strictEqual(founderHideRes.status, 200);
    assert.strictEqual(founderHideRes.body.data.isHidden, true);

    const founderUnhideRes = await request(app)
      .patch(`/api/admin/notifications/${notification._id}/unhide`)
      .set('Cookie', `token=${await createSessionToken(founder)}`);
    assert.strictEqual(founderUnhideRes.status, 200);
    assert.strictEqual(founderUnhideRes.body.data.isHidden, false);
  });
});
