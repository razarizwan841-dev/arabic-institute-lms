// public-site.test.js – M5b Public site backend acceptance tests
// Same pattern as learning.test.js: real Express app, in-memory MongoDB, supertest.

const { describe, it, before, after, beforeEach } = require("node:test");
const assert = require("node:assert");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");
const mongoose = require("mongoose");

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test_jwt_secret_super_secure_32_characters_minimum";
process.env.TOTP_ENC_KEY = Buffer.from(
  "0123456789abcdef0123456789abcdef",
).toString("base64");
process.env.OTP_SECRET = Buffer.from(
  "0123456789abcdef0123456789abcdef",
).toString("base64");
process.env.OTP_TTL_MINUTES = "10";
process.env.OTP_MAX_ATTEMPTS = "5";
process.env.OTP_RESEND_COOLDOWN_SECONDS = "2";
process.env.CLIENT_ORIGIN = "http://localhost:5173";

const app = require("../app");
const {
  User,
  Session,
  Otp,
  Payment,
  SalaryRecord,
  Review,
  TeamMember,
  UpcomingBatch,
  AdmissionInquiry,
  ContactMessage,
} = require("../models");
const {
  ROLES,
  ACCOUNT_STATUS,
  ADMISSION_INQUIRY_STATUS,
} = require("../config/constants");

let mongoServer;

before(async () => {
  mongoServer = await MongoMemoryServer.create({
    instance: { launchTimeout: 60000 },
  });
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
    SalaryRecord.deleteMany({}),
    Review.deleteMany({}),
    TeamMember.deleteMany({}),
    UpcomingBatch.deleteMany({}),
    AdmissionInquiry.deleteMany({}),
    ContactMessage.deleteMany({}),
  ]);
});

describe("M5b - Public site backend", () => {
  it("2. An unapproved Review never appears in the public list.", async () => {
    await Review.create({
      studentName: "Ali",
      rating: 5,
      comment: "MashaAllah excellent",
      isApprovedForSite: false,
    });

    const unapprovedRes = await request(app).get("/api/public/reviews");
    assert.strictEqual(unapprovedRes.status, 200);
    assert.strictEqual(unapprovedRes.body.data.length, 0);

    await Review.create({
      studentName: "Sara",
      rating: 4,
      comment: "JazakAllah good",
      isApprovedForSite: true,
    });

    const approvedRes = await request(app).get("/api/public/reviews");
    assert.strictEqual(approvedRes.status, 200);
    assert.strictEqual(approvedRes.body.data.length, 1);
    assert.strictEqual(approvedRes.body.data[0].studentName, "Sara");
  });

  it("3. Public responses contain no phone number, no internal ids of staff and no admin-only fields.", async () => {
    const staff = await User.create({
      email: "m5pb.staff@example.com",
      role: ROLES.ADMIN,
      name: "M5 PB Staff",
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      emailVerified: true,
    });

    const member = await TeamMember.create({
      name: { en: "Imam", ur: "imam", ar: "imam" },
      roleTitle: { en: "Head Teacher", ur: "head", ar: "head" },
      isVisible: true,
      order: 1,
    });

    const contact = await ContactMessage.create({
      name: "Visitor",
      email: "visitor@example.com",
      phone: "03009988776",
      subject: "Hello",
      message: "Hi there",
    });

    const teamRes = await request(app).get("/api/public/team");
    assert.strictEqual(teamRes.status, 200);
    const teamText = JSON.stringify(teamRes.body);
    assert.ok(
      !teamText.includes("phone"),
      "Public team response must not contain phone",
    );
    assert.ok(!teamText.includes("03009988776"));
    assert.ok(
      !teamText.includes(String(staff._id)),
      "Public team response must not leak staff ids",
    );

    const reviewsRes = await request(app).get("/api/public/reviews");
    const reviewsText = JSON.stringify(reviewsRes.body);
    assert.ok(!reviewsText.includes("phone"));
    assert.ok(!reviewsText.includes("03009988776"));
    assert.ok(!reviewsText.includes(String(staff._id)));
  });

  it("4. Admission inquiry with no active batch is accepted.", async () => {
    const res = await request(app).post("/api/public/pre-register").send({
      name: "New Student",
      phone: "03001122334",
      email: "new.student@example.com",
      selectedLevel: 2,
      turnstileToken: "valid_token",
    });

    assert.strictEqual(res.status, 201);
    assert.ok(res.body.data._id);
    assert.strictEqual(res.body.data.batchId, null);
    assert.strictEqual(res.body.data.status, ADMISSION_INQUIRY_STATUS.NEW);

    const stored = await AdmissionInquiry.findById(res.body.data._id);
    assert.strictEqual(stored.batchId, null);
  });

  it("1. Public POST without a valid Turnstile token fails; the 11th request in a minute returns RATE_LIMITED.", async () => {
    // First request: no turnstile token -> must fail with VALIDATION
    const noTokenRes = await request(app).post("/api/public/contact").send({
      name: "Contact One",
      email: "contact1@example.com",
      subject: "Subject",
      phone: "03001234567",
      message: "Message body",
    });
    assert.strictEqual(noTokenRes.status, 400);
    assert.strictEqual(noTokenRes.body.error.code, "VALIDATION");

    // Next 8 requests: valid body + turnstile token -> accepted
    for (let i = 2; i <= 9; i += 1) {
      const res = await request(app)
        .post("/api/public/contact")
        .send({
          name: `Contact ${i}`,
          email: `contact${i}@example.com`,
          subject: "Subject",
          phone: "03001234567",
          message: "Message body",
          turnstileToken: "valid_token",
        });
      assert.strictEqual(res.status, 201);
    }

    // Next request in the same minute -> RATE_LIMITED (11th public request within the window)
    const blockedRes = await request(app).post("/api/public/contact").send({
      name: "Contact 10",
      email: "contact10@example.com",
      subject: "Subject",
      message: "Message body",
      turnstileToken: "valid_token",
    });
    assert.strictEqual(blockedRes.status, 429);
    assert.strictEqual(blockedRes.body.error.code, "RATE_LIMITED");
  });
});
