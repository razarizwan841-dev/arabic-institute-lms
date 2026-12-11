// schedule.test.js – SCH2 (Class Schedule) acceptance tests
// Admin batch schedule update + cancelledDates/substitutions writes + nextClass cancelled-date skip.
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

async function createUser(role, email) {
  return User.create({
    email,
    role,
    name: `${role} user`,
    gender: 'male',
    accountStatus: ACCOUNT_STATUS.ACTIVE,
    emailVerified: true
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

async function createBatch({ teacher, students = [], name = 'Schedule Batch', classMode = 'group', schedule } = {}) {
  const level = await createLevel();
  return Batch.create({
    name,
    levelId: level._id,
    teacherId: teacher._id,
    students: students.map((student) => student._id),
    classMode,
    schedule: schedule || {
      daysOfWeek: [1, 3],
      startTime: '18:00',
      endTime: '19:00',
      timezone: 'Asia/Karachi'
    }
  });
}

function schedulePatch(overrides = {}) {
  return {
    daysOfWeek: [2, 4, 6],
    startTime: '17:30',
    endTime: '18:45',
    timezone: 'Asia/Karachi',
    ...overrides
  };
}

// UTC "tomorrow" / "day after tomorrow" helpers (cancelled-date + substitution writes store UTC midnight).
function utcDayOffset(offsetDays) {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offsetDays));
}

function dateOnly(date) {
  return date.toISOString().slice(0, 10);
}

// Batch-tz (PKT) date helpers – nextClass is calendar-date based in the batch timezone.
const BATCH_TZ = 'Asia/Karachi';

function tzDateOnly(date, tz = BATCH_TZ) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date(date));
}

function tzDayOffset(offsetDays, tz = BATCH_TZ) {
  return tzDateOnly(new Date(Date.now() + offsetDays * 86400000), tz);
}

describe('SCH2 – Admin batch schedule update', () => {
  it('1. admin PATCH /api/admin/batches/:id/schedule updates schedule + classMode (200 + DB)', async () => {
    const admin = await createUser(ROLES.ADMIN, 'sch.admin@example.com');
    const adminToken = await createSessionToken(admin);
    const teacher = await createUser(ROLES.TEACHER, 'sch.teacher@example.com');
    const batch = await createBatch({ teacher });

    const res = await request(app)
      .patch(`/api/admin/batches/${batch._id}/schedule`)
      .set('Cookie', `token=${adminToken}`)
      .send(schedulePatch({ classMode: 'one_to_one' }));

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body.data.schedule.daysOfWeek, [2, 4, 6]);
    assert.strictEqual(res.body.data.schedule.startTime, '17:30');
    assert.strictEqual(res.body.data.schedule.endTime, '18:45');
    assert.strictEqual(res.body.data.schedule.timezone, 'Asia/Karachi');
    assert.strictEqual(res.body.data.classMode, 'one_to_one');

    const fresh = await Batch.findById(batch._id).lean();
    assert.deepStrictEqual(fresh.schedule.daysOfWeek, [2, 4, 6]);
    assert.strictEqual(fresh.schedule.startTime, '17:30');
    assert.strictEqual(fresh.schedule.endTime, '18:45');
    assert.strictEqual(fresh.classMode, 'one_to_one');
  });

  it('2. invalid daysOfWeek (7) -> 400 VALIDATION', async () => {
    const admin = await createUser(ROLES.ADMIN, 'sch.admin@example.com');
    const adminToken = await createSessionToken(admin);
    const teacher = await createUser(ROLES.TEACHER, 'sch.teacher@example.com');
    const batch = await createBatch({ teacher });

    const res = await request(app)
      .patch(`/api/admin/batches/${batch._id}/schedule`)
      .set('Cookie', `token=${adminToken}`)
      .send(schedulePatch({ daysOfWeek: [7] }));

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION');
    assert.ok(res.body.error.details.some((d) => d.field.startsWith('daysOfWeek')));
  });

  it('3. invalid startTime (25:00) -> 400 VALIDATION', async () => {
    const admin = await createUser(ROLES.ADMIN, 'sch.admin@example.com');
    const adminToken = await createSessionToken(admin);
    const teacher = await createUser(ROLES.TEACHER, 'sch.teacher@example.com');
    const batch = await createBatch({ teacher });

    const res = await request(app)
      .patch(`/api/admin/batches/${batch._id}/schedule`)
      .set('Cookie', `token=${adminToken}`)
      .send(schedulePatch({ startTime: '25:00' }));

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION');
    assert.ok(res.body.error.details.some((d) => d.field === 'startTime'));
  });

  it('4. endTime <= startTime -> 400 VALIDATION', async () => {
    const admin = await createUser(ROLES.ADMIN, 'sch.admin@example.com');
    const adminToken = await createSessionToken(admin);
    const teacher = await createUser(ROLES.TEACHER, 'sch.teacher@example.com');
    const batch = await createBatch({ teacher });

    const res = await request(app)
      .patch(`/api/admin/batches/${batch._id}/schedule`)
      .set('Cookie', `token=${adminToken}`)
      .send(schedulePatch({ startTime: '19:00', endTime: '18:00' }));

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION');
    assert.ok(res.body.error.details.some((d) => d.field === 'endTime'));
  });

  it('5. unknown batch -> 404 NOT_FOUND', async () => {
    const admin = await createUser(ROLES.ADMIN, 'sch.admin@example.com');
    const adminToken = await createSessionToken(admin);

    const res = await request(app)
      .patch(`/api/admin/batches/${new mongoose.Types.ObjectId()}/schedule`)
      .set('Cookie', `token=${adminToken}`)
      .send(schedulePatch());

    assert.strictEqual(res.status, 404);
    assert.strictEqual(res.body.error.code, 'NOT_FOUND');
  });

  it('6. student GET /api/classes returns the same schedule', async () => {
    const admin = await createUser(ROLES.ADMIN, 'sch.admin@example.com');
    const adminToken = await createSessionToken(admin);
    const teacher = await createUser(ROLES.TEACHER, 'sch.teacher@example.com');
    const student = await createUser(ROLES.STUDENT, 'sch.student@example.com');
    const batch = await createBatch({ teacher, students: [student] });

    const patchRes = await request(app)
      .patch(`/api/admin/batches/${batch._id}/schedule`)
      .set('Cookie', `token=${adminToken}`)
      .send(schedulePatch());
    assert.strictEqual(patchRes.status, 200);

    const studentToken = await createSessionToken(student);
    const res = await request(app)
      .get('/api/classes')
      .set('Cookie', `token=${studentToken}`);

    assert.strictEqual(res.status, 200);
    const mine = res.body.data.find((item) => String(item._id) === String(batch._id));
    assert.ok(mine, 'student should see own batch');
    assert.deepStrictEqual(mine.schedule.daysOfWeek, [2, 4, 6]);
    assert.strictEqual(mine.schedule.startTime, '17:30');
    assert.strictEqual(mine.schedule.endTime, '18:45');
    assert.strictEqual(mine.schedule.timezone, 'Asia/Karachi');
  });

  it('7. teacher GET /api/teacher/batches returns same schedule + classMode', async () => {
    const admin = await createUser(ROLES.ADMIN, 'sch.admin@example.com');
    const adminToken = await createSessionToken(admin);
    const teacher = await createUser(ROLES.TEACHER, 'sch.teacher@example.com');
    const batch = await createBatch({ teacher });

    const patchRes = await request(app)
      .patch(`/api/admin/batches/${batch._id}/schedule`)
      .set('Cookie', `token=${adminToken}`)
      .send(schedulePatch({ classMode: 'group' }));
    assert.strictEqual(patchRes.status, 200);

    const teacherToken = await createSessionToken(teacher);
    const res = await request(app)
      .get('/api/teacher/batches')
      .set('Cookie', `token=${teacherToken}`);

    assert.strictEqual(res.status, 200);
    const mine = res.body.data.find((item) => String(item.id) === String(batch._id));
    assert.ok(mine, 'teacher should see own batch');
    assert.deepStrictEqual(mine.schedule.daysOfWeek, [2, 4, 6]);
    assert.strictEqual(mine.schedule.startTime, '17:30');
    assert.strictEqual(mine.schedule.endTime, '18:45');
    assert.strictEqual(mine.schedule.timezone, 'Asia/Karachi');
    assert.strictEqual(mine.classMode, 'group');
  });

  it('8. one_to_one vs group classMode difference is visible to student + teacher', async () => {
    const admin = await createUser(ROLES.ADMIN, 'sch.admin@example.com');
    const adminToken = await createSessionToken(admin);
    const teacher = await createUser(ROLES.TEACHER, 'sch.teacher@example.com');
    const studentA = await createUser(ROLES.STUDENT, 'sch.student.a@example.com');
    const studentB = await createUser(ROLES.STUDENT, 'sch.student.b@example.com');
    const oneToOne = await createBatch({ teacher, students: [studentA], name: 'One-to-One', classMode: 'one_to_one' });
    const group = await createBatch({ teacher, students: [studentB], name: 'Group', classMode: 'group' });

    const patchA = await request(app)
      .patch(`/api/admin/batches/${oneToOne._id}/schedule`)
      .set('Cookie', `token=${adminToken}`)
      .send(schedulePatch({ classMode: 'one_to_one' }));
    assert.strictEqual(patchA.status, 200);

    const patchB = await request(app)
      .patch(`/api/admin/batches/${group._id}/schedule`)
      .set('Cookie', `token=${adminToken}`)
      .send(schedulePatch({ classMode: 'group' }));
    assert.strictEqual(patchB.status, 200);

    const studentAToken = await createSessionToken(studentA);
    const studentARes = await request(app).get('/api/classes').set('Cookie', `token=${studentAToken}`);
    assert.strictEqual(studentARes.status, 200);
    assert.strictEqual(studentARes.body.data.length, 1);
    assert.strictEqual(studentARes.body.data[0].classMode, 'one_to_one');

    const studentBToken = await createSessionToken(studentB);
    const studentBRes = await request(app).get('/api/classes').set('Cookie', `token=${studentBToken}`);
    assert.strictEqual(studentBRes.status, 200);
    assert.strictEqual(studentBRes.body.data.length, 1);
    assert.strictEqual(studentBRes.body.data[0].classMode, 'group');

    const teacherToken = await createSessionToken(teacher);
    const teacherRes = await request(app).get('/api/teacher/batches').set('Cookie', `token=${teacherToken}`);
    assert.strictEqual(teacherRes.status, 200);
    const modes = Object.fromEntries(teacherRes.body.data.map((item) => [item.name, item.classMode]));
    assert.strictEqual(modes['One-to-One'], 'one_to_one');
    assert.strictEqual(modes['Group'], 'group');
  });
});

describe('SCH2 – cancelledDates + substitutions writes', () => {
  it('9. admin POST cancelled-dates adds the date (200 + DB)', async () => {
    const admin = await createUser(ROLES.ADMIN, 'sch.admin@example.com');
    const adminToken = await createSessionToken(admin);
    const teacher = await createUser(ROLES.TEACHER, 'sch.teacher@example.com');
    const batch = await createBatch({ teacher });
    const target = dateOnly(utcDayOffset(1));

    const res = await request(app)
      .post(`/api/admin/batches/${batch._id}/cancelled-dates`)
      .set('Cookie', `token=${adminToken}`)
      .send({ date: target });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.added, true);
    assert.strictEqual(res.body.data.cancelledDates.length, 1);
    assert.strictEqual(res.body.data.cancelledDates[0].slice(0, 10), target);

    const fresh = await Batch.findById(batch._id).lean();
    assert.strictEqual(fresh.cancelledDates.length, 1);
    assert.strictEqual(dateOnly(fresh.cancelledDates[0]), target);
  });

  it('10. duplicate cancelled date is ignored (no second entry)', async () => {
    const admin = await createUser(ROLES.ADMIN, 'sch.admin@example.com');
    const adminToken = await createSessionToken(admin);
    const teacher = await createUser(ROLES.TEACHER, 'sch.teacher@example.com');
    const batch = await createBatch({ teacher });
    const target = dateOnly(utcDayOffset(2));

    const first = await request(app)
      .post(`/api/admin/batches/${batch._id}/cancelled-dates`)
      .set('Cookie', `token=${adminToken}`)
      .send({ date: target });
    assert.strictEqual(first.status, 200);
    assert.strictEqual(first.body.data.added, true);

    const second = await request(app)
      .post(`/api/admin/batches/${batch._id}/cancelled-dates`)
      .set('Cookie', `token=${adminToken}`)
      .send({ date: target });
    assert.strictEqual(second.status, 200);
    assert.strictEqual(second.body.data.added, false);

    const fresh = await Batch.findById(batch._id).lean();
    assert.strictEqual(fresh.cancelledDates.length, 1);
  });

  it('11. invalid date format -> 400 VALIDATION (cancelled-dates + substitutions)', async () => {
    const admin = await createUser(ROLES.ADMIN, 'sch.admin@example.com');
    const adminToken = await createSessionToken(admin);
    const teacher = await createUser(ROLES.TEACHER, 'sch.teacher@example.com');
    const batch = await createBatch({ teacher });

    const badDate = await request(app)
      .post(`/api/admin/batches/${batch._id}/cancelled-dates`)
      .set('Cookie', `token=${adminToken}`)
      .send({ date: '25-12-2026' });
    assert.strictEqual(badDate.status, 400);
    assert.strictEqual(badDate.body.error.code, 'VALIDATION');

    const badSub = await request(app)
      .post(`/api/admin/batches/${batch._id}/substitutions`)
      .set('Cookie', `token=${adminToken}`)
      .send({ date: '2026-13-45', substituteTeacherId: String(teacher._id) });
    assert.strictEqual(badSub.status, 400);
    assert.strictEqual(badSub.body.error.code, 'VALIDATION');

    const badId = await request(app)
      .post(`/api/admin/batches/${batch._id}/substitutions`)
      .set('Cookie', `token=${adminToken}`)
      .send({ date: dateOnly(utcDayOffset(1)), substituteTeacherId: 'not-an-id' });
    assert.strictEqual(badId.status, 400);
    assert.strictEqual(badId.body.error.code, 'VALIDATION');
  });

  it('12. admin POST substitutions assigns substitute teacher (200 + DB)', async () => {
    const admin = await createUser(ROLES.ADMIN, 'sch.admin@example.com');
    const adminToken = await createSessionToken(admin);
    const teacher = await createUser(ROLES.TEACHER, 'sch.teacher@example.com');
    const substitute = await createUser(ROLES.TEACHER, 'sch.substitute@example.com');
    const batch = await createBatch({ teacher });
    const target = dateOnly(utcDayOffset(1));

    const res = await request(app)
      .post(`/api/admin/batches/${batch._id}/substitutions`)
      .set('Cookie', `token=${adminToken}`)
      .send({ date: target, substituteTeacherId: String(substitute._id) });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.added, true);
    assert.strictEqual(res.body.data.substitutions.length, 1);
    assert.strictEqual(res.body.data.substitutions[0].substituteTeacherId, String(substitute._id));
    assert.strictEqual(res.body.data.substitutions[0].date.slice(0, 10), target);

    const fresh = await Batch.findById(batch._id).lean();
    assert.strictEqual(fresh.substitutions.length, 1);
    assert.strictEqual(String(fresh.substitutions[0].substituteTeacherId), String(substitute._id));
    assert.strictEqual(dateOnly(fresh.substitutions[0].date), target);
  });

  it('13. substitution for non-teacher user -> 400 VALIDATION', async () => {
    const admin = await createUser(ROLES.ADMIN, 'sch.admin@example.com');
    const adminToken = await createSessionToken(admin);
    const teacher = await createUser(ROLES.TEACHER, 'sch.teacher@example.com');
    const student = await createUser(ROLES.STUDENT, 'sch.student@example.com');
    const batch = await createBatch({ teacher });

    const res = await request(app)
      .post(`/api/admin/batches/${batch._id}/substitutions`)
      .set('Cookie', `token=${adminToken}`)
      .send({ date: dateOnly(utcDayOffset(1)), substituteTeacherId: String(student._id) });

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION');

    const fresh = await Batch.findById(batch._id).lean();
    assert.strictEqual(fresh.substitutions.length, 0);
  });

  it('14. unknown batch -> 404, unknown teacher -> 404', async () => {
    const admin = await createUser(ROLES.ADMIN, 'sch.admin@example.com');
    const adminToken = await createSessionToken(admin);
    const teacher = await createUser(ROLES.TEACHER, 'sch.teacher@example.com');
    const batch = await createBatch({ teacher });

    const noBatch = await request(app)
      .post(`/api/admin/batches/${new mongoose.Types.ObjectId()}/substitutions`)
      .set('Cookie', `token=${adminToken}`)
      .send({ date: dateOnly(utcDayOffset(1)), substituteTeacherId: String(teacher._id) });
    assert.strictEqual(noBatch.status, 404);
    assert.strictEqual(noBatch.body.error.code, 'NOT_FOUND');

    const noTeacher = await request(app)
      .post(`/api/admin/batches/${batch._id}/substitutions`)
      .set('Cookie', `token=${adminToken}`)
      .send({ date: dateOnly(utcDayOffset(1)), substituteTeacherId: String(new mongoose.Types.ObjectId()) });
    assert.strictEqual(noTeacher.status, 404);
    assert.strictEqual(noTeacher.body.error.code, 'NOT_FOUND');
  });
});

describe('SCH2 – nextClass cancelled-date skip + auth guards', () => {
  it('15. student nextClass skips a cancelled date and shows the next occurrence', async () => {
    const student = await createUser(ROLES.STUDENT, 'sch.student@example.com');
    const teacher = await createUser(ROLES.TEACHER, 'sch.teacher@example.com');
    const admin = await createUser(ROLES.ADMIN, 'sch.admin@example.com');
    const adminToken = await createSessionToken(admin);

    // Daily class (every day, 00:00-23:59 Asia/Karachi) so the next occurrence is always "tomorrow".
    const batch = await createBatch({
      teacher,
      students: [student],
      schedule: { daysOfWeek: [0, 1, 2, 3, 4, 5, 6], startTime: '00:00', endTime: '23:59', timezone: 'Asia/Karachi' }
    });

    const studentToken = await createSessionToken(student);
    const before = await request(app).get('/api/student/dashboard').set('Cookie', `token=${studentToken}`);
    assert.strictEqual(before.status, 200);
    assert.ok(before.body.data.nextClass, 'nextClass should exist before cancellation');
    const tomorrow = tzDayOffset(1);
    const dayAfter = tzDayOffset(2);
    assert.strictEqual(tzDateOnly(before.body.data.nextClass.date), tomorrow);

    const cancel = await request(app)
      .post(`/api/admin/batches/${batch._id}/cancelled-dates`)
      .set('Cookie', `token=${adminToken}`)
      .send({ date: tomorrow });
    assert.strictEqual(cancel.status, 200);

    const after = await request(app).get('/api/student/dashboard').set('Cookie', `token=${studentToken}`);
    assert.strictEqual(after.status, 200);
    const next = after.body.data.nextClass;
    assert.ok(next, 'nextClass should still exist after cancelling one date');
    const nextDay = tzDateOnly(next.date);
    assert.notStrictEqual(nextDay, tomorrow, 'cancelled date must not be shown');
    assert.strictEqual(nextDay, dayAfter, 'next occurrence should be the day after tomorrow');
    assert.strictEqual(String(next.batchId), String(batch._id));
  });

  it('16. student PATCH /api/admin/batches/:id/schedule -> 403', async () => {
    const student = await createUser(ROLES.STUDENT, 'sch.student@example.com');
    const studentToken = await createSessionToken(student);
    const teacher = await createUser(ROLES.TEACHER, 'sch.teacher@example.com');
    const batch = await createBatch({ teacher });

    const res = await request(app)
      .patch(`/api/admin/batches/${batch._id}/schedule`)
      .set('Cookie', `token=${studentToken}`)
      .send(schedulePatch());

    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.error.code, 'FORBIDDEN');

    const fresh = await Batch.findById(batch._id).lean();
    assert.strictEqual(fresh.schedule.startTime, '18:00', 'schedule must be unchanged');
  });

  it('17. unauthenticated PATCH -> 401', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'sch.teacher@example.com');
    const batch = await createBatch({ teacher });

    const res = await request(app)
      .patch(`/api/admin/batches/${batch._id}/schedule`)
      .send(schedulePatch());

    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.error.code, 'UNAUTHENTICATED');
  });
});

// OVL-S1 – student overlap warnings on schedule save (warnings only, never block).
describe('OVL-S1 – student overlap warnings on schedule save', () => {
  async function setupDoubleBooked() {
    const admin = await createUser(ROLES.ADMIN, 'ovl.admin@example.com');
    const adminToken = await createSessionToken(admin);
    const teacher = await createUser(ROLES.TEACHER, 'ovl.teacher@example.com');
    const s1 = await createUser(ROLES.STUDENT, 'ovl.s1@example.com');
    const s2 = await createUser(ROLES.STUDENT, 'ovl.s2@example.com');
    const existing = await createBatch({ teacher, students: [s1], name: 'OVL Existing' });
    const target = await createBatch({
      teacher,
      students: [s1, s2],
      name: 'OVL Target',
      schedule: { daysOfWeek: [5], startTime: '08:00', endTime: '09:00', timezone: 'Asia/Karachi' }
    });
    return { adminToken, existing, target, s1 };
  }

  it('18. overlapping schedule for a double-booked student -> warnings[0].code STUDENT_OVERLAP (200 + saved)', async () => {
    const { adminToken, existing, target, s1 } = await setupDoubleBooked();

    const res = await request(app)
      .patch(`/api/admin/batches/${target._id}/schedule`)
      .set('Cookie', `token=${adminToken}`)
      .send(
        schedulePatch({
          daysOfWeek: existing.schedule.daysOfWeek,
          startTime: existing.schedule.startTime,
          endTime: existing.schedule.endTime
        })
      );

    assert.strictEqual(res.status, 200, 'warnings must not block the save');
    assert.ok(Array.isArray(res.body.warnings), 'warnings array should be present');
    assert.strictEqual(res.body.warnings[0].code, 'STUDENT_OVERLAP');
    assert.strictEqual(String(res.body.warnings[0].batchId), String(existing._id));
    assert.strictEqual(String(res.body.warnings[0].studentId), String(s1._id));

    const fresh = await Batch.findById(target._id).lean();
    assert.deepStrictEqual(fresh.schedule.daysOfWeek, [1, 3], 'schedule must be saved anyway');
    assert.strictEqual(fresh.schedule.startTime, '18:00');
  });

  it('19. non-overlapping schedule -> warnings stay empty (200 + saved)', async () => {
    const { adminToken, target } = await setupDoubleBooked();

    const res = await request(app)
      .patch(`/api/admin/batches/${target._id}/schedule`)
      .set('Cookie', `token=${adminToken}`)
      .send(schedulePatch({ daysOfWeek: [5], startTime: '08:00', endTime: '09:00' }));

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body.warnings, []);

    const fresh = await Batch.findById(target._id).lean();
    assert.deepStrictEqual(fresh.schedule.daysOfWeek, [5], 'schedule must be saved');
    assert.strictEqual(fresh.schedule.startTime, '08:00');
  });
});
