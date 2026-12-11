// public-batches.test.js – Public batches by level + admission batch-level match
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
const { User, Level, Batch } = require('../models');
const { ROLES, ACCOUNT_STATUS, BATCH_STATUS } = require('../config/constants');

let mongoServer;
let levelCounter = 0;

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
  levelCounter = 0;
  await Promise.all([Batch.deleteMany({}), Level.deleteMany({}), User.deleteMany({})]);
});

async function createLevel(number = 1) {
  levelCounter += 1;
  return Level.create({
    number,
    category: 'basic',
    fee: 5000,
    title: { en: `Level ${number}`, ur: `Level ${number}`, ar: `Level ${number}` }
  });
}

async function createBatchForLevel(levelNumber, teacher, name = 'Batch') {
  const level = await createLevel(levelNumber);
  return Batch.create({
    name,
    levelId: level._id,
    teacherId: teacher._id,
    schedule: { daysOfWeek: [1], startTime: '18:00', endTime: '19:00', timezone: 'Asia/Karachi' },
    status: BATCH_STATUS.ACTIVE
  });
}

describe('Public batches by level (ADM10)', () => {
  it('level filter returns only active batches of that level', async () => {
    const teacher = await User.create({
      email: 'pub.teacher@example.com',
      role: ROLES.TEACHER,
      name: 'Teacher',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const level1Batch = await createBatchForLevel(1, teacher, 'Level1 Batch');
    await createBatchForLevel(2, teacher, 'Level2 Batch');

    const res = await request(app).get('/api/public/batches?levelId=1');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.length, 1);
    assert.strictEqual(String(res.body.data[0].id), String(level1Batch._id));
    const text = JSON.stringify(res.body);
    assert.ok(!text.includes('teacherId'));
    assert.ok(!text.includes('students'));
  });

  it('mismatched batchId returns 400', async () => {
    const teacher = await User.create({
      email: 'pub.teacher2@example.com',
      role: ROLES.TEACHER,
      name: 'Teacher2',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const level1Batch = await createBatchForLevel(1, teacher, 'L1 Batch');
    const level2Batch = await createBatchForLevel(2, teacher, 'L2 Batch');

    const res = await request(app)
      .post('/api/public/pre-register')
      .send({
        name: 'Ali',
        phone: '123',
        email: 'ali@example.com',
        selectedLevel: 1,
        batchId: String(level2Batch._id),
        turnstileToken: 'dummy_token'
      });
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION');
  });

  it('matching batchId returns 201', async () => {
    const teacher = await User.create({
      email: 'pub.teacher3@example.com',
      role: ROLES.TEACHER,
      name: 'Teacher3',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const level1Batch = await createBatchForLevel(1, teacher, 'L1 Batch');

    const res = await request(app)
      .post('/api/public/pre-register')
      .send({
        name: 'Ali',
        phone: '123',
        email: 'ali2@example.com',
        selectedLevel: 1,
        batchId: String(level1Batch._id),
        turnstileToken: 'dummy_token'
      });
    assert.strictEqual(res.status, 201);
  });
});