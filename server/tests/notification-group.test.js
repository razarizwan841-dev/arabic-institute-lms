// notification-group.test.js – N4-GRP1-S batchSendId grouping + group actions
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

function makeReauthToken(user) {
  return jwt.sign({ userId: user._id.toString(), purpose: 'reauth' }, process.env.JWT_SECRET);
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
    name: `GRP Batch ${levelCounter}`,
    levelId: level._id,
    teacherId: teacher._id,
    students: students.map((student) => student._id),
    schedule: { daysOfWeek: [1, 3], startTime: '18:00', endTime: '19:00', timezone: 'Asia/Karachi' },
    status: 'active',
    classMode: 'group'
  });
}

async function bellHasMessage(user, message) {
  const res = await request(app)
    .get('/api/notifications')
    .set('Cookie', `token=${await createSessionToken(user)}`)
    .query({ limit: 50 });
  assert.strictEqual(res.status, 200);
  return res.body.data.some((n) => n.message === message);
}

describe('Notification grouping (N4-GRP1-S)', () => {
  it('one send to 3 recipients lists as 1 item with recipientCount 3 (sentCount unchanged)', async () => {
    const teacher = await createUser({ email: 'grp.teacher@example.com', name: 'GRP Teacher', role: ROLES.TEACHER });
    const students = await Promise.all([
      createUser({ email: 'grp.s1@example.com', name: 'GRP Student 1', role: ROLES.STUDENT }),
      createUser({ email: 'grp.s2@example.com', name: 'GRP Student 2', role: ROLES.STUDENT }),
      createUser({ email: 'grp.s3@example.com', name: 'GRP Student 3', role: ROLES.STUDENT })
    ]);
    const batch = await createBatch({ teacher, students });

    const sendRes = await request(app)
      .post('/api/teacher/notifications')
      .set('Cookie', `token=${await createSessionToken(teacher)}`)
      .send({
        target: { type: 'batch', batchId: String(batch._id) },
        title: 'GRP announcement',
        message: 'GRP message to everyone.'
      });
    assert.strictEqual(sendRes.status, 201);
    assert.strictEqual(sendRes.body.data.sentCount, 3);

    const listRes = await request(app)
      .get('/api/teacher/notifications/sent')
      .set('Cookie', `token=${await createSessionToken(teacher)}`);
    assert.strictEqual(listRes.status, 200);
    assert.strictEqual(listRes.body.data.length, 1);
    assert.strictEqual(listRes.body.meta.total, 1);

    const item = listRes.body.data[0];
    assert.ok(item.id);
    assert.strictEqual(item.title, 'GRP announcement');
    assert.strictEqual(item.recipientCount, 3);
    assert.strictEqual(item.isHidden, false);
    assert.ok(item.createdAt);
  });

  it('recall via group id hides all 3 recipient messages', async () => {
    const teacher = await createUser({ email: 'grp2.teacher@example.com', name: 'GRP Teacher 2', role: ROLES.TEACHER });
    const students = await Promise.all([
      createUser({ email: 'grp2.s1@example.com', name: 'GRP Student 21', role: ROLES.STUDENT }),
      createUser({ email: 'grp2.s2@example.com', name: 'GRP Student 22', role: ROLES.STUDENT }),
      createUser({ email: 'grp2.s3@example.com', name: 'GRP Student 23', role: ROLES.STUDENT })
    ]);
    const batch = await createBatch({ teacher, students });

    const sendRes = await request(app)
      .post('/api/teacher/notifications')
      .set('Cookie', `token=${await createSessionToken(teacher)}`)
      .send({
        target: { type: 'batch', batchId: String(batch._id) },
        title: 'GRP recall title',
        message: 'GRP recall message.'
      });
    assert.strictEqual(sendRes.status, 201);
    assert.strictEqual(sendRes.body.data.sentCount, 3);

    for (const student of students) {
      assert.strictEqual(await bellHasMessage(student, 'GRP recall message.'), true);
    }

    const listRes = await request(app)
      .get('/api/teacher/notifications/sent')
      .set('Cookie', `token=${await createSessionToken(teacher)}`);
    const groupId = listRes.body.data[0].id;

    const recallRes = await request(app)
      .patch(`/api/teacher/notifications/${groupId}/hide`)
      .set('Cookie', `token=${await createSessionToken(teacher)}`);
    assert.strictEqual(recallRes.status, 200);
    assert.strictEqual(recallRes.body.data.isHidden, true);

    for (const student of students) {
      assert.strictEqual(await bellHasMessage(student, 'GRP recall message.'), false, 'all recipients must lose the message');
    }

    const afterListRes = await request(app)
      .get('/api/teacher/notifications/sent')
      .set('Cookie', `token=${await createSessionToken(teacher)}`);
    assert.strictEqual(afterListRes.body.data[0].isHidden, true);
    assert.strictEqual(afterListRes.body.data[0].recipientCount, 3);
  });

  it('admin sent list groups a send; hide/unhide/delete apply to the whole group', async () => {
    const admin = await createUser({ email: 'grp.admin@example.com', name: 'GRP Admin', role: ROLES.ADMIN });
    const teacher = await createUser({ email: 'grp3.teacher@example.com', name: 'GRP Teacher 3', role: ROLES.TEACHER });
    const students = await Promise.all([
      createUser({ email: 'grp3.s1@example.com', name: 'GRP Student 31', role: ROLES.STUDENT }),
      createUser({ email: 'grp3.s2@example.com', name: 'GRP Student 32', role: ROLES.STUDENT }),
      createUser({ email: 'grp3.s3@example.com', name: 'GRP Student 33', role: ROLES.STUDENT })
    ]);
    const batch = await createBatch({ teacher, students });

    const sendRes = await request(app)
      .post('/api/admin/notifications')
      .set('Cookie', `token=${await createSessionToken(admin)}`)
      .send({
        target: { type: 'batch', batchId: String(batch._id) },
        title: 'GRP admin title',
        message: 'GRP admin message.'
      });
    assert.strictEqual(sendRes.status, 201);
    assert.strictEqual(sendRes.body.data.sentCount, 3);

    const listRes = await request(app)
      .get('/api/admin/notifications/sent')
      .set('Cookie', `token=${await createSessionToken(admin)}`);
    assert.strictEqual(listRes.status, 200);
    assert.strictEqual(listRes.body.data.length, 1);
    const item = listRes.body.data[0];
    assert.ok(item.id);
    assert.strictEqual(item.title, 'GRP admin title');
    assert.strictEqual(item.senderName, 'GRP Admin');
    assert.strictEqual(item.senderRole, ROLES.ADMIN);
    assert.strictEqual(item.recipientCount, 3);
    assert.strictEqual(item.isHidden, false);

    const hideRes = await request(app)
      .patch(`/api/admin/notifications/${item.id}/hide`)
      .set('Cookie', `token=${await createSessionToken(admin)}`);
    assert.strictEqual(hideRes.status, 200);
    assert.strictEqual(hideRes.body.data.isHidden, true);
    for (const student of students) {
      assert.strictEqual(await bellHasMessage(student, 'GRP admin message.'), false, 'hide must apply to whole group');
    }

    const unhideRes = await request(app)
      .patch(`/api/admin/notifications/${item.id}/unhide`)
      .set('Cookie', `token=${await createSessionToken(admin)}`);
    assert.strictEqual(unhideRes.status, 200);
    assert.strictEqual(unhideRes.body.data.isHidden, false);
    for (const student of students) {
      assert.strictEqual(await bellHasMessage(student, 'GRP admin message.'), true, 'unhide must apply to whole group');
    }

    const delRes = await request(app)
      .delete(`/api/admin/notifications/${item.id}`)
      .set('Cookie', `token=${await createSessionToken(admin)}`)
      .set('X-Reauth', makeReauthToken(admin));
    assert.strictEqual(delRes.status, 200);
    assert.strictEqual(await Notification.countDocuments({ type: 'custom' }), 0, 'delete must remove whole group');
    for (const student of students) {
      assert.strictEqual(await bellHasMessage(student, 'GRP admin message.'), false);
    }
  });

  it('legacy record without batchSendId falls back to title+createdAt grouping and can be hidden', async () => {
    const admin = await createUser({ email: 'grp.legacy.admin@example.com', name: 'GRP Legacy Admin', role: ROLES.ADMIN });
    const student = await createUser({ email: 'grp.legacy.s@example.com', name: 'GRP Legacy Student', role: ROLES.STUDENT });

    await Notification.create({
      userId: student._id,
      title: 'Legacy title',
      message: 'Legacy body message.',
      type: 'custom',
      sentBy: admin._id,
      senderName: 'GRP Legacy Admin',
      senderRole: ROLES.ADMIN
    });

    const listRes = await request(app)
      .get('/api/admin/notifications/sent')
      .set('Cookie', `token=${await createSessionToken(admin)}`);
    assert.strictEqual(listRes.status, 200);
    assert.strictEqual(listRes.body.data.length, 1, 'legacy record must be grouped as one item');
    const item = listRes.body.data[0];
    assert.strictEqual(item.title, 'Legacy title');
    assert.strictEqual(item.recipientCount, 1);
    assert.ok(item.id.includes('|'), 'legacy group key must be title|createdAt');

    const hideRes = await request(app)
      .patch(`/api/admin/notifications/${encodeURIComponent(item.id)}/hide`)
      .set('Cookie', `token=${await createSessionToken(admin)}`);
    assert.strictEqual(hideRes.status, 200);
    assert.strictEqual(hideRes.body.data.isHidden, true);
    assert.strictEqual(await bellHasMessage(student, 'Legacy body message.'), false);

    const record = await Notification.findOne({ title: 'Legacy title' }).lean();
    assert.strictEqual(record.isHidden, true);
  });
});
