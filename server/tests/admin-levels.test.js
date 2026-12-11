// admin-levels.test.js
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
const { User, Session, Level } = require('../models');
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
  await Promise.all([User.deleteMany({}), Session.deleteMany({}), Level.deleteMany({})]);
});

async function createSessionToken(user) {
  const session = await sessionService.createSession({ userId: user._id, role: user.role, ip: '127.0.0.1' });
  return session.token;
}

describe('Admin levels (ADM14)', () => {
  it('admin gets levels sorted with only id, number, name', async () => {
    const admin = await User.create({
      email: 'admin-levels@example.com',
      role: ROLES.ADMIN,
      name: 'Admin',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const token = await createSessionToken(admin);

    await Level.create({ number: 2, category: 'basic', fee: 1000, title: { en: 'Level Two', ur: 'L2', ar: 'L2' } });
    await Level.create({ number: 1, category: 'basic', fee: 1000, title: { en: 'Level One', ur: 'L1', ar: 'L1' } });

    const res = await request(app).get('/api/admin/levels').set('Cookie', `token=${token}`);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.length, 2);
    assert.strictEqual(res.body.data[0].number, 1);
    assert.strictEqual(res.body.data[0].name, 'Level One');
    assert.ok(res.body.data[0].id);
    assert.ok(!('syllabus' in res.body.data[0]));
    assert.ok(!('fee' in res.body.data[0]));
  });

  it('student gets 403', async () => {
    const student = await User.create({
      email: 'student-levels@example.com',
      role: ROLES.STUDENT,
      name: 'Student',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const token = await createSessionToken(student);
    const res = await request(app).get('/api/admin/levels').set('Cookie', `token=${token}`);
    assert.strictEqual(res.status, 403);
  });
});