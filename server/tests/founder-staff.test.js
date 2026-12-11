// founder-staff.test.js – Founder staff reauth tests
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

describe('Founder staff (ADM2)', () => {
  it('create staff without reauth 403, with reauth 201', async () => {
    const founder = await User.create({
      email: 'founder-staff@example.com',
      role: ROLES.FOUNDER,
      name: 'Founder',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const token = await createSessionToken(founder);
    const reauth = makeReauthToken(founder);

    const without = await request(app)
      .post('/api/founder/admins')
      .set('Cookie', `token=${token}`)
      .send({ name: 'Staff', email: 'staff@example.com' });
    assert.strictEqual(without.status, 403);
    assert.strictEqual(without.body.error.code, 'REAUTH_REQUIRED');

    const withReauth = await request(app)
      .post('/api/founder/admins')
      .set('Cookie', `token=${token}`)
      .set('X-Reauth', reauth)
      .send({ name: 'Staff', email: 'staff2@example.com' });
    assert.ok([200, 201].includes(withReauth.status));
  });

  it('admin gets 403 on founder staff routes', async () => {
    const admin = await User.create({
      email: 'admin-staff@example.com',
      role: ROLES.ADMIN,
      name: 'Admin',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const token = await createSessionToken(admin);
    const res = await request(app).post('/api/founder/admins').set('Cookie', `token=${token}`).send({ name: 'X', email: 'x@example.com' });
    assert.strictEqual(res.status, 403);
  });

  it('suspend and delete require reauth', async () => {
    const founder = await User.create({
      email: 'founder-staff2@example.com',
      role: ROLES.FOUNDER,
      name: 'Founder 2',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const staff = await User.create({
      email: 'staff3@example.com',
      role: ROLES.ADMIN,
      name: 'Staff 3',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const token = await createSessionToken(founder);
    const reauth = makeReauthToken(founder);

    const suspendWithout = await request(app).patch(`/api/founder/admins/${staff._id}/suspend`).set('Cookie', `token=${token}`);
    assert.strictEqual(suspendWithout.status, 403);

    const suspendWith = await request(app).patch(`/api/founder/admins/${staff._id}/suspend`).set('Cookie', `token=${token}`).set('X-Reauth', reauth);
    assert.ok([200, 204].includes(suspendWith.status));

    const deleteWithout = await request(app).delete(`/api/founder/admins/${staff._id}`).set('Cookie', `token=${token}`);
    assert.strictEqual(deleteWithout.status, 403);
  });
});