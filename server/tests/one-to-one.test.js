// one-to-one.test.js – O2O-1 (one_to_one auto name + live studentName + admin rename + public PII mask)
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
const { ROLES, ACCOUNT_STATUS } = require('../config/constants');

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

function schedulePayload() {
  return { daysOfWeek: [1, 3], startTime: '18:00', endTime: '19:00', timezone: 'Asia/Karachi' };
}

async function createBatch({ teacher, students = [], name, nameIsAuto = false, classMode = 'group', level } = {}) {
  const levelDoc = level || (await createLevel());
  return Batch.create({
    name,
    nameIsAuto,
    levelId: levelDoc._id,
    teacherId: teacher._id,
    students: students.map((student) => student._id),
    classMode,
    schedule: schedulePayload()
  });
}

describe('O2O-1 – one_to_one auto name', () => {
  it('1. one_to_one create without name auto-uses the student name (nameIsAuto true)', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'o2o.teacher@example.com');
    const student = await createUser(ROLES.STUDENT, 'o2o.student@example.com', { name: 'Ahmed Raza' });
    const level = await createLevel();
    const token = await createSessionToken(teacher);

    const res = await request(app)
      .post('/api/classes')
      .set('Cookie', `token=${token}`)
      .send({
        levelId: level._id,
        students: [String(student._id)],
        classMode: 'one_to_one',
        schedule: schedulePayload()
      });

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.data.name, 'Ahmed Raza');
    assert.strictEqual(res.body.data.nameIsAuto, true);

    const fresh = await Batch.findById(res.body.data._id).lean();
    assert.strictEqual(fresh.name, 'Ahmed Raza');
    assert.strictEqual(fresh.nameIsAuto, true);
  });

  it('2. one_to_one create with an explicit name keeps it (nameIsAuto false)', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'o2o.teacher2@example.com');
    const student = await createUser(ROLES.STUDENT, 'o2o.student2@example.com', { name: 'Ahmed Raza' });
    const level = await createLevel();
    const token = await createSessionToken(teacher);

    const res = await request(app)
      .post('/api/classes')
      .set('Cookie', `token=${token}`)
      .send({
        name: 'Custom O2O',
        levelId: level._id,
        students: [String(student._id)],
        classMode: 'one_to_one',
        schedule: schedulePayload()
      });

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.data.name, 'Custom O2O');
    assert.strictEqual(res.body.data.nameIsAuto, false);

    const fresh = await Batch.findById(res.body.data._id).lean();
    assert.strictEqual(fresh.name, 'Custom O2O');
    assert.strictEqual(fresh.nameIsAuto, false);
  });

  it('3. group create without name -> 400 VALIDATION (name still required)', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'o2o.group@example.com');
    const level = await createLevel();
    const token = await createSessionToken(teacher);

    const res = await request(app)
      .post('/api/classes')
      .set('Cookie', `token=${token}`)
      .send({ levelId: level._id, classMode: 'group', schedule: schedulePayload() });

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION');
    assert.ok(res.body.error.details.some((d) => d.field === 'name'));
  });

  it('4. one_to_one with 0 students and no name -> 400 VALIDATION', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'o2o.empty@example.com');
    const level = await createLevel();
    const token = await createSessionToken(teacher);

    const res = await request(app)
      .post('/api/classes')
      .set('Cookie', `token=${token}`)
      .send({ levelId: level._id, students: [], classMode: 'one_to_one', schedule: schedulePayload() });

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION');
    assert.ok(res.body.error.details.some((d) => d.field === 'name'));
  });
});

describe('O2O-1 – live studentName in listings', () => {
  it('5. renaming the student updates studentName in student + teacher listings; group stays null', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'o2o.t5@example.com');
    const student = await createUser(ROLES.STUDENT, 'o2o.s5@example.com', { name: 'Ahmed Raza' });
    const student2 = await createUser(ROLES.STUDENT, 'o2o.s5b@example.com', { name: 'Other Student' });
    const level = await createLevel();

    const o2o = await createBatch({
      teacher,
      students: [student],
      name: 'Ahmed Raza',
      nameIsAuto: true,
      classMode: 'one_to_one',
      level
    });
    const group = await createBatch({
      teacher,
      students: [student, student2],
      name: 'Group A',
      classMode: 'group',
      level
    });

    // Rename outside any API (no student-name endpoint exists yet) – listings must stay live.
    await User.updateOne({ _id: student._id }, { $set: { name: 'Ali Updated' } });

    const studentToken = await createSessionToken(student);
    const studentRes = await request(app).get('/api/classes').set('Cookie', `token=${studentToken}`);
    assert.strictEqual(studentRes.status, 200);
    const studentO2O = studentRes.body.data.find((item) => String(item._id) === String(o2o._id));
    const studentGroup = studentRes.body.data.find((item) => String(item._id) === String(group._id));
    assert.strictEqual(studentO2O.studentName, 'Ali Updated');
    assert.strictEqual(studentGroup.studentName, null);

    const teacherToken = await createSessionToken(teacher);
    const teacherRes = await request(app).get('/api/teacher/batches').set('Cookie', `token=${teacherToken}`);
    assert.strictEqual(teacherRes.status, 200);
    const teacherO2O = teacherRes.body.data.find((item) => String(item.id) === String(o2o._id));
    const teacherGroup = teacherRes.body.data.find((item) => String(item.id) === String(group._id));
    assert.strictEqual(teacherO2O.studentName, 'Ali Updated');
    assert.strictEqual(teacherGroup.studentName, null);
  });

  it('8. classes response exposes the name only (no email/phone/id inside studentName)', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'o2o.t8@example.com');
    const student = await createUser(ROLES.STUDENT, 'o2o.private@example.com', {
      name: 'Ahmed Raza',
      phone: '+923001112233'
    });
    const level = await createLevel();
    await createBatch({
      teacher,
      students: [student],
      name: 'Ahmed Raza',
      nameIsAuto: true,
      classMode: 'one_to_one',
      level
    });

    const studentToken = await createSessionToken(student);
    const res = await request(app).get('/api/classes').set('Cookie', `token=${studentToken}`);
    assert.strictEqual(res.status, 200);

    const text = JSON.stringify(res.body);
    assert.ok(!text.includes(student.email), 'email must not leak');
    assert.ok(!text.includes(student.phone), 'phone must not leak');

    const item = res.body.data[0];
    assert.strictEqual(typeof item.studentName, 'string');
    assert.strictEqual(item.studentName, 'Ahmed Raza');
    assert.ok(!item.studentName.includes('@'), 'studentName must not be an email');
    assert.ok(!/^[0-9a-f]{24}$/i.test(item.studentName), 'studentName must not be an id');
  });
});

describe('O2O-1 – admin rename + group safety', () => {
  it('6. admin rename -> nameIsAuto false; stored name stops following the student', async () => {
    const admin = await createUser(ROLES.ADMIN, 'o2o.admin@example.com');
    const adminToken = await createSessionToken(admin);
    const teacher = await createUser(ROLES.TEACHER, 'o2o.t6@example.com');
    const student = await createUser(ROLES.STUDENT, 'o2o.s6@example.com', { name: 'Ahmed Raza' });
    const level = await createLevel();
    const o2o = await createBatch({
      teacher,
      students: [student],
      name: 'Ahmed Raza',
      nameIsAuto: true,
      classMode: 'one_to_one',
      level
    });

    const res = await request(app)
      .patch(`/api/admin/batches/${o2o._id}/name`)
      .set('Cookie', `token=${adminToken}`)
      .send({ name: 'Custom Label' });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.name, 'Custom Label');
    assert.strictEqual(res.body.data.nameIsAuto, false);

    let fresh = await Batch.findById(o2o._id).lean();
    assert.strictEqual(fresh.name, 'Custom Label');
    assert.strictEqual(fresh.nameIsAuto, false);

    // Stored name no longer follows the student...
    await User.updateOne({ _id: student._id }, { $set: { name: 'Ali Updated' } });
    fresh = await Batch.findById(o2o._id).lean();
    assert.strictEqual(fresh.name, 'Custom Label');

    // ...but the listing label stays live.
    const studentToken = await createSessionToken(student);
    const listRes = await request(app).get('/api/classes').set('Cookie', `token=${studentToken}`);
    const item = listRes.body.data.find((entry) => String(entry._id) === String(o2o._id));
    assert.strictEqual(item.studentName, 'Ali Updated');
  });

  it('7. group batch name is never auto-set or auto-changed', async () => {
    const admin = await createUser(ROLES.ADMIN, 'o2o.admin2@example.com');
    const adminToken = await createSessionToken(admin);
    const teacher = await createUser(ROLES.TEACHER, 'o2o.t7@example.com');
    const student = await createUser(ROLES.STUDENT, 'o2o.s7@example.com', { name: 'Ahmed Raza' });
    const level = await createLevel();
    const group = await createBatch({ teacher, students: [student], name: 'Group A', classMode: 'group', level });

    let fresh = await Batch.findById(group._id).lean();
    assert.strictEqual(fresh.name, 'Group A');
    assert.strictEqual(fresh.nameIsAuto, false);

    await User.updateOne({ _id: student._id }, { $set: { name: 'Ali Updated' } });
    fresh = await Batch.findById(group._id).lean();
    assert.strictEqual(fresh.name, 'Group A', 'group name must not follow the student');

    // Admin rename works on groups too and keeps nameIsAuto false.
    const res = await request(app)
      .patch(`/api/admin/batches/${group._id}/name`)
      .set('Cookie', `token=${adminToken}`)
      .send({ name: 'Group Renamed' });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.name, 'Group Renamed');
    assert.strictEqual(res.body.data.nameIsAuto, false);
  });
});

describe('O2O-1 – public endpoint PII mask', () => {
  it('9. public batches show "1-to-1" instead of an auto student name', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'o2o.pub@example.com');
    const student = await createUser(ROLES.STUDENT, 'o2o.pubstudent@example.com', { name: 'Ahmed Raza' });
    const level = await createLevel();

    const o2o = await createBatch({
      teacher,
      students: [student],
      name: 'Ahmed Raza',
      nameIsAuto: true,
      classMode: 'one_to_one',
      level
    });
    const group = await createBatch({ teacher, students: [], name: 'Group A', classMode: 'group', level });

    const res = await request(app).get(`/api/public/batches?levelId=${level.number}`);
    assert.strictEqual(res.status, 200);

    const autoItem = res.body.data.find((item) => String(item.id) === String(o2o._id));
    const groupItem = res.body.data.find((item) => String(item.id) === String(group._id));
    assert.strictEqual(autoItem.name, '1-to-1');
    assert.strictEqual(groupItem.name, 'Group A');
    assert.ok(!JSON.stringify(res.body).includes('Ahmed Raza'), 'student name must not be public');
  });
});
