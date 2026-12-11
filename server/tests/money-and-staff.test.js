// money-and-staff.test.js – M5a Money & Staff acceptance tests
// Same pattern as learning.test.js: real Express app, in-memory MongoDB, session tokens.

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
const { User, Session, Otp, Payment, SalaryRecord } = require('../models');
const sessionService = require('../services/sessionService');
const { ROLES, ACCOUNT_STATUS, PAYMENT_STATUS, SALARY_STATUS } = require('../config/constants');
const { getMonthString } = require('../utils/dates');

let mongoServer;

before(async () => {
  mongoServer = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  const uri = mongoServer.getUri();
  process.env.MONGODB_URI = uri;
  await mongoose.connect(uri);
});

after(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Session.deleteMany({}),
    Otp.deleteMany({}),
    Payment.deleteMany({}),
    SalaryRecord.deleteMany({})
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

describe('M5a - Money and staff', () => {
  it('1. Admin GET /api/admin/teachers never returns monthlySalary.', async () => {
    const teacher = await User.create({
      email: 'm5.teacher@example.com',
      role: ROLES.TEACHER,
      name: 'M5 Teacher',
      teacherProfile: { specialization: 'Quran', teachingModes: ['group'], monthlySalary: 12000 },
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const admin = await User.create({
      email: 'm5.admin@example.com',
      role: ROLES.ADMIN,
      name: 'M5 Admin',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const adminToken = await createSessionToken(admin);
    const res = await request(app).get('/api/admin/teachers').set('Cookie', `token=${adminToken}`);

    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.body.data), 'Admin teachers list should return an array');
    assert.strictEqual(String(res.body.data[0]._id), String(teacher._id));

    const responseText = JSON.stringify(res.body);
    assert.ok(
      !responseText.includes('monthlySalary'),
      'Admin teachers response must never contain monthlySalary'
    );
  });

  it('2. Admin POST /api/admin/teachers with monthlySalary returns 403 FORBIDDEN.', async () => {
    const admin = await User.create({
      email: 'm5.admin2@example.com',
      role: ROLES.ADMIN,
      name: 'M5 Admin 2',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const adminToken = await createSessionToken(admin);
    const res = await request(app)
      .post('/api/admin/teachers')
      .set('Cookie', `token=${adminToken}`)
      .send({
        name: 'New Teacher',
        email: 'm5.new.teacher@example.com',
        phone: '03001234567',
        monthlySalary: 15000
      });

    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.error.code, 'FORBIDDEN');
  });

  it('3. Founder sets teacher salary without X-Reauth returns 403 REAUTH_REQUIRED.', async () => {
    const founder = await User.create({
      email: 'm5.founder@example.com',
      role: ROLES.FOUNDER,
      name: 'M5 Founder',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const teacher = await User.create({
      email: 'm5.founder.teacher@example.com',
      role: ROLES.TEACHER,
      name: 'M5 Founder Teacher',
      teacherProfile: { specialization: 'Quran', teachingModes: ['one_to_one'], monthlySalary: 9000 },
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const founderToken = await createSessionToken(founder);
    const res = await request(app)
      .patch(`/api/founder/teachers/${teacher._id}/salary`)
      .set('Cookie', `token=${founderToken}`)
      .send({ monthlySalary: 20000 });

    assert.strictEqual(res.status, 403);
    assert.strictEqual(res.body.error.code, 'REAUTH_REQUIRED');
  });

  it('4. A teacher cannot read another teacher salary record.', async () => {
    const teacherA = await User.create({
      email: 'm5.teacher.a@example.com',
      role: ROLES.TEACHER,
      name: 'M5 Teacher A',
      teacherProfile: { specialization: 'Quran', teachingModes: ['group'], monthlySalary: 12000 },
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const teacherB = await User.create({
      email: 'm5.teacher.b@example.com',
      role: ROLES.TEACHER,
      name: 'M5 Teacher B',
      teacherProfile: { specialization: 'Quran', teachingModes: ['group'], monthlySalary: 11000 },
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const salaryRecord = await SalaryRecord.create({
      teacherId: teacherA._id,
      month: getMonthString(),
      baseAmount: 12000,
      deduction: 0,
      netAmount: 12000,
      status: SALARY_STATUS.UNPAID
    });

    const teacherBToken = await createSessionToken(teacherB);
    const listRes = await request(app).get('/api/teacher/salary').set('Cookie', `token=${teacherBToken}`);
    assert.strictEqual(listRes.status, 200);
    assert.ok(Array.isArray(listRes.body.data));
    assert.strictEqual(listRes.body.data.length, 0, 'Teacher B must only see own salary records');

    const slipRes = await request(app)
      .get(`/api/teacher/salary/${salaryRecord._id}/slip`)
      .set('Cookie', `token=${teacherBToken}`);

    assert.strictEqual(slipRes.status, 404);
    assert.strictEqual(slipRes.body.error.code, 'NOT_FOUND');
  });

  it('5. A deactivated admin session stops working on the next request; past approvals remain.', async () => {
    const admin = await User.create({
      email: 'm5.deact.admin@example.com',
      role: ROLES.ADMIN,
      name: 'M5 Deact Admin',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const adminToken = await createSessionToken(admin);
    const dashboardBefore = await request(app).get('/api/admin/dashboard').set('Cookie', `token=${adminToken}`);
    assert.strictEqual(dashboardBefore.status, 200);

    const student = await User.create({
      email: 'm5.deact.student@example.com',
      role: ROLES.STUDENT,
      name: 'M5 Deact Student',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const approvedPayment = await Payment.create({
      studentId: student._id,
      type: 'monthly_fee',
      forMonth: getMonthString(),
      amount: 5000,
      status: PAYMENT_STATUS.APPROVED,
      reviewedBy: admin._id,
      reviewedAt: new Date()
    });

    const founder = await User.create({
      email: 'm5.founder2@example.com',
      role: ROLES.FOUNDER,
      name: 'M5 Founder 2',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const founderToken = await createSessionToken(founder);
    const reauthToken = jwt.sign(
      { userId: founder._id.toString(), purpose: 'reauth' },
      process.env.JWT_SECRET,
      { expiresIn: '5m' }
    );

    const suspendRes = await request(app)
      .patch(`/api/founder/admins/${admin._id}/suspend`)
      .set('Cookie', `token=${founderToken}`)
      .set('X-Reauth', reauthToken)
      .send({});

    assert.strictEqual(suspendRes.status, 200);

    const dashboardAfter = await request(app).get('/api/admin/dashboard').set('Cookie', `token=${adminToken}`);
    assert.strictEqual(dashboardAfter.status, 403);
    assert.strictEqual(dashboardAfter.body.error.code, 'ACCOUNT_SUSPENDED');

    const paymentAfter = await Payment.findById(approvedPayment._id);
    assert.strictEqual(paymentAfter.status, PAYMENT_STATUS.APPROVED);
  });

  it('6. Founder payroll generate twice for the same month returns 409 CONFLICT.', async () => {
    const teacher = await User.create({
      email: 'm5.pay.teacher@example.com',
      role: ROLES.TEACHER,
      name: 'M5 Pay Teacher',
      teacherProfile: { specialization: 'Quran', teachingModes: ['group'], monthlySalary: 12000 },
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const founder = await User.create({
      email: 'm5.founder3@example.com',
      role: ROLES.FOUNDER,
      name: 'M5 Founder 3',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const founderToken = await createSessionToken(founder);
    const firstRes = await request(app)
      .post('/api/founder/payroll/generate')
      .set('Cookie', `token=${founderToken}`)
      .send({ month: getMonthString() });

    assert.strictEqual(firstRes.status, 201);

    const secondRes = await request(app)
      .post('/api/founder/payroll/generate')
      .set('Cookie', `token=${founderToken}`)
      .send({ month: getMonthString() });

    assert.strictEqual(secondRes.status, 409);
    assert.strictEqual(secondRes.body.error.code, 'CONFLICT');
  });

  it('7. Founder dashboard numbers equal a hand-calculated example from test data.', async () => {
    const teacher1 = await User.create({
      email: 'm5.fd.teacher1@example.com',
      role: ROLES.TEACHER,
      name: 'M5 FD Teacher 1',
      teacherProfile: { specialization: 'Quran', teachingModes: ['group'], monthlySalary: 5000 },
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const teacher2 = await User.create({
      email: 'm5.fd.teacher2@example.com',
      role: ROLES.TEACHER,
      name: 'M5 FD Teacher 2',
      teacherProfile: { specialization: 'Quran', teachingModes: ['group'], monthlySalary: 4000 },
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const student1 = await User.create({
      email: 'm5.fd.student1@example.com',
      role: ROLES.STUDENT,
      name: 'M5 FD Student 1',
      gender: 'male',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const student2 = await User.create({
      email: 'm5.fd.student2@example.com',
      role: ROLES.STUDENT,
      name: 'M5 FD Student 2',
      gender: 'female',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const founder = await User.create({
      email: 'm5.fd.founder@example.com',
      role: ROLES.FOUNDER,
      name: 'M5 FD Founder',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const founderToken = await createSessionToken(founder);

    await Payment.create({
      studentId: student1._id,
      type: 'monthly_fee',
      forMonth: getMonthString(),
      amount: 5000,
      status: PAYMENT_STATUS.APPROVED,
      reviewedBy: founder._id,
      reviewedAt: new Date()
    });

    await Payment.create({
      studentId: student2._id,
      type: 'monthly_fee',
      forMonth: getMonthString(),
      amount: 3000,
      status: PAYMENT_STATUS.PENDING,
      createdAt: new Date(Date.now() - 72 * 60 * 60 * 1000)
    });

    await SalaryRecord.create({
      teacherId: teacher1._id,
      month: getMonthString(),
      baseAmount: 5000,
      deduction: 0,
      netAmount: 5000,
      status: SALARY_STATUS.PAID,
      paidAt: new Date(),
      paidBy: founder._id
    });

    await SalaryRecord.create({
      teacherId: teacher2._id,
      month: getMonthString(),
      baseAmount: 4000,
      deduction: 0,
      netAmount: 4000,
      status: SALARY_STATUS.UNPAID
    });

    const res = await request(app).get('/api/founder/dashboard').set('Cookie', `token=${founderToken}`);
    assert.strictEqual(res.status, 200);

    const data = res.body.data;
    assert.strictEqual(data.monthlyFeeCollection.approvedAmount, 5000);
    assert.strictEqual(data.monthlyFeeCollection.pendingAmount, 3000);
    assert.strictEqual(data.monthlyPayroll.paidAmount, 5000);
    assert.strictEqual(data.monthlyPayroll.pendingAmount, 4000);
    assert.strictEqual(data.criticalAlerts.pendingOver48h, 1);
    assert.strictEqual(data.activeUsers.students, 2);
    assert.strictEqual(data.activeUsers.teachers, 2);
  });

  it('8. Founder updates salary deduction (reason required) and marks the record paid.', async () => {
    const teacher = await User.create({
      email: 'm5.pay2.teacher@example.com',
      role: ROLES.TEACHER,
      name: 'M5 Pay 2 Teacher',
      teacherProfile: { specialization: 'Quran', teachingModes: ['group'], monthlySalary: 12000 },
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const founder = await User.create({
      email: 'm5.founder4@example.com',
      role: ROLES.FOUNDER,
      name: 'M5 Founder 4',
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true
    });

    const founderToken = await createSessionToken(founder);
    const generateRes = await request(app)
      .post('/api/founder/payroll/generate')
      .set('Cookie', `token=${founderToken}`)
      .send({ month: getMonthString() });
    assert.strictEqual(generateRes.status, 201);

    const salaryRecords = await SalaryRecord.find({ month: getMonthString() }).lean();
    assert.ok(salaryRecords.length > 0);
    const salaryRecordId = String(salaryRecords[0]._id);

    const noReasonRes = await request(app)
      .patch(`/api/founder/payroll/${salaryRecordId}`)
      .set('Cookie', `token=${founderToken}`)
      .send({ deduction: 2000 });
    assert.strictEqual(noReasonRes.status, 400);
    assert.strictEqual(noReasonRes.body.error.code, 'VALIDATION');

    const updateRes = await request(app)
      .patch(`/api/founder/payroll/${salaryRecordId}`)
      .set('Cookie', `token=${founderToken}`)
      .send({ deduction: 2000, deductionReason: 'Muzafazat' });
    assert.strictEqual(updateRes.status, 200);
    assert.strictEqual(updateRes.body.data.netAmount, 10000);

    const payRes = await request(app)
      .post(`/api/founder/payroll/${salaryRecordId}/pay`)
      .set('Cookie', `token=${founderToken}`)
      .send({});
    assert.strictEqual(payRes.status, 200);
    assert.strictEqual(payRes.body.data.status, SALARY_STATUS.PAID);
  });
});
