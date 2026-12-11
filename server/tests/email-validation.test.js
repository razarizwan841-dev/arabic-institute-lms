// STEP EMAIL-S1: strict email validation (server side)
// Rules: local [A-Za-z0-9._%+-] (shuru/end par dot nahi, ".." nahi), exactly ek '@',
// domain labels [A-Za-z0-9-] ('-' se shuru/khatam na ho) + kam az kam ek dot,
// TLD [A-Za-z]{2,24}, total length <= 254,
// gmail.com / googlemail.com ke alawa koi gmail domain nahi.
const { describe, it } = require('node:test');
const assert = require('node:assert');

const { isValidEmail, emailSchema, emailTypoSuggestion, EMAIL_MAX_LENGTH } = require('../validators/emailValidator');
const { TYPO_DOMAINS } = require('../shared/emailTypos');
const { requestOtpSchema, changeEmailRequestSchema } = require('../validators/authValidator');
const { createContactSchema, createTeacherSchema } = require('../validators/adminValidator');
const User = require('../models/User');
const AdmissionInquiry = require('../models/AdmissionInquiry');
const ContactMessage = require('../models/ContactMessage');

describe('EMAIL-S1: isValidEmail (server)', () => {
  it('invalid cases: riz@gmail.commmm, a@b.c, gmail.co, @gmail.com, riz@gmail', () => {
    assert.strictEqual(isValidEmail('riz@gmail.commmm'), false, 'gmail.commm reject');
    assert.strictEqual(isValidEmail('a@b.c'), false, 'TLD 1 char nahi chalega');
    assert.strictEqual(isValidEmail('gmail.co'), false, 'local part missing / gmail domain');
    assert.strictEqual(isValidEmail('@gmail.com'), false, 'local part khaali');
    assert.strictEqual(isValidEmail('riz@gmail'), false, 'domain mein dot hi nahi');
  });

  it('valid case: riz@gmail.com', () => {
    assert.strictEqual(isValidEmail('riz@gmail.com'), true);
  });

  it('gmail domains: sirf gmail.com aur googlemail.com allowed', () => {
    assert.strictEqual(isValidEmail('riz@gmail.com'), true);
    assert.strictEqual(isValidEmail('riz@googlemail.com'), true);
    assert.strictEqual(isValidEmail('riz@gmail.co'), false);
    assert.strictEqual(isValidEmail('riz@gmail.commm'), false);
    assert.strictEqual(isValidEmail('riz@googlemail.co'), false);
    assert.strictEqual(isValidEmail('riz@mail.gmail.com'), false);
    // Non-gmail domains ko yeh rule nahi chhua karta
    assert.strictEqual(isValidEmail('riz@mygmail.com'), true);
    assert.strictEqual(isValidEmail('riz@example.com'), true);
  });

  it('local part rules: allowed chars, koi leading/trailing dot ya ".." nahi', () => {
    assert.strictEqual(isValidEmail('riz.user+tag%id@example.com'), true);
    assert.strictEqual(isValidEmail('.riz@example.com'), false);
    assert.strictEqual(isValidEmail('riz.@example.com'), false);
    assert.strictEqual(isValidEmail('ri..z@example.com'), false);
    assert.strictEqual(isValidEmail('ri z@example.com'), false);
    assert.strictEqual(isValidEmail('riz#example@example.com'), false);
    assert.strictEqual(isValidEmail('riz@example.com'), true);
  });

  it('domain labels: [A-Za-z0-9-], "-" se shuru/khatam na ho, TLD [A-Za-z]{2,24}', () => {
    assert.strictEqual(isValidEmail('riz@sub.example.com'), true);
    assert.strictEqual(isValidEmail('riz@-example.com'), false);
    assert.strictEqual(isValidEmail('riz@example-.com'), false);
    assert.strictEqual(isValidEmail('riz@exa_mple.com'), false);
    assert.strictEqual(isValidEmail('riz@example.c'), false);
    assert.strictEqual(isValidEmail(`riz@example.${'a'.repeat(25)}`), false, 'TLD max 24');
    assert.strictEqual(isValidEmail(`riz@example.${'a'.repeat(24)}`), true);
  });

  it('exactly ek @ aur total length <= 254', () => {
    assert.strictEqual(isValidEmail('riz@@example.com'), false);
    assert.strictEqual(isValidEmail('riz@example.com@'), false);
    const longButValid = `${'a'.repeat(242)}@example.com`; // 254 chars
    assert.strictEqual(longButValid.length, EMAIL_MAX_LENGTH);
    assert.strictEqual(isValidEmail(longButValid), true, '254 char allowed');
    assert.strictEqual(isValidEmail(`${longButValid}a`), false, '255 char reject');
  });

  it('case-insensitive accept karta hai (domain rule ke liye lowercase)', () => {
    assert.strictEqual(isValidEmail('Riz@GMAIL.COM'), true);
    assert.strictEqual(isValidEmail('Riz@Gmail.commm'), false);
  });

  it('non-string input reject', () => {
    assert.strictEqual(isValidEmail(undefined), false);
    assert.strictEqual(isValidEmail(null), false);
    assert.strictEqual(isValidEmail(123), false);
    assert.strictEqual(isValidEmail('   '), false);
  });
});

describe('EMAIL-S1: zod emailSchema (shared rule)', () => {
  it('valid email pass karta hai', () => {
    const result = emailSchema().safeParse('riz@gmail.com');
    assert.strictEqual(result.success, true);
    assert.strictEqual(result.data, 'riz@gmail.com');
  });

  it('gmail typo domains aur structure errors reject', () => {
    for (const value of ['riz@gmail.commmm', 'a@b.c', 'gmail.co', '@gmail.com', 'riz@gmail']) {
      const result = emailSchema().safeParse(value);
      assert.strictEqual(result.success, false, `${value} reject hona chahiye`);
      assert.strictEqual(result.error.issues[0].message, 'Email is not valid');
    }
  });

  it('empty email par required message', () => {
    const result = emailSchema().safeParse('');
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error.issues[0].message, 'Email is required');
  });

  it('auth/admin validators isi rule se guzarte hain', () => {
    assert.strictEqual(requestOtpSchema.safeParse({ email: 'riz@gmail.com' }).success, true);
    assert.strictEqual(requestOtpSchema.safeParse({ email: 'riz@gmail.commmm' }).success, false);
    assert.strictEqual(requestOtpSchema.safeParse({ email: 'riz@gmail' }).success, false);
    assert.strictEqual(changeEmailRequestSchema.safeParse({ newEmail: 'a@b.c' }).success, false);
    assert.strictEqual(createContactSchema.safeParse({
      name: 'Ali',
      email: 'riz@gmail.co',
      phone: '03001234567',
      subject: 'Hi',
      message: 'Hello'
    }).success, false);
    assert.strictEqual(createTeacherSchema.safeParse({ name: 'Ali', email: 'riz@example.com' }).success, true);
    // Typo gmail domain bhi reject (client par usi ka suggestion dikhta hai)
    assert.strictEqual(createTeacherSchema.safeParse({ name: 'Ali', email: 'riz@gmial.com' }).success, false);
  });
});

describe('EMAIL-S1: models reject invalid email', () => {
  const invalidEmails = ['riz@gmail.commmm', 'a@b.c', 'gmail.co', '@gmail.com', 'riz@gmail'];

  it('User model email ko validate karta hai', () => {
    for (const email of invalidEmails) {
      const user = new User({
        email,
        name: 'Test User',
        role: 'student',
        accountStatus: 'active'
      });
      const error = user.validateSync();
      assert.ok(error, `${email} User par error aana chahiye`);
      assert.ok(error.errors.email, `${email} ka email error milna chahiye`);
      assert.strictEqual(error.errors.email.message, 'Email is not valid');
    }

    const validUser = new User({
      email: 'Riz@GMAIL.COM',
      name: 'Test User',
      role: 'student',
      accountStatus: 'active'
    });
    assert.strictEqual(validUser.validateSync(), undefined, 'valid email pass');
    assert.strictEqual(validUser.email, 'riz@gmail.com', 'lowercase + trim');
  });

  it('AdmissionInquiry model email ko validate karta hai', () => {
    for (const email of invalidEmails) {
      const inquiry = new AdmissionInquiry({
        name: 'Ali',
        phone: '03001234567',
        email
      });
      const error = inquiry.validateSync();
      assert.ok(error, `${email} AdmissionInquiry par error aana chahiye`);
      assert.ok(error.errors.email, `${email} ka email error milna chahiye`);
    }

    const validInquiry = new AdmissionInquiry({
      name: 'Ali',
      phone: '03001234567',
      email: ' Riz@Gmail.com '
    });
    assert.strictEqual(validInquiry.validateSync(), undefined);
    assert.strictEqual(validInquiry.email, 'riz@gmail.com');
  });

  it('ContactMessage model email ko validate karta hai', () => {
    for (const email of invalidEmails) {
      const message = new ContactMessage({
        name: 'Ali',
        email,
        message: 'Hello'
      });
      const error = message.validateSync();
      assert.ok(error, `${email} ContactMessage par error aana chahiye`);
      assert.ok(error.errors.email, `${email} ka email error milna chahiye`);
    }

    const validMessage = new ContactMessage({
      name: 'Ali',
      email: 'riz@gmail.com',
      message: 'Hello'
    });
    assert.strictEqual(validMessage.validateSync(), undefined);
  });
});

// STEP EMAIL-S2: common email domain typo reject + zod suggestion message (server side)
describe('EMAIL-S2: common typo domains (server)', () => {
  const TYPO_DOMAIN_KEYS = [
    'ragmail.com',
    'gmial.com',
    'gmai.com',
    'gmal.com',
    'gmaill.com',
    'gmsil.com',
    'gmail.co',
    'gmail.comm',
    'gmail.con',
    'gmaik.com'
  ];

  it('required cases: riz@ragmail.com, riz@gmial.com, riz@gmail.co reject + suggestion riz@gmail.com', () => {
    for (const value of ['riz@ragmail.com', 'riz@gmial.com', 'riz@gmail.co']) {
      assert.strictEqual(isValidEmail(value), false, `${value} reject`);
      assert.strictEqual(emailTypoSuggestion(value), 'riz@gmail.com', `${value} suggestion`);

      const result = emailSchema().safeParse(value);
      assert.strictEqual(result.success, false, `${value} zod reject`);
      assert.strictEqual(
        result.error.issues[0].message,
        'Email is not valid. Did you mean riz@gmail.com?',
        `${value} zod message`
      );
    }
  });

  it('EMAIL-S2 ke 10 spec keys reject', () => {
    for (const domain of TYPO_DOMAIN_KEYS) {
      const value = `riz@${domain}`;
      assert.strictEqual(isValidEmail(value), false, `${domain} reject`);
      assert.strictEqual(emailTypoSuggestion(value), 'riz@gmail.com', `${domain} suggestion`);
      const result = emailSchema().safeParse(value);
      assert.strictEqual(result.success, false, `${domain} zod reject`);
      assert.strictEqual(
        result.error.issues[0].message,
        'Email is not valid. Did you mean riz@gmail.com?',
        `${domain} zod message`
      );
    }
  });

  it('domain case-insensitive match (local part preserve)', () => {
    assert.strictEqual(isValidEmail('Riz@RAGMAIL.COM'), false);
    assert.strictEqual(emailTypoSuggestion('Riz@RAGMAIL.COM'), 'Riz@gmail.com');
  });

  it('valid: riz@gmail.com aur riz@yahoo.com', () => {
    assert.strictEqual(isValidEmail('riz@gmail.com'), true);
    assert.strictEqual(isValidEmail('riz@yahoo.com'), true);
    assert.strictEqual(emailSchema().safeParse('riz@gmail.com').success, true);
    assert.strictEqual(emailSchema().safeParse('riz@yahoo.com').success, true);
    assert.strictEqual(emailTypoSuggestion('riz@gmail.com'), null);
    assert.strictEqual(emailTypoSuggestion('riz@yahoo.com'), null);
  });

  it('auth/admin schemas bhi typo reject karte hain (suggestion message ke saath)', () => {
    const otp = requestOtpSchema.safeParse({ email: 'riz@gmial.com' });
    assert.strictEqual(otp.success, false);
    assert.strictEqual(
      otp.error.issues[0].message,
      'Must be a valid email address. Did you mean riz@gmail.com?'
    );

    const contact = createContactSchema.safeParse({
      name: 'Ali',
      email: 'riz@ragmail.com',
      phone: '03001234567',
      subject: 'Hi',
      message: 'Hello'
    });
    assert.strictEqual(contact.success, false);
    assert.strictEqual(
      contact.error.issues[0].message,
      'Email is not valid. Did you mean riz@gmail.com?'
    );
  });
});

// STEP EMAIL-S3: expanded typo list (gmail/googlemail/yahoo/hotmail/outlook ke typos)
// List ka source: server/shared/emailTypos.js (client par usi ki copy hai)
describe('EMAIL-S3: expanded provider typo domains (server)', () => {
  it('TYPO_DOMAINS ki har key par reject + suggestion + zod message', () => {
    const entries = Object.entries(TYPO_DOMAINS);
    assert.ok(entries.length >= 44, `spec list kam az kam 44 keys (milay: ${entries.length})`);
    for (const [typo, target] of entries) {
      const value = `riz@${typo}`;
      assert.strictEqual(isValidEmail(value), false, `${typo} reject`);
      assert.strictEqual(emailTypoSuggestion(value), `riz@${target}`, `${typo} -> ${target}`);

      const result = emailSchema().safeParse(value);
      assert.strictEqual(result.success, false, `${typo} zod reject`);
      assert.strictEqual(
        result.error.issues[0].message,
        `Email is not valid. Did you mean riz@${target}?`,
        `${typo} zod message`
      );
    }
  });

  it('naye provider typos explicit spot checks', () => {
    assert.strictEqual(isValidEmail('riz@googlemai.com'), false);
    assert.strictEqual(emailTypoSuggestion('riz@googlemai.com'), 'riz@googlemail.com');
    assert.strictEqual(isValidEmail('riz@yaho.com'), false);
    assert.strictEqual(emailTypoSuggestion('riz@yaho.com'), 'riz@yahoo.com');
    assert.strictEqual(isValidEmail('riz@hotmial.com'), false);
    assert.strictEqual(emailTypoSuggestion('riz@hotmial.com'), 'riz@hotmail.com');
    assert.strictEqual(isValidEmail('riz@outlok.com'), false);
    assert.strictEqual(emailTypoSuggestion('riz@outlok.com'), 'riz@outlook.com');
    assert.strictEqual(isValidEmail('riz@outlook.co'), false);
  });

  it('valid domains: gmail, googlemail, yahoo, hotmail, outlook — koi error nahi', () => {
    for (const domain of ['gmail.com', 'googlemail.com', 'yahoo.com', 'hotmail.com', 'outlook.com']) {
      const value = `riz@${domain}`;
      assert.strictEqual(isValidEmail(value), true, `${domain} valid`);
      assert.strictEqual(emailSchema().safeParse(value).success, true, `${domain} zod pass`);
      assert.strictEqual(emailTypoSuggestion(value), null, `${domain} par koi suggestion nahi`);
    }
  });

  it('prototype keys (constructor/toString) se false suggestion nahi', () => {
    assert.strictEqual(emailTypoSuggestion('riz@constructor'), null);
    assert.strictEqual(emailTypoSuggestion('riz@toString'), null);
    assert.strictEqual(isValidEmail('riz@constructor'), false);
  });
});
