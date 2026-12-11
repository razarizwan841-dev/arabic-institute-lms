// student-review.test.js – Student review submit + public visibility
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
const { User, Session, Otp, Review } = require('../models');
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
  await Promise.all([User.deleteMany({}), Session.deleteMany({}), Otp.deleteMany({}), Review.deleteMany({})]);
});

async function createSessionToken(user) {
  const session = await sessionService.createSession({ userId: user._id, role: user.role, ip: '127.0.0.1' });
  return session.token;
}

describe('Student review (REV2)', () => {
  it('student submits review 201 and isApprovedForSite false', async () => {
    const student = await User.create({
      email: 'rev.student@example.com',
      role: ROLES.STUDENT,
      name: 'Review Student',
      gender: 'female',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const token = await createSessionToken(student);

    const res = await request(app)
      .post('/api/student/reviews')
      .set('Cookie', `token=${token}`)
      .send({ rating: 5, comment: 'Great institute' });

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.data.isApprovedForSite, false);
    assert.ok(!JSON.stringify(res.body).includes('userId'));
    assert.ok(!JSON.stringify(res.body).includes('phone'));
  });

  it('unapproved review not in public list', async () => {
    await Review.create({ studentName: 'Hidden', comment: 'Hidden review', isApprovedForSite: false });

    const res = await request(app).get('/api/public/reviews');
    assert.strictEqual(res.status, 200);
    assert.ok(!JSON.stringify(res.body).includes('Hidden review'));
  });

  it('admin approve then public list includes review', async () => {
    const student = await User.create({
      email: 'rev.student2@example.com',
      role: ROLES.STUDENT,
      name: 'Review Student 2',
      gender: 'female',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const review = await Review.create({ userId: student._id, studentName: 'Review Student 2', comment: 'Nice', isApprovedForSite: false });

    const admin = await User.create({
      email: 'rev.admin@example.com',
      role: ROLES.ADMIN,
      name: 'Admin',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const adminToken = await createSessionToken(admin);

    const approveRes = await request(app)
      .post(`/api/admin/reviews/${review._id}/approve`)
      .set('Cookie', `token=${adminToken}`);
    assert.strictEqual(approveRes.status, 200);

    const publicRes = await request(app).get('/api/public/reviews');
    assert.strictEqual(publicRes.status, 200);
    assert.ok(JSON.stringify(publicRes.body).includes('Nice'));
  });

  it('teacher gets 403 on student review submit', async () => {
    const teacher = await User.create({
      email: 'rev.teacher@example.com',
      role: ROLES.TEACHER,
      name: 'Teacher',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const token = await createSessionToken(teacher);

    const res = await request(app)
      .post('/api/student/reviews')
      .set('Cookie', `token=${token}`)
      .send({ rating: 4, comment: 'Teacher review' });
    assert.strictEqual(res.status, 403);
  });
});