// books-storage.test.js – R2-S1 books direct upload (presigned PUT), free-tier gates, downloads
// R2Service is fully stubbed: koi real Cloudflare call nahi, koi credential nahi.
const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

// Test environment variables (same as the other suites)
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_super_secure_32_characters_minimum';
process.env.TOTP_ENC_KEY = Buffer.from('0123456789abcdef0123456789abcdef').toString('base64');
process.env.OTP_SECRET = Buffer.from('0123456789abcdef0123456789abcdef').toString('base64');
process.env.OTP_TTL_MINUTES = '10';
process.env.OTP_MAX_ATTEMPTS = '5';
process.env.OTP_RESEND_COOLDOWN_SECONDS = '2';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';

const app = require('../app');
const { User, Session, Otp, Level, Batch, Book, Counter } = require('../models');
const sessionService = require('../services/sessionService');
const r2Service = require('../services/r2Service');
const usageService = require('../services/usageService');
const { getMonthString } = require('../utils/dates');
const {
  ROLES,
  ACCOUNT_STATUS,
  BOOK_MAX_MB,
  BOOK_MAX_BYTES,
  BOOK_STATUS,
  USAGE_LEVELS
} = require('../config/constants');

const GIGABYTE = 1024 * 1024 * 1024;
const STORAGE_LIMIT_BYTES = 10 * GIGABYTE; // R2_FREE_STORAGE_GB default 10
const CLASS_A_LIMIT = 1000000; // R2_CLASS_A_FREE default
const CLASS_B_LIMIT = 10000000; // R2_CLASS_B_FREE default

let mongoServer;
let r2Calls;
const r2Original = { ...r2Service };

function installR2Stubs(overrides = {}) {
  r2Calls = { put: [], get: [], head: [], bytes: [], deleted: [] };

  r2Service.getPresignedPutUrl = async (key, options = {}) => {
    r2Calls.put.push({ key, options });
    const expiresIn = Number(options.expiresIn) || 300;
    // Signed URL mein key embed nahi (test assertion: response mein fileKey nahi)
    return { key, expiresIn, url: `https://r2.test.local/put?expires=${expiresIn}&sig=stub` };
  };

  r2Service.getPresignedGetUrl = async (key, expiresIn = 300) => {
    r2Calls.get.push({ key, expiresIn });
    return `https://r2.test.local/get?expires=${expiresIn}&sig=stub`;
  };

  r2Service.headObject = async (key) => {
    r2Calls.head.push(key);
    return (
      overrides.head || {
        key,
        exists: true,
        contentLength: 2048,
        contentType: 'application/pdf'
      }
    );
  };

  r2Service.getObjectBytes = async (key) => {
    r2Calls.bytes.push(key);
    return overrides.bytes || Buffer.from('%PDF-1.4 stub', 'utf8');
  };

  r2Service.deleteObject = async (key) => {
    r2Calls.deleted.push(key);
    return true;
  };
}

before(async () => {
  mongoServer = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  const uri = mongoServer.getUri();
  process.env.MONGODB_URI = uri;
  await mongoose.connect(uri);
  await Promise.all([User.init(), Level.init(), Batch.init(), Book.init()]);
});

after(async () => {
  Object.assign(r2Service, r2Original);
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

beforeEach(async () => {
  installR2Stubs();
  await Promise.all([
    Counter.deleteMany({}),
    Book.deleteMany({}),
    Batch.deleteMany({}),
    Level.deleteMany({}),
    Session.deleteMany({}),
    Otp.deleteMany({}),
    User.deleteMany({})
  ]);
});

async function createUser(role, email, extra = {}) {
  return User.create({
    email,
    role,
    name: `${role} user`,
    gender: 'male',
    accountStatus: ACCOUNT_STATUS.ACTIVE,
    emailVerified: true,
    ...extra
  });
}

async function createSessionToken(user) {
  const session = await sessionService.createSession({
    userId: user._id,
    role: user.role,
    ip: '127.0.0.1'
  });
  return session.token;
}

async function loginAs(role, email, extra = {}) {
  const user = await createUser(role, email, extra);
  const token = await createSessionToken(user);
  return { user, cookie: `token=${token}` };
}

async function createLevel(number = 1) {
  return Level.create({
    number,
    category: 'basic',
    fee: 5000,
    title: { en: `Level ${number}`, ur: `Level ${number}`, ar: `Level ${number}` }
  });
}

async function presignAsAdmin(cookie, levelId, body = {}) {
  return request(app)
    .post('/api/admin/books/presign')
    .set('Cookie', cookie)
    .send({
      levelId,
      title: 'Juz Amma',
      sizeBytes: 4096,
      isPublic: false,
      ...body
    });
}

describe('R2-S1 – Admin book presign and confirm', () => {
  it('presign returns a 300s PUT URL and never a fileKey field', async () => {
    const { cookie } = await loginAs(ROLES.ADMIN, 'r2.presign@example.com');
    const level = await createLevel();

    const res = await presignAsAdmin(cookie, level._id);

    assert.strictEqual(res.status, 201, JSON.stringify(res.body));
    assert.ok(res.body.data.url, 'presigned PUT URL chahiye');
    assert.ok(res.body.data.uploadKey, 'confirm ke liye uploadKey chahiye');
    assert.ok(!('fileKey' in res.body.data), 'fileKey field kabhi nahi');
    assert.strictEqual(res.body.data.expiresIn, 300);
    assert.ok(res.body.data.expiresIn >= 300 && res.body.data.expiresIn <= 600, 'PUT expiry 300-600s');
    assert.strictEqual(r2Calls.put.length, 1);
    assert.strictEqual(r2Calls.put[0].options.contentType, 'application/pdf');
    assert.strictEqual(r2Calls.put[0].options.contentLength, 4096);
  });

  it('BOOK_MAX_MB is 100 and a bigger file is refused with 413', async () => {
    assert.strictEqual(BOOK_MAX_MB, 100);
    assert.strictEqual(BOOK_MAX_BYTES, 100 * 1024 * 1024);

    const { cookie } = await loginAs(ROLES.ADMIN, 'r2.size@example.com');
    const level = await createLevel();

    const res = await presignAsAdmin(cookie, level._id, { sizeBytes: BOOK_MAX_BYTES + 1 });

    assert.strictEqual(res.status, 413);
    assert.strictEqual(res.body.error.code, 'FILE_TOO_LARGE');
    assert.strictEqual(r2Calls.put.length, 0, 'gate ke baad URL banna nahi chahiye');
  });

  it('confirm runs HEAD + magic bytes and marks the book ready', async () => {
    const { cookie } = await loginAs(ROLES.ADMIN, 'r2.confirm@example.com');
    const level = await createLevel();

    const presigned = await presignAsAdmin(cookie, level._id);
    const res = await request(app)
      .post('/api/admin/books/confirm')
      .set('Cookie', cookie)
      .send({
        uploadKey: presigned.body.data.uploadKey,
        levelId: level._id,
        title: 'Juz Amma',
        isPublic: false
      });

    assert.strictEqual(res.status, 201, JSON.stringify(res.body));
    assert.strictEqual(res.body.data.status, BOOK_STATUS.READY);
    assert.ok(!('fileKey' in res.body.data), 'fileKey field kabhi nahi');
    assert.strictEqual(r2Calls.head.length, 1);
    assert.strictEqual(r2Calls.bytes.length, 1);

    const list = await request(app).get('/api/admin/books').set('Cookie', cookie);
    assert.strictEqual(list.status, 200);
    assert.strictEqual(list.body.data.length, 1);
    assert.ok(!('fileKey' in list.body.data[0]), 'list mein fileKey nahi');
    assert.strictEqual(list.body.data[0].status, BOOK_STATUS.READY);
  });

  it('confirm rejects a non-PDF object with 422 and deletes it', async () => {
    installR2Stubs({ bytes: Buffer.from('GIF89a-not-a-pdf', 'utf8') });

    const { cookie } = await loginAs(ROLES.ADMIN, 'r2.reject@example.com');
    const level = await createLevel();
    const presigned = await presignAsAdmin(cookie, level._id);

    const res = await request(app)
      .post('/api/admin/books/confirm')
      .set('Cookie', cookie)
      .send({
        uploadKey: presigned.body.data.uploadKey,
        levelId: level._id,
        title: 'Fake PDF',
        isPublic: false
      });

    assert.strictEqual(res.status, 422);
    assert.strictEqual(res.body.error.code, 'FILE_REJECTED');
    assert.strictEqual(r2Calls.deleted.length, 1, 'galat object R2 se delete hona chahiye');

    const book = await Book.findOne({ title: 'Fake PDF' }).lean();
    assert.strictEqual(book.status, BOOK_STATUS.REJECTED);
  });

  it('confirm 404 when the object was never uploaded', async () => {
    installR2Stubs({ head: { key: 'books/missing.pdf', exists: false, contentLength: 0 } });

    const { cookie } = await loginAs(ROLES.ADMIN, 'r2.missing@example.com');
    const level = await createLevel();

    const res = await request(app)
      .post('/api/admin/books/confirm')
      .set('Cookie', cookie)
      .send({ uploadKey: 'books/missing.pdf', levelId: level._id, title: 'Nope' });

    assert.strictEqual(res.status, 404);
    assert.strictEqual(res.body.error.code, 'NOT_FOUND');
    assert.strictEqual(await Book.countDocuments(), 0);
  });
});

describe('R2-S1 – free-tier gates (80% warning, 90% block)', () => {
  it('storage at 80% warns but still allows a new upload', async () => {
    const { cookie } = await loginAs(ROLES.ADMIN, 'r2.warn@example.com');
    const level = await createLevel();
    await Book.create({
      levelId: level._id,
      title: 'Big book',
      fileKey: 'books/big.pdf',
      fileSize: STORAGE_LIMIT_BYTES * 0.8
    });

    const usage = await usageService.getStorageUsage();
    assert.strictEqual(usage.percent, 80);
    assert.strictEqual(usage.level, USAGE_LEVELS.WARNING);

    const res = await presignAsAdmin(cookie, level._id);
    assert.strictEqual(res.status, 201, JSON.stringify(res.body));
    assert.strictEqual(res.body.data.usage.storage.level, USAGE_LEVELS.WARNING);
  });

  it('storage at 90% blocks new uploads with 403 STORAGE_BLOCKED', async () => {
    const { cookie } = await loginAs(ROLES.ADMIN, 'r2.block@example.com');
    const level = await createLevel();
    await Book.create({
      levelId: level._id,
      title: 'Nearly full',
      fileKey: 'books/full.pdf',
      fileSize: STORAGE_LIMIT_BYTES * 0.9
    });

    const usage = await usageService.getStorageUsage();
    assert.strictEqual(usage.percent, 90);
    assert.strictEqual(usage.level, USAGE_LEVELS.BLOCK);

    const res = await presignAsAdmin(cookie, level._id);
    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.error.code, 'STORAGE_BLOCKED');
    assert.strictEqual(r2Calls.put.length, 0);
  });

  it('Class A at 90% blocks new uploads with 429 UPLOAD_LIMIT_REACHED', async () => {
    const { cookie } = await loginAs(ROLES.ADMIN, 'r2.classa@example.com');
    const level = await createLevel();
    await Counter.create({
      _id: usageService.classAKey(),
      sequenceValue: CLASS_A_LIMIT * 0.9
    });

    const res = await presignAsAdmin(cookie, level._id);
    assert.strictEqual(res.status, 429);
    assert.strictEqual(res.body.error.code, 'UPLOAD_LIMIT_REACHED');
    assert.strictEqual(r2Calls.put.length, 0);
  });

  it('Class A below 90% still allows uploads', async () => {
    const { cookie } = await loginAs(ROLES.ADMIN, 'r2.classa-ok@example.com');
    const level = await createLevel();
    await Counter.create({
      _id: usageService.classAKey(),
      sequenceValue: Math.floor(CLASS_A_LIMIT * 0.75)
    });

    const res = await presignAsAdmin(cookie, level._id);
    assert.strictEqual(res.status, 201, JSON.stringify(res.body));
    assert.strictEqual(res.body.data.usage.classA.level, USAGE_LEVELS.OK);

    // 80-90% ke darmiyan upload allowed par warning milti hai
    await Counter.findByIdAndUpdate(usageService.classAKey(), {
      $set: { sequenceValue: Math.floor(CLASS_A_LIMIT * 0.85) }
    });
    const warned = await presignAsAdmin(cookie, level._id);
    assert.strictEqual(warned.status, 201, JSON.stringify(warned.body));
    assert.strictEqual(warned.body.data.usage.classA.level, USAGE_LEVELS.WARNING);
  });

  it('delete stays allowed at 90% (storage and Class A)', async () => {
    const { cookie } = await loginAs(ROLES.ADMIN, 'r2.delete@example.com');
    const level = await createLevel();
    const fullBook = await Book.create({
      levelId: level._id,
      title: 'Nearly full',
      fileKey: 'books/full.pdf',
      fileSize: STORAGE_LIMIT_BYTES * 0.95
    });
    const smallBook = await Book.create({
      levelId: level._id,
      title: 'Small book',
      fileKey: 'books/small.pdf',
      fileSize: 2048
    });
    await Counter.create({ _id: usageService.classAKey(), sequenceValue: CLASS_A_LIMIT });

    // Gate band hai...
    const blocked = await presignAsAdmin(cookie, level._id);
    assert.ok([403, 429].includes(blocked.status), `blocked expected, got ${blocked.status}`);

    // ...par delete hamesha allowed.
    const res = await request(app)
      .delete(`/api/admin/books/${smallBook._id}`)
      .set('Cookie', cookie);

    assert.strictEqual(res.status, 200, JSON.stringify(res.body));
    assert.strictEqual(r2Calls.deleted.length, 1);
    assert.strictEqual(await Book.countDocuments({ _id: smallBook._id }), 0);
    assert.ok(await Book.exists({ _id: fullBook._id }), 'dusri book bani rehni chahiye');
  });
});

describe('R2-S1 – student book list and download', () => {
  async function seedStudentBooks() {
    const { user, cookie } = await loginAs(ROLES.STUDENT, 'r2.student@example.com', {
      confirmedLevel: 1
    });
    const ownLevel = await createLevel(1);
    await createLevel(2);
    const ownBook = await Book.create({
      levelId: ownLevel._id,
      title: 'My level book',
      fileKey: 'books/mine-secret.pdf',
      fileSize: 2048,
      isPublic: false
    });
    return { user, cookie, ownLevel, ownBook };
  }

  it('presigned GET expiry stays within 300-600s and the response has only {url}', async () => {
    const { cookie, ownBook } = await seedStudentBooks();

    const res = await request(app)
      .get(`/api/student/books/${ownBook._id}/download`)
      .set('Cookie', cookie);

    assert.strictEqual(res.status, 200, JSON.stringify(res.body));
    assert.deepStrictEqual(Object.keys(res.body.data), ['url'], 'sirf {url} jaana chahiye');
    assert.ok(!('fileKey' in res.body.data), 'fileKey field kabhi nahi');
    assert.ok(!JSON.stringify(res.body).includes('books/mine-secret.pdf'), 'key string leak nahi');

    assert.strictEqual(r2Calls.get.length, 1);
    const expiresIn = r2Calls.get[0].expiresIn;
    assert.ok(expiresIn >= 300 && expiresIn <= 600, `GET expiry 300-600s, got ${expiresIn}`);
  });

  it('download 429 SIGNED_URL_PAUSED when Class B issuance is over 90%', async () => {
    const { cookie, ownBook } = await seedStudentBooks();
    await Counter.create({
      _id: usageService.classBKey(),
      sequenceValue: CLASS_B_LIMIT
    });

    const res = await request(app)
      .get(`/api/student/books/${ownBook._id}/download`)
      .set('Cookie', cookie);

    assert.strictEqual(res.status, 429);
    assert.strictEqual(res.body.error.code, 'SIGNED_URL_PAUSED');
    assert.strictEqual(r2Calls.get.length, 0, 'paused hone par URL issue nahi hona chahiye');

    const counter = await Counter.findById(usageService.classBKey()).lean();
    assert.strictEqual(counter.sequenceValue, CLASS_B_LIMIT, 'counter badha nahi');
  });

  it('download 429 is not hit below the Class B limit', async () => {
    const { cookie, ownBook } = await seedStudentBooks();
    await Counter.create({
      _id: usageService.classBKey(),
      sequenceValue: Math.floor(CLASS_B_LIMIT * 0.89)
    });

    const res = await request(app)
      .get(`/api/student/books/${ownBook._id}/download`)
      .set('Cookie', cookie);

    assert.strictEqual(res.status, 200);
    const counter = await Counter.findById(usageService.classBKey()).lean();
    assert.strictEqual(counter.sequenceValue, Math.floor(CLASS_B_LIMIT * 0.89) + 1, 'har issuance count hoti hai');
  });

  it('hidden and uploading books are not downloadable (404)', async () => {
    const { cookie, ownLevel } = await seedStudentBooks();

    const hidden = await Book.create({
      levelId: ownLevel._id,
      title: 'Hidden',
      fileKey: 'books/hidden.pdf',
      fileSize: 10,
      isHidden: true
    });
    const uploading = await Book.create({
      levelId: ownLevel._id,
      title: 'Uploading',
      fileKey: 'books/uploading.pdf',
      fileSize: 10,
      status: BOOK_STATUS.UPLOADING
    });

    for (const book of [hidden, uploading]) {
      const res = await request(app)
        .get(`/api/student/books/${book._id}/download`)
        .set('Cookie', cookie);
      assert.strictEqual(res.status, 404, `${book.title} -> 404`);
      assert.strictEqual(res.body.error.code, 'NOT_FOUND');
    }
    assert.strictEqual(r2Calls.get.length, 0);
  });

  it('student list only shows own-level or public ready books (no fileKey)', async () => {
    const { cookie, ownLevel } = await seedStudentBooks();
    const otherLevel = await Level.findOne({ number: 2 }).lean();

    const privateOther = await Book.create({
      levelId: otherLevel._id,
      title: 'Other level private',
      fileKey: 'books/other-secret.pdf',
      fileSize: 10,
      isPublic: false
    });
    await Book.create({
      levelId: otherLevel._id,
      title: 'Other level public',
      fileKey: 'books/other-public.pdf',
      fileSize: 10,
      isPublic: true
    });
    await Book.create({
      levelId: ownLevel._id,
      title: 'Hidden mine',
      fileKey: 'books/hidden-mine.pdf',
      fileSize: 10,
      isHidden: true
    });

    const res = await request(app).get('/api/student/books').set('Cookie', cookie);

    assert.strictEqual(res.status, 200);
    const titles = res.body.data.map((book) => book.title).sort();
    assert.deepStrictEqual(titles, ['My level book', 'Other level public']);
    assert.ok(!JSON.stringify(res.body).includes('books/other-secret.pdf'));
    assert.ok(!('fileKey' in res.body.data[0]), 'fileKey field kabhi nahi');
    assert.ok(await Book.exists({ _id: privateOther._id }), 'private book sirf list se gayab hai');
  });
});

describe('R2-S1 – admin list, hide and delete', () => {
  it('setHidden toggles isHidden without touching status', async () => {
    const { cookie } = await loginAs(ROLES.ADMIN, 'r2.hide@example.com');
    const level = await createLevel();
    const book = await Book.create({
      levelId: level._id,
      title: 'Toggle me',
      fileKey: 'books/toggle.pdf',
      fileSize: 10
    });

    const hidden = await request(app)
      .patch(`/api/admin/books/${book._id}/hidden`)
      .set('Cookie', cookie)
      .send({ isHidden: true });

    assert.strictEqual(hidden.status, 200);
    assert.strictEqual(hidden.body.data.isHidden, true);
    assert.strictEqual(hidden.body.data.status, BOOK_STATUS.READY);
    assert.ok(!('fileKey' in hidden.body.data));

    const shown = await request(app)
      .patch(`/api/admin/books/${book._id}/hidden`)
      .set('Cookie', cookie)
      .send({ isHidden: false });
    assert.strictEqual(shown.body.data.isHidden, false);

    const invalid = await request(app)
      .patch(`/api/admin/books/${book._id}/hidden`)
      .set('Cookie', cookie)
      .send({ isHidden: 'yes' });
    assert.strictEqual(invalid.status, 400);
  });

  it('non-admin cannot use the book endpoints', async () => {
    const { cookie } = await loginAs(ROLES.STUDENT, 'r2.forbidden@example.com');
    const level = await createLevel();

    const res = await presignAsAdmin(cookie, level._id);
    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.error.code, 'FORBIDDEN');
  });
});

describe('R2-S1 – founder storage endpoint', () => {
  it('returns storage, classA, classB (source cloudflare-verify) and cloudflareUrl', async () => {
    const { cookie } = await loginAs(ROLES.FOUNDER, 'r2.founder@example.com');
    const level = await createLevel();
    await Book.create({
      levelId: level._id,
      title: 'Used book',
      fileKey: 'books/used.pdf',
      fileSize: STORAGE_LIMIT_BYTES * 0.5
    });
    await Counter.create({ _id: usageService.classAKey(), sequenceValue: 5000 });
    await Counter.create({ _id: usageService.classBKey(), sequenceValue: 2500 });

    const res = await request(app).get('/api/founder/storage').set('Cookie', cookie);

    assert.strictEqual(res.status, 200, JSON.stringify(res.body));
    const { storage, classA, classB, cloudflareUrl } = res.body.data;
    assert.strictEqual(storage.percent, 50);
    assert.strictEqual(storage.level, USAGE_LEVELS.OK);
    assert.strictEqual(classA.used, 5000);
    assert.strictEqual(classA.limit, CLASS_A_LIMIT);
    assert.strictEqual(classB.used, 2500);
    assert.strictEqual(classB.limit, CLASS_B_LIMIT);
    assert.strictEqual(classB.source, 'cloudflare-verify');
    assert.ok(cloudflareUrl.startsWith('https://dash.cloudflare.com'));
    assert.ok(!('fileKey' in res.body.data));
  });

  it('students cannot read founder storage', async () => {
    const { cookie } = await loginAs(ROLES.STUDENT, 'r2.founder-student@example.com');
    const res = await request(app).get('/api/founder/storage').set('Cookie', cookie);
    assert.strictEqual(res.status, 403);
  });
});
