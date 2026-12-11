// STEP EMAIL-S1: strict email validation (client side)
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isValidEmail, emailTypoSuggestion, emailValidationError, TYPO_DOMAINS } from './validators.js';

describe('client isValidEmail', () => {
  it('invalid: riz@gmail.commmm, a@b.c, gmail.co, @gmail.com, riz@gmail', () => {
    assert.equal(isValidEmail('riz@gmail.commmm'), false);
    assert.equal(isValidEmail('a@b.c'), false);
    assert.equal(isValidEmail('gmail.co'), false);
    assert.equal(isValidEmail('@gmail.com'), false);
    assert.equal(isValidEmail('riz@gmail'), false);
  });

  it('valid: riz@gmail.com', () => {
    assert.equal(isValidEmail('riz@gmail.com'), true);
    assert.equal(isValidEmail('student@example.com'), true);
    assert.equal(isValidEmail('Riz@GMAIL.COM'), true);
  });

  it('gmail domains: sirf gmail.com / googlemail.com', () => {
    assert.equal(isValidEmail('riz@googlemail.com'), true);
    assert.equal(isValidEmail('riz@gmail.co'), false);
    assert.equal(isValidEmail('riz@googlemail.co'), false);
    assert.equal(isValidEmail('riz@example.com'), true);
  });

  it('local part: leading/trailing dot aur ".." reject', () => {
    assert.equal(isValidEmail('.riz@example.com'), false);
    assert.equal(isValidEmail('riz.@example.com'), false);
    assert.equal(isValidEmail('ri..z@example.com'), false);
    assert.equal(isValidEmail('ri z@example.com'), false);
  });

  it('domain labels aur TLD rules', () => {
    assert.equal(isValidEmail('riz@sub.example.com'), true);
    assert.equal(isValidEmail('riz@-example.com'), false);
    assert.equal(isValidEmail('riz@example-.com'), false);
    assert.equal(isValidEmail('riz@example.c'), false);
    assert.equal(isValidEmail(`riz@example.${'a'.repeat(25)}`), false);
  });

  it('total length <= 254', () => {
    const valid254 = `${'a'.repeat(242)}@example.com`;
    assert.equal(valid254.length, 254);
    assert.equal(isValidEmail(valid254), true);
    assert.equal(isValidEmail(`${valid254}a`), false);
  });
});

describe('client emailTypoSuggestion', () => {
  it('gmial.com, gmai.com, gmail.co, gmail.comm -> gmail.com', () => {
    assert.equal(emailTypoSuggestion('riz@gmial.com'), 'riz@gmail.com');
    assert.equal(emailTypoSuggestion('riz@gmai.com'), 'riz@gmail.com');
    assert.equal(emailTypoSuggestion('riz@gmail.co'), 'riz@gmail.com');
    assert.equal(emailTypoSuggestion('riz@gmail.comm'), 'riz@gmail.com');
    assert.equal(emailTypoSuggestion('riz@gmail.cim'), 'riz@gmail.com');
  });

  it('already correct ya koi aur domain par null', () => {
    assert.equal(emailTypoSuggestion('riz@gmail.com'), null);
    assert.equal(emailTypoSuggestion('riz@example.com'), null);
    assert.equal(emailTypoSuggestion(''), null);
    assert.equal(emailTypoSuggestion('no-at-sign'), null);
  });

  it('domain-less typo ko bhi fix karta hai', () => {
    assert.equal(emailTypoSuggestion('riz@gmail'), 'riz@gmail.com');
  });
});

describe('client emailValidationError', () => {
  it('valid email par null', () => {
    assert.equal(emailValidationError('riz@gmail.com'), null);
  });

  it('khaali par required message', () => {
    assert.equal(emailValidationError('   '), 'Email is required');
  });

  it('typo par suggestion wala message', () => {
    assert.equal(
      emailValidationError('riz@gmail.comm'),
      'Email is not valid. Did you mean riz@gmail.com?'
    );
    assert.equal(emailValidationError('riz@gmail.commmm'), 'Email is not valid. Did you mean riz@gmail.com?');
  });

  it('bina suggestion ke invalid message', () => {
    assert.equal(emailValidationError('a@b.c'), 'Email is not valid');
    assert.equal(emailValidationError('@gmail.com'), 'Email is not valid');
  });
});

// STEP EMAIL-S2: common email domain typo suggestion (client side)
describe('EMAIL-S2: common typo domains', () => {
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
      assert.equal(isValidEmail(value), false, `${value} reject`);
      assert.equal(emailTypoSuggestion(value), 'riz@gmail.com', `${value} suggestion`);
      assert.equal(
        emailValidationError(value),
        'Email is not valid. Did you mean riz@gmail.com?',
        `${value} error message`
      );
    }
  });

  it('EMAIL-S2 ke 10 spec keys reject + suggestion', () => {
    for (const domain of TYPO_DOMAIN_KEYS) {
      const value = `riz@${domain}`;
      assert.equal(isValidEmail(value), false, `${domain} reject`);
      assert.equal(emailTypoSuggestion(value), 'riz@gmail.com', `${domain} suggestion`);
      assert.equal(
        emailValidationError(value),
        'Email is not valid. Did you mean riz@gmail.com?',
        `${domain} error message`
      );
    }
  });

  it('domain case-insensitive match (local part preserve)', () => {
    assert.equal(isValidEmail('Riz@RAGMAIL.COM'), false);
    assert.equal(emailTypoSuggestion('Riz@RAGMAIL.COM'), 'Riz@gmail.com');
  });

  it('valid: riz@gmail.com aur riz@yahoo.com', () => {
    assert.equal(isValidEmail('riz@gmail.com'), true);
    assert.equal(isValidEmail('riz@yahoo.com'), true);
    assert.equal(emailValidationError('riz@gmail.com'), null);
    assert.equal(emailValidationError('riz@yahoo.com'), null);
    assert.equal(emailTypoSuggestion('riz@gmail.com'), null);
    assert.equal(emailTypoSuggestion('riz@yahoo.com'), null);
  });
});

// STEP EMAIL-S3: expanded typo list (gmail/googlemail/yahoo/hotmail/outlook ke typos)
describe('EMAIL-S3: expanded provider typo domains', () => {
  it('TYPO_DOMAINS ki har key par reject + suggestion (map value ke saath)', () => {
    const entries = Object.entries(TYPO_DOMAINS);
    assert.ok(entries.length >= 44, `spec list kam az kam 44 keys (milay: ${entries.length})`);
    for (const [typo, target] of entries) {
      const value = `riz@${typo}`;
      assert.equal(isValidEmail(value), false, `${typo} reject`);
      assert.equal(emailTypoSuggestion(value), `riz@${target}`, `${typo} -> ${target}`);
      assert.equal(
        emailValidationError(value),
        `Email is not valid. Did you mean riz@${target}?`,
        `${typo} message`
      );
    }
  });

  it('naye provider typos explicit spot checks', () => {
    assert.equal(isValidEmail('riz@googlemai.com'), false);
    assert.equal(emailTypoSuggestion('riz@googlemai.com'), 'riz@googlemail.com');
    assert.equal(isValidEmail('riz@yaho.com'), false);
    assert.equal(emailTypoSuggestion('riz@yaho.com'), 'riz@yahoo.com');
    assert.equal(isValidEmail('riz@hotmial.com'), false);
    assert.equal(emailTypoSuggestion('riz@hotmial.com'), 'riz@hotmail.com');
    assert.equal(isValidEmail('riz@outlok.com'), false);
    assert.equal(emailTypoSuggestion('riz@outlok.com'), 'riz@outlook.com');
    assert.equal(
      emailValidationError('riz@yaho.com'),
      'Email is not valid. Did you mean riz@yahoo.com?'
    );
    assert.equal(isValidEmail('riz@outlook.co'), false);
  });

  it('valid domains: gmail, googlemail, yahoo, hotmail, outlook — koi error nahi', () => {
    for (const domain of ['gmail.com', 'googlemail.com', 'yahoo.com', 'hotmail.com', 'outlook.com']) {
      const value = `riz@${domain}`;
      assert.equal(isValidEmail(value), true, `${domain} valid`);
      assert.equal(emailValidationError(value), null, `${domain} par koi error nahi`);
      assert.equal(emailTypoSuggestion(value), null, `${domain} par koi suggestion nahi`);
    }
  });

  it('prototype keys (constructor/toString) se false suggestion nahi', () => {
    assert.equal(emailTypoSuggestion('riz@constructor'), null);
    assert.equal(emailTypoSuggestion('riz@toString'), null);
    assert.equal(isValidEmail('riz@constructor'), false);
  });
});
