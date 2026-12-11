// learning.test.js – M4a learning/streaming acceptance tests
// Uses the real Express app (app.js) via SuperTest, in-memory MongoDB and OTP login.
// Google Drive is stubbed through services/driveService.js (no real Drive call).

const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { Readable } = require('node:stream');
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
const { User, Otp, Level, Batch, Recording, Assignment, Book, Progress, Attendance } = require('../models');
const otpService = require('../services/otpService');
const totpService = require('../services/totpService');
const driveService = require('../services/driveService');
const { syncRecordings } = require('../jobs/syncRecordings');
const { ROLES, ACCOUNT_STATUS, OTP_PURPOSES } = require('../config/constants');

const DRIVE_FILE_ID = 'drive-secret-file-id';
const TOTAL_BYTES = 1000;

let mongoServer;
let levelCounter = 0;

before(async () => {
  mongoServer = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  const uri = mongoServer.getUri();
  process.env.MONGODB_URI = uri;
  await mongoose.connect(uri);
  await Promise.all([
    User.init(),
    Level.init(),
    Batch.init(),
    Recording.init(),
    Assignment.init(),
    Book.init(),
    Progress.init(),
    Attendance.init()
  ]);
});

after(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

beforeEach(async () => {
  levelCounter = 0;
  await Promise.all([
    Attendance.deleteMany({}),
    Progress.deleteMany({}),
    Book.deleteMany({}),
    Assignment.deleteMany({}),
    Recording.deleteMany({}),
    Batch.deleteMany({}),
    Level.deleteMany({}),
    User.deleteMany({}),
    Otp.deleteMany({})
  ]);
});

function installDriveStub() {
  const calls = [];
  driveService.setStreamImplementation(async (driveFileId, range) => {
    calls.push({ driveFileId, range });
    const start = range ? range.start : 0;
    const end = range && range.end !== null ? range.end : TOTAL_BYTES - 1;
    return {
      stream: Readable.from(Buffer.alloc(end - start + 1, 7)),
      start,
      end,
      total: TOTAL_BYTES,
      contentType: 'video/mp4'
    };
  });
  return calls;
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

async function createUserAndLogin(role, email, extra = {}) {
  const user = await createUser(role, email, extra);
  const { plainCode } = await otpService.requestOtp({
    email: user.email,
    purpose: OTP_PURPOSES.LOGIN,
    ip: '127.0.0.1'
  });
  const res = await request(app)
    .post('/api/auth/login/verify-otp')
    .send({ email: user.email, code: plainCode });
  assert.strictEqual(res.status, 200, 'OTP login should succeed');
  const cookie = res.headers['set-cookie'];
  assert.ok(cookie, 'Login should set a session cookie');
  return { user, cookie };
}

async function createLevel() {
  levelCounter += 1;
  return Level.create({
    number: levelCounter,
    category: 'basic',
    fee: 5000,
    title: { en: 'Level', ur: 'Level', ar: 'Level' }
  });
}

async function createBatch({ teacher, students = [], name = 'Batch X' } = {}) {
  const level = await createLevel();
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
    }
  });
}

async function createAssignment({ teacher, batch, title = 'Assignment 1' }) {
  return Assignment.create({
    teacherId: teacher._id,
    title,
    details: 'Assignment details',
    targetType: 'batch',
    targetId: batch._id,
    dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  });
}

async function createRecording(batch, title = 'Lecture 1') {
  return Recording.create({
    batchId: batch._id,
    title,
    classDate: new Date(),
    driveFileId: DRIVE_FILE_ID,
    durationMinutes: 30,
    isVisible: true
  });
}

describe('M4a – Recording stream tests', () => {
  it('A locked student cannot stream (403 LOCKED)', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'stream.teacher1@example.com');
    const { user: student, cookie } = await createUserAndLogin(
      ROLES.STUDENT,
      'locked.stream@example.com',
      { nextFeeDueDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000) }
    );
    const batch = await createBatch({ teacher, students: [student] });
    const recording = await createRecording(batch);
    const driveCalls = installDriveStub();

    const res = await request(app)
      .get(`/api/student/lectures/${recording._id}/stream`)
      .set('Cookie', cookie)
      .set('Range', 'bytes=0-99');

    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.error.code, 'LOCKED');
    assert.strictEqual(driveCalls.length, 0, 'Drive must not be called for a locked student');
    assert.ok(!JSON.stringify(res.body).includes('driveFileId'));
    assert.ok(!JSON.stringify(res.body).includes(DRIVE_FILE_ID));
  });

  it('An unlocked student gets 206 for a Range request', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'stream.teacher2@example.com');
    const { user: student, cookie } = await createUserAndLogin(
      ROLES.STUDENT,
      'unlocked.stream@example.com',
      { nextFeeDueDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000) }
    );
    const batch = await createBatch({ teacher, students: [student] });
    const recording = await createRecording(batch);
    const driveCalls = installDriveStub();

    const res = await request(app)
      .get(`/api/student/lectures/${recording._id}/stream`)
      .set('Cookie', cookie)
      .set('Range', 'bytes=0-99');

    assert.strictEqual(res.status, 206);
    assert.strictEqual(res.headers['accept-ranges'], 'bytes');
    assert.strictEqual(res.headers['content-type'], 'video/mp4');
    assert.strictEqual(res.headers['content-range'], `bytes 0-99/${TOTAL_BYTES}`);
    assert.strictEqual(res.headers['content-length'], '100');
    assert.strictEqual(driveCalls.length, 1);
    assert.strictEqual(driveCalls[0].driveFileId, DRIVE_FILE_ID);
    assert.deepStrictEqual(driveCalls[0].range, { start: 0, end: 99 });
    assert.ok(!JSON.stringify(res.headers).includes(DRIVE_FILE_ID));
  });

  it('A student cannot stream a recording of another batch.', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'stream.teacher3@example.com');
    const { user: student, cookie } = await createUserAndLogin(
      ROLES.STUDENT,
      'otherbatch.stream@example.com',
      { nextFeeDueDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000) }
    );
    const ownBatch = await createBatch({ teacher, students: [student], name: 'Own Batch' });
    const otherBatch = await createBatch({ teacher, students: [], name: 'Other Batch' });
    const otherRecording = await createRecording(otherBatch, 'Other Batch Lecture');
    const driveCalls = installDriveStub();

    const res = await request(app)
      .get(`/api/student/lectures/${otherRecording._id}/stream`)
      .set('Cookie', cookie)
      .set('Range', 'bytes=0-99');

    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.error.code, 'FORBIDDEN');
    assert.strictEqual(driveCalls.length, 0, 'Drive must not be called for another batch');
    assert.ok(!JSON.stringify(res.body).includes('driveFileId'));
    assert.ok(!JSON.stringify(res.body).includes(DRIVE_FILE_ID));

    // Sanity: the student still owns a valid batch (not a placeholder ID).
    assert.ok(ownBatch._id);
  });

  it('Recording stream bina login 401; SampleLecture ke liye abhi public check nahi (M5b)', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'stream.teacher4@example.com');
    const batch = await createBatch({ teacher, name: 'No Login Batch' });
    const recording = await createRecording(batch, 'No Login Lecture');

    const res = await request(app)
      .get(`/api/student/lectures/${recording._id}/stream`);

    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.body.error.code, 'UNAUTHENTICATED');
    assert.ok(!JSON.stringify(res.body).includes(DRIVE_FILE_ID));
  });
});

describe('M4a – Assignment submission tests', () => {
  it("Assignment upload enforces type + 5 MB; a student cannot see another student's submission.", async () => {
    const teacher = await createUser(ROLES.TEACHER, 'assign.teacher@example.com');
    const { user: studentA, cookie: cookieA } = await createUserAndLogin(
      ROLES.STUDENT,
      'assign.student.a@example.com'
    );
    const { user: studentB, cookie: cookieB } = await createUserAndLogin(
      ROLES.STUDENT,
      'assign.student.b@example.com'
    );
    const batch = await createBatch({ teacher, students: [studentA, studentB] });
    const assignment = await createAssignment({ teacher, batch });
    const submitUrl = `/api/student/assignments/${assignment._id}/submit`;

    // 1. Executable renamed to .png -> magic bytes reject it.
    const fakePng = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
    const badType = await request(app)
      .post(submitUrl)
      .set('Cookie', cookieA)
      .field('text', 'Bad file')
      .attach('file', fakePng, { filename: 'fake.png', contentType: 'image/png' });
    assert.strictEqual(badType.status, 415);
    assert.strictEqual(badType.body.error.code, 'FILE_TYPE_NOT_ALLOWED');

    // 2. More than 5 MB -> multer limit.
    const largePdf = Buffer.alloc(5 * 1024 * 1024 + 16, 0x41);
    largePdf.write('%PDF-', 0, 'ascii');
    const tooLarge = await request(app)
      .post(submitUrl)
      .set('Cookie', cookieA)
      .field('text', 'Large file')
      .attach('file', largePdf, { filename: 'large.pdf', contentType: 'application/pdf' });
    assert.strictEqual(tooLarge.status, 413);
    assert.strictEqual(tooLarge.body.error.code, 'FILE_TOO_LARGE');

    // 3. Valid PDF from student A.
    const pdfA = Buffer.from('%PDF-1.4\nA answer', 'utf8');
    const submitA = await request(app)
      .post(submitUrl)
      .set('Cookie', cookieA)
      .field('text', 'A answer')
      .attach('file', pdfA, { filename: 'answer-a.pdf', contentType: 'application/pdf' });
    assert.strictEqual(submitA.status, 201);
    assert.strictEqual(submitA.body.data.status, 'submitted');
    assert.ok(submitA.body.data.fileKey);

    // 4. Student B submits their own answer.
    const pdfB = Buffer.from('%PDF-1.4\nB answer', 'utf8');
    const submitB = await request(app)
      .post(submitUrl)
      .set('Cookie', cookieB)
      .field('text', 'B answer')
      .attach('file', pdfB, { filename: 'answer-b.pdf', contentType: 'application/pdf' });
    assert.strictEqual(submitB.status, 201);
    assert.ok(submitB.body.data.fileKey);

    // 5. Student A's list contains only A's submission.
    const listA = await request(app)
      .get('/api/student/assignments')
      .set('Cookie', cookieA);
    assert.strictEqual(listA.status, 200);
    assert.strictEqual(listA.body.data.length, 1);
    assert.strictEqual(listA.body.data[0].submission.text, 'A answer');
    assert.strictEqual(listA.body.data[0].submission.fileKey, submitA.body.data.fileKey);
    assert.strictEqual(listA.body.data[0].submissions, undefined);

    const listText = JSON.stringify(listA.body);
    assert.ok(!listText.includes('B answer'), "Student B's text must not be visible");
    assert.ok(!listText.includes(submitB.body.data.fileKey), "Student B's fileKey must not be visible");
  });
});

async function createProgressFixture() {
  const { user: teacher, cookie } = await createUserAndLogin(
    ROLES.TEACHER,
    'progress.teacher@example.com'
  );
  const studentA = await createUser(ROLES.STUDENT, 'progress.a@example.com');
  const studentB = await createUser(ROLES.STUDENT, 'progress.b@example.com');

  const level = await Level.create({
    number: 1,
    category: 'basic',
    fee: 5000,
    title: { en: 'Level 1', ur: 'Level 1', ar: 'Level 1' },
    syllabus: [
      {
        chapterNumber: 1,
        title: { en: 'Chapter 1', ur: 'Chapter 1', ar: 'Chapter 1' },
        lessons: [
          {
            lessonNumber: 1,
            title: { en: 'Lesson 1', ur: 'Lesson 1', ar: 'Lesson 1' }
          }
        ]
      }
    ]
  });

  const batch = await Batch.create({
    name: 'Progress Batch',
    levelId: level._id,
    teacherId: teacher._id,
    students: [studentA._id, studentB._id]
  });

  return { teacher, cookie, studentA, studentB, level, batch };
}

describe('M4a - Progress', () => {
  it("Bulk complete updates every student's Progress exactly once.", async () => {
    const { cookie, studentA, studentB, level, batch } = await createProgressFixture();

    const res = await request(app)
      .post('/api/teacher/progress/complete')
      .set('Cookie', cookie)
      .send({ lessonId: '1-1', batchId: batch._id });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.updated, 2);

    const progressDocs = await Progress.find({ levelId: level._id });
    assert.strictEqual(progressDocs.length, 2);

    for (const doc of progressDocs) {
      assert.strictEqual(doc.completedLessons.length, 1);
      assert.strictEqual(doc.completedLessons[0].chapterNumber, 1);
      assert.strictEqual(doc.completedLessons[0].lessonNumber, 1);
    }

    const studentIds = progressDocs.map((doc) => String(doc.studentId)).sort();
    assert.deepStrictEqual(studentIds, [String(studentA._id), String(studentB._id)].sort());
  });

  it('Completing the same lesson again is idempotent.', async () => {
    const { cookie, level, batch } = await createProgressFixture();
    const payload = { lessonId: '1-1', batchId: batch._id };

    const first = await request(app)
      .post('/api/teacher/progress/complete')
      .set('Cookie', cookie)
      .send(payload);
    assert.strictEqual(first.status, 200);

    const second = await request(app)
      .post('/api/teacher/progress/complete')
      .set('Cookie', cookie)
      .send(payload);
    assert.strictEqual(second.status, 200);
    assert.strictEqual(second.body.data.updated, 0);

    const progressDocs = await Progress.find({ levelId: level._id });
    assert.strictEqual(progressDocs.length, 2);
    for (const doc of progressDocs) {
      assert.strictEqual(doc.completedLessons.length, 1);
    }
  });
});

describe('M4a - Book access', () => {
  it('A student cannot download a book of another Level unless isPublic.', async () => {
    const level1 = await Level.create({
      number: 1,
      category: 'basic',
      fee: 5000,
      title: { en: 'Level 1', ur: 'Level 1', ar: 'Level 1' }
    });
    await Level.create({
      number: 2,
      category: 'basic',
      fee: 6000,
      title: { en: 'Level 2', ur: 'Level 2', ar: 'Level 2' }
    });
    const { cookie } = await createUserAndLogin(ROLES.STUDENT, 'book.level2@example.com', {
      confirmedLevel: 2
    });
    const book = await Book.create({
      levelId: level1._id,
      title: 'Level 1 Private Book',
      fileKey: 'books/level1-secret.pdf',
      fileSize: 1024,
      isPublic: false
    });

    const res = await request(app)
      .get(`/api/student/books/${book._id}/download`)
      .set('Cookie', cookie);

    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.error.code, 'FORBIDDEN');
    assert.ok(!JSON.stringify(res.body).includes('books/level1-secret.pdf'));
  });

  it('An isPublic book can be downloaded by a student from another Level.', async () => {
    const level1 = await Level.create({
      number: 1,
      category: 'basic',
      fee: 5000,
      title: { en: 'Level 1', ur: 'Level 1', ar: 'Level 1' }
    });
    await Level.create({
      number: 2,
      category: 'basic',
      fee: 6000,
      title: { en: 'Level 2', ur: 'Level 2', ar: 'Level 2' }
    });
    const { cookie } = await createUserAndLogin(ROLES.STUDENT, 'book.public@example.com', {
      confirmedLevel: 2
    });
    const book = await Book.create({
      levelId: level1._id,
      title: 'Level 1 Public Book',
      fileKey: 'books/public-secret.pdf',
      fileSize: 1024,
      isPublic: true
    });

    const res = await request(app)
      .get(`/api/student/books/${book._id}/download`)
      .set('Cookie', cookie);

    assert.strictEqual(res.status, 200);
    assert.ok(res.body.data.url, 'A signed (or stubbed) URL should be returned');
    assert.ok(!('fileKey' in res.body.data), 'fileKey must not be returned as a field');
  });
});

describe('M4b - Recording sync', () => {
  it('Sync creates a Recording from a new Drive file.', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'sync.teacher1@example.com');
    const batch = await createBatch({ teacher, name: 'Sync Batch A' });

    driveService.setListImplementation(async () => [
      {
        id: 'drive-file-a',
        name: 'Class A.mp4',
        mimeType: 'video/mp4',
        size: 60 * 1024 * 1024,
        height: 720,
        createdTime: new Date().toISOString()
      }
    ]);

    const summary = await syncRecordings();
    const recording = await Recording.findOne({ driveFileId: 'drive-file-a' });

    assert.ok(recording);
    assert.strictEqual(recording.batchId.toString(), batch._id.toString());
    assert.strictEqual(recording.status, 'ready');
    assert.strictEqual(recording.isVisible, true);
    assert.strictEqual(summary.created, 1);
  });

  it('Second sync does not duplicate the Recording.', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'sync.teacher2@example.com');
    const batch = await createBatch({ teacher, name: 'Sync Batch B' });

    driveService.setListImplementation(async () => [
      {
        id: 'drive-file-b',
        name: 'Class B.mp4',
        mimeType: 'video/mp4',
        size: 30 * 1024 * 1024,
        height: 720,
        createdTime: new Date().toISOString()
      }
    ]);

    const first = await syncRecordings();
    const second = await syncRecordings();

    const count = await Recording.countDocuments({ driveFileId: 'drive-file-b' });
    assert.strictEqual(count, 1);
    assert.strictEqual(first.created, 1);
    assert.strictEqual(second.updated, 1);
  });

  it('A file taller than 720p gets needs_compression and is not visible to students.', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'sync.teacher3@example.com');
    const batch = await createBatch({ teacher, name: 'Sync Batch C' });

    driveService.setListImplementation(async () => [
      {
        id: 'drive-file-c',
        name: 'Big Class.mp4',
        mimeType: 'video/mp4',
        size: 5 * 1024 * 1024 * 1024,
        height: 1080,
        createdTime: new Date().toISOString()
      }
    ]);

    const summary = await syncRecordings();
    const recording = await Recording.findOne({ driveFileId: 'drive-file-c' });

    assert.strictEqual(recording.status, 'needs_compression');
    assert.strictEqual(recording.isVisible, false);
    assert.strictEqual(summary.needsCompression, 1);

    const { user: student, cookie } = await createUserAndLogin(
      ROLES.STUDENT,
      'sync.student@example.com',
      { nextFeeDueDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000) }
    );

    const res = await request(app)
      .get(`/api/student/lectures/${recording._id}/stream`)
      .set('Cookie', cookie)
      .set('Range', 'bytes=0-99');

    assert.strictEqual(res.status, 404);
    assert.strictEqual(res.body.error.code, 'NOT_FOUND');
  });
});

describe('Student attendance endpoint (A2)', () => {
  it('Student gets own attendance, excludes other students, teacher gets 403', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'att.teacher.a2@example.com');
    const { user: student, cookie } = await createUserAndLogin(
      ROLES.STUDENT,
      'att.student.a2@example.com',
      { name: 'Attendance Student' }
    );
    const otherStudent = await User.create({
      email: 'att.other.a2@example.com',
      role: ROLES.STUDENT,
      name: 'Other Student',
      gender: 'female',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });
    const batch = await createBatch({ teacher, students: [student], name: 'Attendance Batch' });

    const firstDate = '2026-11-20';
    const secondDate = '2026-11-21';
    await Attendance.create({
      batchId: batch._id,
      userId: student._id,
      date: new Date(`${firstDate}T00:00:00.000Z`),
      status: 'present'
    });
    await Attendance.create({
      batchId: batch._id,
      userId: student._id,
      date: new Date(`${secondDate}T00:00:00.000Z`),
      status: 'leave',
      leaveStatus: 'pending'
    });
    await Attendance.create({
      batchId: batch._id,
      userId: otherStudent._id,
      date: new Date(`${firstDate}T00:00:00.000Z`),
      status: 'absent'
    });

    const res = await request(app)
      .get('/api/student/attendance')
      .set('Cookie', cookie);

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.totals.present, 1);
    assert.strictEqual(res.body.data.totals.leave, 1);
    assert.strictEqual(res.body.data.totals.absent, 0);
    assert.strictEqual(res.body.data.history.length, 2);
    assert.strictEqual(res.body.data.history[0].status, 'leave');
    assert.strictEqual(res.body.data.history[1].status, 'present');
    assert.strictEqual(String(res.body.data.history[0].batchId), String(batch._id));
    assert.strictEqual(res.body.data.history[0].batchName, batch.name);
    assert.ok(!JSON.stringify(res.body).includes(otherStudent._id.toString()));

    const teacherCookie = await (async () => {
      const { cookie: c } = await createUserAndLogin(ROLES.TEACHER, 'att.teacher2.a2@example.com');
      return c;
    })();
    const forbidden = await request(app)
      .get('/api/student/attendance')
      .set('Cookie', teacherCookie);
    assert.strictEqual(forbidden.status, 403);
    assert.strictEqual(forbidden.body.error.code, 'FORBIDDEN');
  });
});

describe('Recording list endpoints (LEC2)', () => {
  it('student lists only own visible and ready recordings', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'lec2.teacher@example.com');
    const { user: student, cookie } = await createUserAndLogin(
      ROLES.STUDENT,
      'lec2.student@example.com',
      { nextFeeDueDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000) }
    );
    const batch = await createBatch({ teacher, students: [student], name: 'Lec2 Batch' });

    await Recording.create({
      batchId: batch._id,
      title: 'Ready Visible',
      classDate: new Date(),
      driveFileId: 'drive-ready-visible',
      isVisible: true,
      status: 'ready'
    });
    await Recording.create({
      batchId: batch._id,
      title: 'Hidden Ready',
      classDate: new Date(),
      driveFileId: 'drive-hidden',
      isVisible: false,
      status: 'ready'
    });
    await Recording.create({
      batchId: batch._id,
      title: 'Needs Compression',
      classDate: new Date(),
      driveFileId: 'drive-compression',
      isVisible: false,
      status: 'needs_compression'
    });

    const otherBatch = await createBatch({ teacher, students: [], name: 'Other Batch' });
    await Recording.create({
      batchId: otherBatch._id,
      title: 'Other Batch Ready',
      classDate: new Date(),
      driveFileId: 'drive-other',
      isVisible: true,
      status: 'ready'
    });

    const res = await request(app)
      .get('/api/student/lectures')
      .set('Cookie', cookie);

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.length, 1);
    assert.strictEqual(res.body.data[0].title, 'Ready Visible');
    assert.ok(!JSON.stringify(res.body).includes('drive-ready-visible'));
  });

  it('locked student gets 403 on lectures list', async () => {
    const teacher = await createUser(ROLES.TEACHER, 'lec2.teacher.locked@example.com');
    const { user: student, cookie } = await createUserAndLogin(
      ROLES.STUDENT,
      'lec2.locked@example.com',
      { nextFeeDueDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000) }
    );
    const batch = await createBatch({ teacher, students: [student], name: 'Locked Batch' });
    await Recording.create({
      batchId: batch._id,
      title: 'Ready Visible',
      classDate: new Date(),
      driveFileId: 'drive-locked',
      isVisible: true,
      status: 'ready'
    });

    const res = await request(app)
      .get('/api/student/lectures')
      .set('Cookie', cookie);

    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.error.code, 'LOCKED');
  });

  it('admin recordings list excludes driveFileId', async () => {
    const plainTotpSecret = totpService.generateTotpSecret();
    const adminUser = await User.create({
      email: 'lec2.admin@example.com',
      role: ROLES.ADMIN,
      name: 'admin user',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true,
      totpEnabled: true,
      totpSecret: totpService.encryptTotpSecret(plainTotpSecret)
    });
    const { plainCode } = await otpService.requestOtp({
      email: adminUser.email,
      purpose: OTP_PURPOSES.LOGIN,
      ip: '127.0.0.1'
    });
    const otpRes = await request(app)
      .post('/api/auth/login/verify-otp')
      .send({ email: adminUser.email, code: plainCode });
    assert.strictEqual(otpRes.status, 200);
    const totpRes = await request(app)
      .post('/api/auth/admin/verify-totp')
      .send({
        challengeToken: otpRes.body.data.challengeToken,
        code: totpService.generateTotpToken(plainTotpSecret)
      });
    assert.strictEqual(totpRes.status, 200);
    const adminCookie = totpRes.headers['set-cookie'];
    assert.ok(adminCookie);
    const teacher = await createUser(ROLES.TEACHER, 'lec2.teacher.admin@example.com');
    const batch = await createBatch({ teacher, students: [], name: 'Admin Batch' });
    await Recording.create({
      batchId: batch._id,
      title: 'Admin Visible',
      classDate: new Date(),
      driveFileId: 'drive-admin-secret',
      isVisible: true,
      status: 'ready'
    });

    const res = await request(app)
      .get('/api/admin/recordings')
      .set('Cookie', adminCookie);

    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.body.data));
    assert.ok(res.body.data.length >= 1);
    assert.ok(!JSON.stringify(res.body).includes('drive-admin-secret'));
  });

  it('teacher gets 403 on admin recordings list', async () => {
    const { cookie: teacherCookie } = await createUserAndLogin(ROLES.TEACHER, 'lec2.teacher.forbidden@example.com');
    const res = await request(app)
      .get('/api/admin/recordings')
      .set('Cookie', teacherCookie);

    assert.strictEqual(res.status, 403);
  });
});
