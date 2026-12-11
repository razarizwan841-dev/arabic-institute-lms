// batch-assignment.test.js – BT-S1 (admin batch teacher + students assignment)
// Uses the real Express app (app.js) via SuperTest and in-memory MongoDB.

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
const { User, Session, Otp, Level, Batch, Setting } = require('../models');
const sessionService = require('../services/sessionService');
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
  await Promise.all([
    User.deleteMany({}),
    Session.deleteMany({}),
    Otp.deleteMany({}),
    Level.deleteMany({}),
    Setting.deleteMany({}),
    Batch.deleteMany({})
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

async function createLevel() {
  levelCounter += 1;
  return Level.create({
    number: levelCounter,
    category: 'basic',
    fee: 5000,
    title: { en: `Level ${levelCounter}`, ur: `Level ${levelCounter}`, ar: `Level ${levelCounter}` }
  });
}

function schedulePayload(overrides = {}) {
  return { daysOfWeek: [1, 3], startTime: '18:00', endTime: '19:00', timezone: 'Asia/Karachi', ...overrides };
}

async function createBatch({ teacher, students = [], name = 'Batch', nameIsAuto = false, classMode = 'group', schedule, level } = {}) {
  const levelDoc = level || (await createLevel());
  return Batch.create({
    name,
    nameIsAuto,
    levelId: levelDoc._id,
    teacherId: teacher._id,
    students: students.map((student) => student._id),
    classMode,
    schedule: schedule || schedulePayload(),
    status: BATCH_STATUS.ACTIVE
  });
}

async function adminToken() {
  const admin = await createUser(ROLES.ADMIN, 'assign.admin@example.com');
  return createSessionToken(admin);
}

describe('BT-S1 – teacher assignment', () => {
  it('1. teacher change moves the batch to the new teacher (batches + classes lists)', async () => {
    const t1 = await createUser(ROLES.TEACHER, 'assign.t1@example.com');
    const t2 = await createUser(ROLES.TEACHER, 'assign.t2@example.com');
    const student = await createUser(ROLES.STUDENT, 'assign.s1@example.com', { name: 'Ahmed Raza' });
    const batch = await createBatch({ teacher: t1, students: [student] });
    const token = await adminToken();

    const res = await request(app)
      .patch(`/api/admin/batches/${batch._id}/assignment`)
      .set('Cookie', `token=${token}`)
      .send({ teacherId: String(t2._id) });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.id, String(batch._id));
    assert.strictEqual(res.body.data.teacherId, String(t2._id));
    assert.deepStrictEqual(res.body.data.students, [String(student._id)]);
    assert.strictEqual(res.body.data.classMode, 'group');
    assert.strictEqual(res.body.data.studentCount, 1);
    assert.ok(Array.isArray(res.body.warnings));

    const fresh = await Batch.findById(batch._id).lean();
    assert.strictEqual(String(fresh.teacherId), String(t2._id));

    const t2Token = await createSessionToken(t2);
    const t2Batches = await request(app).get('/api/teacher/batches').set('Cookie', `token=${t2Token}`);
    assert.strictEqual(t2Batches.status, 200);
    assert.ok(
      t2Batches.body.data.some((item) => String(item.id) === String(batch._id)),
      'new teacher should see the batch'
    );

    const t1Token = await createSessionToken(t1);
    const t1Batches = await request(app).get('/api/teacher/batches').set('Cookie', `token=${t1Token}`);
    assert.strictEqual(t1Batches.status, 200);
    assert.ok(
      !t1Batches.body.data.some((item) => String(item.id) === String(batch._id)),
      'old teacher must not see the batch'
    );

    const t2Classes = await request(app).get('/api/teacher/classes').set('Cookie', `token=${t2Token}`);
    assert.strictEqual(t2Classes.status, 200);
    assert.ok(
      t2Classes.body.data.some((item) => String(item._id) === String(batch._id)),
      'new teacher should see the batch in GET /api/teacher/classes'
    );
    const t1Classes = await request(app).get('/api/teacher/classes').set('Cookie', `token=${t1Token}`);
    assert.strictEqual(t1Classes.status, 200);
    assert.ok(
      !t1Classes.body.data.some((item) => String(item._id) === String(batch._id)),
      'old teacher must not see the batch in GET /api/teacher/classes'
    );
  });

  it('2. admin list exposes teacherId + students for the edit form', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'assign.t3@example.com');
    const student = await createUser(ROLES.STUDENT, 'assign.s3@example.com');
    const batch = await createBatch({ teacher, students: [student] });
    const token = await adminToken();

    const res = await request(app).get('/api/admin/batches').set('Cookie', `token=${token}`);
    assert.strictEqual(res.status, 200);
    const item = res.body.data.find((entry) => entry.id === String(batch._id));
    assert.ok(item, 'batch should be listed');
    assert.strictEqual(item.teacherId, String(teacher._id));
    assert.deepStrictEqual(item.students, [String(student._id)]);
  });
});

describe('BT-S1 – students assignment', () => {
  it('3. one_to_one student change: new student sees it, old one loses it, auto name follows', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'assign.t4@example.com');
    const s1 = await createUser(ROLES.STUDENT, 'assign.s4a@example.com', { name: 'First Student' });
    const s2 = await createUser(ROLES.STUDENT, 'assign.s4b@example.com', { name: 'Second Student' });
    const batch = await createBatch({
      teacher,
      students: [s1],
      name: 'First Student',
      nameIsAuto: true,
      classMode: 'one_to_one'
    });
    const token = await adminToken();

    const res = await request(app)
      .patch(`/api/admin/batches/${batch._id}/assignment`)
      .set('Cookie', `token=${token}`)
      .send({ students: [String(s2._id)] });

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body.data.students, [String(s2._id)]);
    assert.strictEqual(res.body.data.studentCount, 1);

    const fresh = await Batch.findById(batch._id).lean();
    assert.deepStrictEqual(fresh.students.map(String), [String(s2._id)]);
    assert.strictEqual(fresh.name, 'Second Student', 'auto name must follow the new student');
    assert.strictEqual(fresh.nameIsAuto, true);

    const s2Token = await createSessionToken(s2);
    const s2Classes = await request(app).get('/api/classes').set('Cookie', `token=${s2Token}`);
    assert.strictEqual(s2Classes.status, 200);
    const s2Item = s2Classes.body.data.find((item) => String(item._id) === String(batch._id));
    assert.ok(s2Item, 'new student should see the batch');
    assert.strictEqual(s2Item.studentName, 'Second Student');

    const s1Token = await createSessionToken(s1);
    const s1Classes = await request(app).get('/api/classes').set('Cookie', `token=${s1Token}`);
    assert.strictEqual(s1Classes.status, 200);
    assert.ok(
      !s1Classes.body.data.some((item) => String(item._id) === String(batch._id)),
      'old student must not see the batch'
    );
  });

  it('4. group students add/remove updates membership', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'assign.t5@example.com');
    const s1 = await createUser(ROLES.STUDENT, 'assign.s5a@example.com');
    const s2 = await createUser(ROLES.STUDENT, 'assign.s5b@example.com');
    const batch = await createBatch({ teacher, students: [s1], name: 'Group A' });
    const token = await adminToken();

    const add = await request(app)
      .patch(`/api/admin/batches/${batch._id}/assignment`)
      .set('Cookie', `token=${token}`)
      .send({ students: [String(s1._id), String(s2._id), String(s2._id)] }); // duplicate ignored
    assert.strictEqual(add.status, 200);
    assert.strictEqual(add.body.data.studentCount, 2);

    const s2Token = await createSessionToken(s2);
    const s2Classes = await request(app).get('/api/classes').set('Cookie', `token=${s2Token}`);
    assert.ok(s2Classes.body.data.some((item) => String(item._id) === String(batch._id)));

    const remove = await request(app)
      .patch(`/api/admin/batches/${batch._id}/assignment`)
      .set('Cookie', `token=${token}`)
      .send({ students: [String(s1._id)] });
    assert.strictEqual(remove.status, 200);
    assert.strictEqual(remove.body.data.studentCount, 1);

    const after = await request(app).get('/api/classes').set('Cookie', `token=${s2Token}`);
    assert.ok(
      !after.body.data.some((item) => String(item._id) === String(batch._id)),
      'removed student must not see the batch'
    );
    const fresh = await Batch.findById(batch._id).lean();
    assert.strictEqual(fresh.name, 'Group A', 'group name must stay untouched');
  });
});

describe('BT-S1 – validation & auth', () => {
  it('5. student id as teacherId -> 404; suspended teacher -> 404', async () => {
    const student = await createUser(ROLES.STUDENT, 'assign.s6@example.com');
    const suspended = await createUser(ROLES.TEACHER, 'assign.t6@example.com', {
      accountStatus: ACCOUNT_STATUS.SUSPENDED
    });
    const teacher = await createUser(ROLES.TEACHER, 'assign.t6b@example.com');
    const batch = await createBatch({ teacher });
    const token = await adminToken();

    const asStudent = await request(app)
      .patch(`/api/admin/batches/${batch._id}/assignment`)
      .set('Cookie', `token=${token}`)
      .send({ teacherId: String(student._id) });
    assert.strictEqual(asStudent.status, 404);
    assert.strictEqual(asStudent.body.error.code, 'NOT_FOUND');
    assert.strictEqual(asStudent.body.error.message, 'Active teacher not found');

    const asSuspended = await request(app)
      .patch(`/api/admin/batches/${batch._id}/assignment`)
      .set('Cookie', `token=${token}`)
      .send({ teacherId: String(suspended._id) });
    assert.strictEqual(asSuspended.status, 404);
    assert.strictEqual(asSuspended.body.error.message, 'Active teacher not found');
  });

  it('6. teacher id as student -> 404; malformed ids -> 400', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'assign.t7@example.com');
    const otherTeacher = await createUser(ROLES.TEACHER, 'assign.t7b@example.com');
    const batch = await createBatch({ teacher });
    const token = await adminToken();

    const wrongRole = await request(app)
      .patch(`/api/admin/batches/${batch._id}/assignment`)
      .set('Cookie', `token=${token}`)
      .send({ students: [String(otherTeacher._id)] });
    assert.strictEqual(wrongRole.status, 404);
    assert.strictEqual(wrongRole.body.error.message, 'Active student not found');

    const badTeacherId = await request(app)
      .patch(`/api/admin/batches/${batch._id}/assignment`)
      .set('Cookie', `token=${token}`)
      .send({ teacherId: 'not-an-id' });
    assert.strictEqual(badTeacherId.status, 400);
    assert.strictEqual(badTeacherId.body.error.code, 'VALIDATION');

    const badStudentId = await request(app)
      .patch(`/api/admin/batches/${batch._id}/assignment`)
      .set('Cookie', `token=${token}`)
      .send({ students: ['xyz'] });
    assert.strictEqual(badStudentId.status, 400);
    assert.strictEqual(badStudentId.body.error.code, 'VALIDATION');
  });

  it('7. one_to_one with 2 students -> 400 field students; empty body -> 400', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'assign.t8@example.com');
    const s1 = await createUser(ROLES.STUDENT, 'assign.s8a@example.com');
    const s2 = await createUser(ROLES.STUDENT, 'assign.s8b@example.com');
    const batch = await createBatch({ teacher, students: [s1], classMode: 'one_to_one' });
    const token = await adminToken();

    const two = await request(app)
      .patch(`/api/admin/batches/${batch._id}/assignment`)
      .set('Cookie', `token=${token}`)
      .send({ students: [String(s1._id), String(s2._id)] });
    assert.strictEqual(two.status, 400);
    assert.strictEqual(two.body.error.code, 'VALIDATION');
    assert.ok(two.body.error.details.some((d) => d.field === 'students'));

    const empty = await request(app)
      .patch(`/api/admin/batches/${batch._id}/assignment`)
      .set('Cookie', `token=${token}`)
      .send({});
    assert.strictEqual(empty.status, 400);
    assert.strictEqual(empty.body.error.code, 'VALIDATION');

    const fresh = await Batch.findById(batch._id).lean();
    assert.strictEqual(fresh.students.length, 1, 'failed validations must not change the batch');
  });

  it('8. student token -> 403; unauthenticated -> 401', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'assign.t9@example.com');
    const batch = await createBatch({ teacher });
    const student = await createUser(ROLES.STUDENT, 'assign.s9@example.com');
    const studentSession = await createSessionToken(student);

    const forbidden = await request(app)
      .patch(`/api/admin/batches/${batch._id}/assignment`)
      .set('Cookie', `token=${studentSession}`)
      .send({ teacherId: String(teacher._id) });
    assert.strictEqual(forbidden.status, 403);
    assert.strictEqual(forbidden.body.error.code, 'FORBIDDEN');

    const unauth = await request(app)
      .patch(`/api/admin/batches/${batch._id}/assignment`)
      .send({ teacherId: String(teacher._id) });
    assert.strictEqual(unauth.status, 401);
    assert.strictEqual(unauth.body.error.code, 'UNAUTHENTICATED');
  });

  it('9. unknown batch -> 404', async () => {
    const token = await adminToken();
    const res = await request(app)
      .patch(`/api/admin/batches/${new mongoose.Types.ObjectId()}/assignment`)
      .set('Cookie', `token=${token}`)
      .send({ students: [] });
    assert.strictEqual(res.status, 404);
    assert.strictEqual(res.body.error.code, 'NOT_FOUND');
  });
});

describe('BT-S1 – overlap warnings', () => {
  it('10. teacher change into an overlapping schedule -> OVERLAP warning (200, not blocked)', async () => {
    const t1 = await createUser(ROLES.TEACHER, 'assign.t10a@example.com');
    const t2 = await createUser(ROLES.TEACHER, 'assign.t10b@example.com');
    const existing = await createBatch({ teacher: t1, name: 'Existing A' });
    const target = await createBatch({ teacher: t2, name: 'Target B', schedule: existing.schedule });
    const token = await adminToken();

    const res = await request(app)
      .patch(`/api/admin/batches/${target._id}/assignment`)
      .set('Cookie', `token=${token}`)
      .send({ teacherId: String(t1._id) });

    assert.strictEqual(res.status, 200, 'warnings must not block the update');
    const overlap = res.body.warnings.find((w) => w.code === 'OVERLAP');
    assert.ok(overlap, 'OVERLAP warning expected');
    assert.strictEqual(String(overlap.batchId), String(existing._id));

    const fresh = await Batch.findById(target._id).lean();
    assert.strictEqual(String(fresh.teacherId), String(t1._id), 'assignment must still be saved');
  });

  it('11. adding a student who has an overlapping batch -> STUDENT_OVERLAP warning', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'assign.t11@example.com');
    const s1 = await createUser(ROLES.STUDENT, 'assign.s11a@example.com');
    const s2 = await createUser(ROLES.STUDENT, 'assign.s11b@example.com');
    const existing = await createBatch({ teacher, students: [s1], name: 'Morning A' });
    const target = await createBatch({
      teacher,
      students: [s2],
      name: 'Morning B',
      schedule: existing.schedule
    });
    const token = await adminToken();

    const res = await request(app)
      .patch(`/api/admin/batches/${target._id}/assignment`)
      .set('Cookie', `token=${token}`)
      .send({ students: [String(s1._id), String(s2._id)] });

    assert.strictEqual(res.status, 200);
    const overlap = res.body.warnings.find((w) => w.code === 'STUDENT_OVERLAP');
    assert.ok(overlap, 'STUDENT_OVERLAP warning expected');
    assert.strictEqual(String(overlap.batchId), String(existing._id));
    assert.strictEqual(String(overlap.studentId), String(s1._id));

    const fresh = await Batch.findById(target._id).lean();
    assert.strictEqual(fresh.students.length, 2, 'assignment must still be saved');
  });
});
