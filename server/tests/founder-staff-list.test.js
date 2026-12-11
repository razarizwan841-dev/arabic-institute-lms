// founder-staff-list.test.js – Founder staff list tests (FS4)
const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const jwt = require('jsonwebtoken');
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
const { User, Session, Otp } = require('../models');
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
  await Promise.all([User.deleteMany({}), Session.deleteMany({}), Otp.deleteMany({})]);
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
  return jwt.sign(
    { userId: user._id.toString(), purpose: 'reauth' },
    process.env.JWT_SECRET,
    { expiresIn: '5m' }
  );
}

describe('Founder staff list (FS4)', () => {
  it('founder gets only admin staff and omits sensitive fields', async () => {
    const founder = await User.create({
      email: 'founder-staff-list@example.com',
      role: ROLES.FOUNDER,
      name: 'Founder',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const token = await createSessionToken(founder);

    const admin1 = await User.create({
      email: 'founder-staff-list.admin1@example.com',
      role: ROLES.ADMIN,
      name: 'Staff Admin 1',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const admin2 = await User.create({
      email: 'founder-staff-list.admin2@example.com',
      role: ROLES.ADMIN,
      name: 'Staff Admin 2',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const teacher = await User.create({
      email: 'founder-staff-list.teacher@example.com',
      role: ROLES.TEACHER,
      name: 'Staff Teacher',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true,
      teacherProfile: { specialization: 'Quran', teachingModes: ['group'], monthlySalary: 1000 }
    });

    const res = await request(app)
      .get('/api/founder/admins')
      .set('Cookie', `token=${token}`);

    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.body.data));
    assert.strictEqual(res.body.data.length, 2);
    for (const member of res.body.data) {
      assert.strictEqual(member.role, ROLES.ADMIN);
      assert.ok(member.id);
      assert.ok(!('password' in member));
      assert.ok(!('totpSecret' in member));
      assert.ok(!('recoveryCodes' in member));
      assert.ok(!('otp' in member));
      assert.ok(!('session' in member));
    }
  });

  it('admin gets 403 on founder staff list', async () => {
    const admin = await User.create({
      email: 'founder-staff-list.admin403@example.com',
      role: ROLES.ADMIN,
      name: 'Staff Admin 403',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const token = await createSessionToken(admin);

    const res = await request(app)
      .get('/api/founder/admins')
      .set('Cookie', `token=${token}`);

    assert.strictEqual(res.status, 403);
  });

  it('suspend updates staff status and list reflects suspended status', async () => {
    const founder = await User.create({
      email: 'founder-staff-list2@example.com',
      role: ROLES.FOUNDER,
      name: 'Founder 2',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const token = await createSessionToken(founder);
    const reauth = makeReauthToken(founder);
    const staff = await User.create({
      email: 'founder-staff-list.staff2@example.com',
      role: ROLES.ADMIN,
      name: 'Staff Admin 2',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const suspendRes = await request(app)
      .patch(`/api/founder/admins/${staff._id}/suspend`)
      .set('Cookie', `token=${token}`)
      .set('X-Reauth', reauth);

    assert.strictEqual(suspendRes.status, 200);

    const listRes = await request(app)
      .get('/api/founder/admins')
      .set('Cookie', `token=${token}`);

    assert.strictEqual(listRes.status, 200);
    const member = listRes.body.data.find((item) => item.id === String(staff._id));
    assert.ok(member);
    assert.strictEqual(member.accountStatus, ACCOUNT_STATUS.SUSPENDED);
  });

  it('admin create -> suspend -> activate -> status becomes active again', async () => {
    const founder = await User.create({
      email: 'founder-staff-list3@example.com',
      role: ROLES.FOUNDER,
      name: 'Founder 3',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const token = await createSessionToken(founder);
    const reauth = makeReauthToken(founder);

    const createdRes = await request(app)
      .post('/api/founder/admins')
      .set('Cookie', `token=${token}`)
      .set('X-Reauth', reauth)
      .send({ name: 'New Admin', email: 'founder-staff-list3.admin@example.com' });

    assert.strictEqual(createdRes.status, 201);
    const adminId = createdRes.body.data.id;

    const suspendRes = await request(app)
      .patch(`/api/founder/admins/${adminId}/suspend`)
      .set('Cookie', `token=${token}`)
      .set('X-Reauth', reauth);

    assert.strictEqual(suspendRes.status, 200);
    assert.strictEqual(suspendRes.body.data.accountStatus, ACCOUNT_STATUS.SUSPENDED);

    const activateRes = await request(app)
      .patch(`/api/founder/admins/${adminId}/activate`)
      .set('Cookie', `token=${token}`)
      .set('X-Reauth', reauth);

    assert.strictEqual(activateRes.status, 200);
    assert.strictEqual(activateRes.body.data.accountStatus, ACCOUNT_STATUS.ACTIVE);

    const listRes = await request(app)
      .get('/api/founder/admins')
      .set('Cookie', `token=${token}`);

    assert.strictEqual(listRes.status, 200);
    const member = listRes.body.data.find((item) => item.id === String(adminId));
    assert.ok(member);
    assert.strictEqual(member.accountStatus, ACCOUNT_STATUS.ACTIVE);
  });
});
