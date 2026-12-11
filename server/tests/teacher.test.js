// teacher.test.js – Salary and Assignment endpoint tests for a logged‑in teacher
// Uses the real Express app (app.js) via SuperTest.
// Mirrors the pattern from auth.test.js (in‑memory MongoDB, OTP login).

const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

// Set test environment variables (same as auth.test.js)
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_super_secure_32_characters_minimum';
process.env.TOTP_ENC_KEY = Buffer.from('0123456789abcdef0123456789abcdef').toString('base64');
process.env.OTP_SECRET = Buffer.from('0123456789abcdef0123456789abcdef').toString('base64');
process.env.OTP_TTL_MINUTES = '10';
process.env.OTP_MAX_ATTEMPTS = '5';
process.env.OTP_RESEND_COOLDOWN_SECONDS = '2'; // fast for tests
process.env.CLIENT_ORIGIN = 'http://localhost:5173';

const app = require('../app');
const { User, Otp, Level, Batch, Assignment, Notification, Attendance, Recording } = require('../models');
const otpService = require('../services/otpService');
const { ROLES, ACCOUNT_STATUS, OTP_PURPOSES } = require('../config/constants');

let mongoServer;
let levelCounter = 0;

before(async () => {
  mongoServer = await MongoMemoryServer.create({
    instance: { launchTimeout: 60000 },
  });
  const uri = mongoServer.getUri();
  process.env.MONGODB_URI = uri;
  await mongoose.connect(uri);
  await Promise.all([Level.init(), Batch.init(), Assignment.init(), Notification.init(), Attendance.init()]);
});

after(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

beforeEach(async () => {
  levelCounter = 0;
  await Promise.all([
    Attendance.deleteMany({}),
    Recording.deleteMany({}),
    Batch.deleteMany({}),
    Level.deleteMany({}),
    Assignment.deleteMany({}),
    Notification.deleteMany({}),
    User.deleteMany({}),
    Otp.deleteMany({})
  ]);
});

async function createUserAndLogin(role, email, extra = {}) {
  const user = await User.create({
    email,
    role,
    name: `${role} user`,
    gender: 'male',
    accountStatus: ACCOUNT_STATUS.ACTIVE,
    emailVerified: true,
    ...extra
  });
  const { plainCode } = await otpService.requestOtp({
    email: user.email,
    purpose: OTP_PURPOSES.LOGIN,
    ip: '127.0.0.1'
  });
  const loginRes = await request(app)
    .post('/api/auth/login/verify-otp')
    .send({ email: user.email, code: plainCode });
  assert.strictEqual(loginRes.status, 200, 'OTP login should succeed');
  const cookie = loginRes.headers['set-cookie'];
  assert.ok(cookie, 'Login should set a session cookie');
  return { user, cookie };
}

async function createBatch({ teacher, students = [], name = 'Batch X' }) {
  levelCounter += 1;
  const level = await Level.create({
    number: levelCounter,
    category: 'basic',
    fee: 5000,
    title: {
      en: `Level ${levelCounter}`,
      ur: `Level ${levelCounter}`,
      ar: `Level ${levelCounter}`
    }
  });
  return Batch.create({
    name,
    levelId: level._id,
    teacherId: teacher._id,
    students: students.map((student) => student._id),
    schedule: {
      daysOfWeek: [1, 3],
      startTime: '18:00',
      endTime: '19:00',
      timezone: 'Asia/Karachi'
    },
    zoomMeetingId: 'zoom-secret-meeting-id',
    zoomJoinUrl: 'https://zoom.example.test/j/123456'
  });
}

describe('Teacher endpoint tests', () => {
  // 1. Unauthenticated salary request should be 401
  it('1. GET /api/teacher/salary without login returns 401', async () => {
    const res = await request(app).get('/api/teacher/salary');
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.error?.code, 'UNAUTHENTICATED');
  });

  // 2. Login then salary request returns data
  it('2. Teacher login then GET /api/teacher/salary returns 200 with data and meta', async () => {
    const teacher = await User.create({
      email: 'teacher@example.com',
      role: ROLES.TEACHER,
      name: 'Test Teacher',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true,
    });
    const { plainCode } = await otpService.requestOtp({
      email: teacher.email,
      purpose: OTP_PURPOSES.LOGIN,
      ip: '127.0.0.1',
    });
    const loginRes = await request(app)
      .post('/api/auth/login/verify-otp')
      .send({ email: teacher.email, code: plainCode });
    assert.strictEqual(loginRes.status, 200);
    const cookie = loginRes.headers['set-cookie'];
    assert.ok(cookie);
    const salaryRes = await request(app)
      .get('/api/teacher/salary')
      .set('Cookie', cookie);
    assert.strictEqual(salaryRes.status, 200);
    assert.ok(Array.isArray(salaryRes.body.data), 'data should be an array');
    assert.ok(salaryRes.body.meta, 'meta object should be present');
    assert.strictEqual(typeof salaryRes.body.meta.page, 'number');
    assert.strictEqual(typeof salaryRes.body.meta.limit, 'number');
    assert.strictEqual(typeof salaryRes.body.meta.total, 'number');
  });

  // 3. Create an assignment
  it('3. Teacher can create an assignment via POST /api/teacher/assignments and receives 201 with data.id', async () => {
    const teacher = await User.create({
      email: 'teacher2@example.com',
      role: ROLES.TEACHER,
      name: 'Assignment Teacher',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true,
    });
    const { plainCode } = await otpService.requestOtp({
      email: teacher.email,
      purpose: OTP_PURPOSES.LOGIN,
      ip: '127.0.0.1',
    });
    const loginRes = await request(app)
      .post('/api/auth/login/verify-otp')
      .send({ email: teacher.email, code: plainCode });
    const cookie = loginRes.headers['set-cookie'];
    assert.ok(cookie);
    const { Types } = require('mongoose');
    const payload = {
      title: 'Test Assignment',
      details: 'Details of the assignment',
      targetType: 'student',
      targetId: new Types.ObjectId(),
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    };
    const res = await request(app)
      .post('/api/teacher/assignments')
      .set('Cookie', cookie)
      .send(payload);
    assert.strictEqual(res.status, 201);
    assert.ok(res.body.data?.id, 'Response should contain data.id');
  });

  // 4. List assignments and see the created one
  it('4. Teacher can list assignments via GET /api/teacher/assignments and see the created one', async () => {
    const teacher = await User.create({
      email: 'teacher3@example.com',
      role: ROLES.TEACHER,
      name: 'Listing Teacher',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true,
    });
    const { plainCode } = await otpService.requestOtp({
      email: teacher.email,
      purpose: OTP_PURPOSES.LOGIN,
      ip: '127.0.0.1',
    });
    const loginRes = await request(app)
      .post('/api/auth/login/verify-otp')
      .send({ email: teacher.email, code: plainCode });
    const cookie = loginRes.headers['set-cookie'];
    assert.ok(cookie);
    const { Types } = require('mongoose');
    const payload = {
      title: 'Listable Assignment',
      details: 'Details for listing',
      targetType: 'student',
      targetId: new Types.ObjectId(),
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    };
    const createRes = await request(app)
      .post('/api/teacher/assignments')
      .set('Cookie', cookie)
      .send(payload);
    assert.strictEqual(createRes.status, 201);
    const createdId = createRes.body.data.id;
    const listRes = await request(app)
      .get('/api/teacher/assignments')
      .set('Cookie', cookie);
    assert.strictEqual(listRes.status, 200);
    const ids = listRes.body.data.map(a => a.id || a._id);
    assert.ok(ids.includes(createdId), 'Created assignment should appear in list');
  });
});

describe('Teacher students & batches list endpoints (C4)', () => {
  it('5. GET /api/teacher/students and /batches without login return 401', async () => {
    const studentsRes = await request(app).get('/api/teacher/students');
    assert.strictEqual(studentsRes.status, 401);
    assert.strictEqual(studentsRes.body.error?.code, 'UNAUTHENTICATED');

    const batchesRes = await request(app).get('/api/teacher/batches');
    assert.strictEqual(batchesRes.status, 401);
  });

  it('6. Student role cannot access teacher list endpoints (403)', async () => {
    const { cookie } = await createUserAndLogin(ROLES.STUDENT, 'role.student@example.com');

    const studentsRes = await request(app)
      .get('/api/teacher/students')
      .set('Cookie', cookie);
    assert.strictEqual(studentsRes.status, 403);

    const batchesRes = await request(app)
      .get('/api/teacher/batches')
      .set('Cookie', cookie);
    assert.strictEqual(batchesRes.status, 403);
  });

  it('7. Students list is scoped to own batches and search matches name/email only there', async () => {
    const { user: teacherA, cookie: cookieA } = await createUserAndLogin(
      ROLES.TEACHER,
      'scope.teacher.a@example.com'
    );
    const { user: teacherB } = await createUserAndLogin(
      ROLES.TEACHER,
      'scope.teacher.b@example.com'
    );
    const { user: studentA1 } = await createUserAndLogin(ROLES.STUDENT, 'ali.own@example.com', {
      name: 'Ali Own',
      phone: '+920000000001'
    });
    const { user: studentA2 } = await createUserAndLogin(ROLES.STUDENT, 'sara.own@example.com', {
      name: 'Sara Own'
    });
    const { user: studentB1 } = await createUserAndLogin(ROLES.STUDENT, 'other.batch@example.com', {
      name: 'Other Batch'
    });

    await createBatch({ teacher: teacherA, students: [studentA1, studentA2], name: 'Alpha Batch' });
    await createBatch({ teacher: teacherB, students: [studentB1], name: 'Gamma Batch' });

    const res = await request(app).get('/api/teacher/students').set('Cookie', cookieA);
    assert.strictEqual(res.status, 200);
    const ids = res.body.data.map((item) => String(item.id));
    assert.deepStrictEqual(ids.sort(), [String(studentA1._id), String(studentA2._id)].sort());
    assert.ok(!ids.includes(String(studentB1._id)), "Other teacher's student must not appear");
    assert.strictEqual(res.body.meta.total, 2);

    const nameRes = await request(app)
      .get('/api/teacher/students?q=Ali')
      .set('Cookie', cookieA);
    assert.strictEqual(nameRes.status, 200);
    assert.strictEqual(nameRes.body.data.length, 1);
    assert.strictEqual(nameRes.body.data[0].name, 'Ali Own');

    const emailRes = await request(app)
      .get('/api/teacher/students?q=ali.own%40example.com')
      .set('Cookie', cookieA);
    assert.strictEqual(emailRes.status, 200);
    assert.strictEqual(emailRes.body.data.length, 1);
    assert.strictEqual(String(emailRes.body.data[0].id), String(studentA1._id));

    const otherEmailRes = await request(app)
      .get('/api/teacher/students?q=other.batch%40example.com')
      .set('Cookie', cookieA);
    assert.strictEqual(otherEmailRes.status, 200);
    assert.strictEqual(otherEmailRes.body.data.length, 0);

    const text = JSON.stringify(emailRes.body);
    assert.ok(!text.includes('ali.own@example.com'), 'Email must not be returned');
    assert.ok(!text.includes('+920000000001'), 'Phone must not be returned');
  });

  it('8. Students list supports pagination and rejects invalid limit', async () => {
    const { user: teacher, cookie } = await createUserAndLogin(
      ROLES.TEACHER,
      'pagination.teacher@example.com'
    );
    const students = [];
    for (let index = 1; index <= 3; index += 1) {
      const { user } = await createUserAndLogin(ROLES.STUDENT, `pager${index}@example.com`, {
        name: `Pager ${index}`
      });
      students.push(user);
    }
    await createBatch({ teacher, students, name: 'Paged Batch' });

    const firstPage = await request(app)
      .get('/api/teacher/students?page=1&limit=2')
      .set('Cookie', cookie);
    assert.strictEqual(firstPage.status, 200);
    assert.strictEqual(firstPage.body.data.length, 2);
    assert.strictEqual(firstPage.body.meta.total, 3);
    assert.strictEqual(firstPage.body.meta.totalPages, 2);

    const secondPage = await request(app)
      .get('/api/teacher/students?page=2&limit=2')
      .set('Cookie', cookie);
    assert.strictEqual(secondPage.status, 200);
    assert.strictEqual(secondPage.body.data.length, 1);

    const invalidLimit = await request(app)
      .get('/api/teacher/students?limit=500')
      .set('Cookie', cookie);
    assert.strictEqual(invalidLimit.status, 400);
    assert.strictEqual(invalidLimit.body.error?.code, 'VALIDATION');
  });

  it('9. Batches list returns only own batches with studentCount and search', async () => {
    const { user: teacherA, cookie: cookieA } = await createUserAndLogin(
      ROLES.TEACHER,
      'batches.teacher.a@example.com'
    );
    const { user: teacherB } = await createUserAndLogin(
      ROLES.TEACHER,
      'batches.teacher.b@example.com'
    );
    const { user: studentA } = await createUserAndLogin(
      ROLES.STUDENT,
      'batches.student.a@example.com'
    );

    await createBatch({ teacher: teacherA, students: [studentA], name: 'Alpha Batch' });
    await createBatch({ teacher: teacherA, students: [], name: 'Beta Batch' });
    await createBatch({ teacher: teacherB, students: [], name: 'Gamma Batch' });

    const res = await request(app).get('/api/teacher/batches').set('Cookie', cookieA);
    assert.strictEqual(res.status, 200);
    const names = res.body.data.map((batch) => batch.name).sort();
    assert.deepStrictEqual(names, ['Alpha Batch', 'Beta Batch']);

    const alpha = res.body.data.find((batch) => batch.name === 'Alpha Batch');
    assert.strictEqual(alpha.studentCount, 1);
    assert.ok(alpha.levelName, 'levelName should be present');
    assert.ok(alpha.id, 'batch id should be present');
    assert.ok(alpha.schedule, 'schedule should be present');

    const text = JSON.stringify(res.body);
    assert.ok(!text.includes('zoom-secret-meeting-id'), 'zoomMeetingId must never be returned');
    assert.ok(!text.includes('zoom.example.test'), 'zoomJoinUrl must never be returned');

    const search = await request(app)
      .get('/api/teacher/batches?q=Alpha')
      .set('Cookie', cookieA);
    assert.strictEqual(search.status, 200);
    assert.strictEqual(search.body.data.length, 1);
    assert.strictEqual(search.body.data[0].name, 'Alpha Batch');
  });
});

describe('Assignment review notification (N2)', () => {
  it('Teacher review creates an assignment notification for the student', async () => {
    const { user: teacher, cookie } = await createUserAndLogin(
      ROLES.TEACHER,
      'review.teacher@example.com'
    );
    const student = await User.create({
      email: 'review.student@example.com',
      role: ROLES.STUDENT,
      name: 'Review Student',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const assignment = await Assignment.create({
      teacherId: teacher._id,
      title: 'Review Test Assignment',
      details: 'Details',
      targetType: 'student',
      targetId: student._id,
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      submissions: [
        {
          studentId: student._id,
          text: 'My answer',
          status: 'submitted'
        }
      ]
    });

    const res = await request(app)
      .patch(`/api/teacher/assignments/${assignment._id}/submissions/${student._id}`)
      .set('Cookie', cookie)
      .send({ decision: 'Approved', feedback: 'Good work' });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.status, 'approved');

    const notifications = await Notification.find({ userId: student._id, type: 'assignment' });
    assert.ok(notifications.length >= 1, 'A notification should be created for the student');
    const notification = notifications[0];
    assert.strictEqual(notification.title, 'Assignment review');
    assert.ok(notification.message.includes('Review Test Assignment'));
    assert.ok(notification.message.includes('Approved'));
    assert.ok(notification.message.includes('Good work'));
    assert.strictEqual(notification.link, '/student/assignments');
  });
});

describe('Teacher attendance endpoints (A1)', () => {
  it('10. Roster returns own batch students only (id+name) and 403 for other teacher', async () => {
    const { user: teacherA, cookie: cookieA } = await createUserAndLogin(
      ROLES.TEACHER,
      'roster.teacher.a@example.com'
    );
    const { cookie: cookieB } = await createUserAndLogin(ROLES.TEACHER, 'roster.teacher.b@example.com');
    const { user: student } = await createUserAndLogin(ROLES.STUDENT, 'roster.student@example.com', {
      name: 'Roster Student',
      phone: '+920000000099'
    });

    const batch = await createBatch({ teacher: teacherA, students: [student], name: 'Roster Batch' });

    const rosterRes = await request(app)
      .get(`/api/teacher/batches/${batch._id}/roster`)
      .set('Cookie', cookieA);
    assert.strictEqual(rosterRes.status, 200);
    assert.strictEqual(rosterRes.body.data.length, 1);
    assert.deepStrictEqual(Object.keys(rosterRes.body.data[0]).sort(), ['id', 'name']);
    assert.strictEqual(rosterRes.body.data[0].name, 'Roster Student');

    const text = JSON.stringify(rosterRes.body);
    assert.ok(!text.includes('roster.student@example.com'), 'Email must not be returned');
    assert.ok(!text.includes('+920000000099'), 'Phone must not be returned');

    const otherRes = await request(app)
      .get(`/api/teacher/batches/${batch._id}/roster`)
      .set('Cookie', cookieB);
    assert.strictEqual(otherRes.status, 403);
    assert.strictEqual(otherRes.body.error.code, 'FORBIDDEN');

    const missingRes = await request(app)
      .get('/api/teacher/batches/507f1f77bcf86cd799439011/roster')
      .set('Cookie', cookieA);
    assert.strictEqual(missingRes.status, 404);
    assert.strictEqual(missingRes.body.error.code, 'NOT_FOUND');
  });

  it('11. Attendance sheet filters by date and defaults missing records to absent', async () => {
    const { user: teacher, cookie } = await createUserAndLogin(
      ROLES.TEACHER,
      'sheet.teacher@example.com'
    );
    const { user: student } = await createUserAndLogin(ROLES.STUDENT, 'sheet.student@example.com', {
      name: 'Sheet Student'
    });
    const batch = await createBatch({ teacher, students: [student], name: 'Sheet Batch' });

    const presentDate = '2026-11-20';
    await Attendance.create({
      batchId: batch._id,
      userId: student._id,
      date: new Date(`${presentDate}T00:00:00.000Z`),
      status: 'present'
    });

    const presentRes = await request(app)
      .get(`/api/teacher/batches/${batch._id}/attendance?date=${presentDate}`)
      .set('Cookie', cookie);
    assert.strictEqual(presentRes.status, 200);
    assert.strictEqual(presentRes.body.data.length, 1);
    assert.strictEqual(presentRes.body.data[0].status, 'present');

    const absentRes = await request(app)
      .get(`/api/teacher/batches/${batch._id}/attendance?date=2026-11-21`)
      .set('Cookie', cookie);
    assert.strictEqual(absentRes.status, 200);
    assert.strictEqual(absentRes.body.data[0].status, 'absent');
  });

  it('12. PUT attendance upserts by batch/student/date without duplicates', async () => {
    const { user: teacher, cookie } = await createUserAndLogin(
      ROLES.TEACHER,
      'upsert.teacher@example.com'
    );
    const { user: student } = await createUserAndLogin(ROLES.STUDENT, 'upsert.student@example.com', {
      name: 'Upsert Student'
    });
    const batch = await createBatch({ teacher, students: [student], name: 'Upsert Batch' });
    const date = '2026-11-20';

    const first = await request(app)
      .put(`/api/teacher/batches/${batch._id}/attendance`)
      .set('Cookie', cookie)
      .send({ date, records: [{ studentId: student._id, status: 'present' }] });
    assert.strictEqual(first.status, 200);
    assert.strictEqual(first.body.data.saved, 1);

    const second = await request(app)
      .put(`/api/teacher/batches/${batch._id}/attendance`)
      .set('Cookie', cookie)
      .send({ date, records: [{ studentId: student._id, status: 'absent' }] });
    assert.strictEqual(second.status, 200);
    assert.strictEqual(second.body.data.saved, 1);

    const count = await Attendance.countDocuments({
      batchId: batch._id,
      userId: student._id,
      date: new Date(`${date}T00:00:00.000Z`)
    });
    assert.strictEqual(count, 1);

    const sheet = await request(app)
      .get(`/api/teacher/batches/${batch._id}/attendance?date=${date}`)
      .set('Cookie', cookie);
    assert.strictEqual(sheet.body.data[0].status, 'absent');
  });

  it('13. PUT attendance rejects a student outside the batch', async () => {
    const { user: teacher, cookie } = await createUserAndLogin(
      ROLES.TEACHER,
      'outside.teacher@example.com'
    );
    const { user: student } = await createUserAndLogin(ROLES.STUDENT, 'inside.student@example.com', {
      name: 'Inside Student'
    });
    const outsider = await User.create({
      email: 'outside.student@example.com',
      role: ROLES.STUDENT,
      name: 'Outside Student',
      gender: 'female',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const batch = await createBatch({ teacher, students: [student], name: 'Outside Batch' });

    const res = await request(app)
      .put(`/api/teacher/batches/${batch._id}/attendance`)
      .set('Cookie', cookie)
      .send({ date: '2026-11-20', records: [{ studentId: outsider._id, status: 'present' }] });

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.code, 'VALIDATION');
  });
});

describe('Teacher my-leave and my-attendance (T-ATT2)', () => {
  it('teacher creates my-leave 201 and duplicate returns 409', async () => {
    const { cookie } = await createUserAndLogin(ROLES.TEACHER, 'myleave.teacher@example.com');

    const first = await request(app)
      .post('/api/teacher/my-leave')
      .set('Cookie', cookie)
      .send({ date: '2026-11-20', reason: 'Medical' });
    assert.strictEqual(first.status, 201);
    assert.strictEqual(first.body.data.leaveStatus, 'pending');
    assert.strictEqual(first.body.data.status, 'leave');

    const duplicate = await request(app)
      .post('/api/teacher/my-leave')
      .set('Cookie', cookie)
      .send({ date: '2026-11-20', reason: 'Again' });
    assert.strictEqual(duplicate.status, 409);
    assert.strictEqual(duplicate.body.error.code, 'CONFLICT');
  });

  it('teacher my-attendance returns only own totals and history', async () => {
    const { user: teacher, cookie } = await createUserAndLogin(ROLES.TEACHER, 'myatt.teacher@example.com');

    await Attendance.create({
      userId: teacher._id,
      batchId: null,
      date: new Date('2026-11-20T00:00:00.000Z'),
      status: 'present'
    });
    await Attendance.create({
      userId: teacher._id,
      batchId: null,
      date: new Date('2026-11-21T00:00:00.000Z'),
      status: 'leave',
      leaveStatus: 'pending'
    });

    const otherTeacher = await User.create({
      email: 'other.teacher@example.com',
      role: ROLES.TEACHER,
      name: 'Other Teacher',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    await Attendance.create({
      userId: otherTeacher._id,
      batchId: null,
      date: new Date('2026-11-20T00:00:00.000Z'),
      status: 'absent'
    });

    const res = await request(app)
      .get('/api/teacher/my-attendance')
      .set('Cookie', cookie);

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.totals.present, 1);
    assert.strictEqual(res.body.data.totals.leave, 1);
    assert.strictEqual(res.body.data.totals.absent, 0);
    assert.strictEqual(res.body.data.history.length, 2);
    assert.ok(!JSON.stringify(res.body).includes(otherTeacher._id.toString()));
  });

  it('student gets 403 on teacher my-leave', async () => {
    const { cookie } = await createUserAndLogin(ROLES.STUDENT, 'student.forbidden@example.com');
    const res = await request(app)
      .post('/api/teacher/my-leave')
      .set('Cookie', cookie)
      .send({ date: '2026-11-20', reason: 'Medical' });
    assert.strictEqual(res.status, 403);
  });
});

describe('Teacher recordings list (LEC5)', () => {
  it('teacher sees own batch recordings and not others', async () => {
    const { user: teacherA, cookie: cookieA } = await createUserAndLogin(ROLES.TEACHER, 'lec5.teacher.a@example.com');
    const { user: teacherB } = await createUserAndLogin(ROLES.TEACHER, 'lec5.teacher.b@example.com');

    const batchA = await createBatch({ teacher: teacherA, name: 'Lec5 Batch A' });
    const batchB = await createBatch({ teacher: teacherB, name: 'Lec5 Batch B' });

    await Recording.create({
      batchId: batchA._id,
      title: 'Teacher A Recording',
      classDate: new Date(),
      driveFileId: 'drive-teacher-a',
      isVisible: true,
      status: 'ready'
    });
    await Recording.create({
      batchId: batchB._id,
      title: 'Teacher B Recording',
      classDate: new Date(),
      driveFileId: 'drive-teacher-b',
      isVisible: true,
      status: 'ready'
    });

    const res = await request(app)
      .get('/api/teacher/recordings')
      .set('Cookie', cookieA);

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.length, 1);
    assert.strictEqual(res.body.data[0].title, 'Teacher A Recording');
    assert.ok(!JSON.stringify(res.body).includes('drive-teacher-a'));
  });

  it('student gets 403 on teacher recordings', async () => {
    const { cookie } = await createUserAndLogin(ROLES.STUDENT, 'lec5.student@example.com');
    const res = await request(app)
      .get('/api/teacher/recordings')
      .set('Cookie', cookie);
    assert.strictEqual(res.status, 403);
  });
});
