// Validates environment variables on startup according to TECHNICAL_STANDARDS.md section 6
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

// Load environment variables from server/.env if present
dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });

const REQUIRED_VARS = [
  'MONGODB_URI',
  'JWT_SECRET',
  'TOTP_ENC_KEY',
  'OTP_SECRET'
];

// R2-S1 – Cloudflare R2 quota + book limits (graceful: R2 creds optional)
function parseR2Config(env = process.env) {
  return {
    R2_ACCOUNT_ID: env.R2_ACCOUNT_ID || '',
    R2_ACCESS_KEY_ID: env.R2_ACCESS_KEY_ID || '',
    R2_SECRET_ACCESS_KEY: env.R2_SECRET_ACCESS_KEY || '',
    R2_BUCKET_UPLOADS: env.R2_BUCKET_UPLOADS || '',
    R2_FREE_STORAGE_GB: parseFloat(env.R2_FREE_STORAGE_GB) || 10,
    R2_CLASS_A_FREE: parseInt(env.R2_CLASS_A_FREE, 10) || 1000000,
    R2_CLASS_B_FREE: parseInt(env.R2_CLASS_B_FREE, 10) || 10000000,
    R2_WARN_PERCENT: parseFloat(env.R2_WARN_PERCENT) || 80,
    R2_BLOCK_PERCENT: parseFloat(env.R2_BLOCK_PERCENT) || 90,
    BOOK_MAX_MB: parseInt(env.BOOK_MAX_MB, 10) || 100,
    // Testimonial video quota (admin-only uploads)
    VIDEO_MAX_COUNT: parseInt(env.VIDEO_MAX_COUNT, 10) || 60,
    VIDEO_MAX_BYTES: parseInt(env.VIDEO_MAX_BYTES, 10) || (4 * 1024 * 1024 * 1024),
    VIDEO_MAX_FILE_MB: parseInt(env.VIDEO_MAX_FILE_MB, 10) || 30
  };
}

// P0 PROD-R1-FIX2 – TRUST_PROXY (app.set('trust proxy')): optional var.
// Numeric string -> Number ('2' -> 2), 'true'/'false' -> boolean (Express string 'true' ko
// subnet samajh kar throw karta hai), warna string as-is ('loopback', '127.0.0.1', 'a, b'). Default 1.
function parseTrustProxy(value) {
  if (value === undefined || value === null || String(value).trim() === '') {
    return 1;
  }
  const trimmed = String(value).trim();
  if (/^-?\d+$/.test(trimmed)) {
    return Number(trimmed);
  }
  const lower = trimmed.toLowerCase();
  if (lower === 'true') return true;
  if (lower === 'false') return false;
  return trimmed;
}

// P0 PROD-R1-FIX – .env.example placeholder / example values (production only)
const PLACEHOLDER_PATTERNS = ['your_', 'changeme', 'test_', 'placeholder', 'example'];
const EXAMPLE_SECRET_VALUES = [
  'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=', // .env.example (base64 of 0123456789abcdef...)
  '0123456789abcdef0123456789abcdef'
];
const PROD_SECRET_RULES = [
  { name: 'JWT_SECRET', minLength: 32 },
  { name: 'TOTP_ENC_KEY', minLength: 32 },
  { name: 'OTP_SECRET', minLength: 16 },
  { name: 'JOBS_SECRET', minLength: 16 }
];

function isWeakSecret(value) {
  const trimmed = String(value || '').trim();
  if (trimmed === '') return true; // empty = missing (reported separately)
  if (EXAMPLE_SECRET_VALUES.includes(trimmed)) return true;
  const lower = trimmed.toLowerCase();
  return PLACEHOLDER_PATTERNS.some((pattern) => lower.includes(pattern));
}

function findWeakProductionSecrets(env) {
  const weak = [];
  for (const rule of PROD_SECRET_RULES) {
    const value = env[rule.name];
    if (!value || String(value).trim() === '') continue; // missing handled by REQUIRED_VARS/prodRequired
    const trimmed = String(value).trim();
    if (trimmed.length < rule.minLength || isWeakSecret(trimmed)) {
      weak.push(
        `${rule.name} (min ${rule.minLength} characters, .env.example placeholder/example value allowed nahi)`
      );
    }
  }
  return weak;
}

function validateEnv(env = process.env) {
  // P0 PROD-R1-FIX: NODE_ENV unset = production hardening chup ho jati hai
  if (!env.NODE_ENV || String(env.NODE_ENV).trim() === '') {
    console.warn('[CONFIG WARNING] NODE_ENV set nahi hai. Production deploy par NODE_ENV=production set karein.');
  }

  const missing = [];

  for (const varName of REQUIRED_VARS) {
    if (!env[varName] || env[varName].trim() === '') {
      missing.push(varName);
    }
  }

  // In production, also require CLIENT_ORIGIN, RESEND_API_KEY, and JOBS_SECRET
  if (env.NODE_ENV === 'production') {
    const prodRequired = ['CLIENT_ORIGIN', 'RESEND_API_KEY', 'JOBS_SECRET'];
    for (const varName of prodRequired) {
      if (!env[varName] || env[varName].trim() === '') {
        missing.push(varName);
      }
    }
  }

  if (missing.length > 0) {
    const errorMessage = `Missing required environment variables:\n - ${missing.join('\n - ')}\nPlease check server/.env.example and configure server/.env`;
    throw new Error(errorMessage);
  }

  // P0 PROD-R1-FIX: production me weak/placeholder secrets reject (dev/test par sakht nahi)
  if (env.NODE_ENV === 'production') {
    const weak = findWeakProductionSecrets(env);
    if (weak.length > 0) {
      const weakMessage = `Weak or placeholder environment variables (production):\n - ${weak.join('\n - ')}\nPlease replace .env.example placeholder values with strong random values`;
      throw new Error(weakMessage);
    }
  }

  return {
    NODE_ENV: env.NODE_ENV || 'development',
    PORT: parseInt(env.PORT, 10) || 5000,
    CLIENT_ORIGIN: env.CLIENT_ORIGIN || 'http://localhost:5173',
    COOKIE_DOMAIN: env.COOKIE_DOMAIN || undefined,
    LOG_LEVEL: env.LOG_LEVEL || 'info',
    TRUST_PROXY: parseTrustProxy(env.TRUST_PROXY),

    MONGODB_URI: env.MONGODB_URI,
    JWT_SECRET: env.JWT_SECRET,
    TOTP_ENC_KEY: env.TOTP_ENC_KEY,
    OTP_SECRET: env.OTP_SECRET,

    RESEND_API_KEY: env.RESEND_API_KEY || '',
    MAIL_FROM: env.MAIL_FROM || 'Institute <noreply@yourdomain.com>',
    MAIL_REPLY_TO: env.MAIL_REPLY_TO || 'institutearabicshariah@gmail.com',

    OTP_TTL_MINUTES: parseInt(env.OTP_TTL_MINUTES, 10) || 10,
    OTP_MAX_ATTEMPTS: parseInt(env.OTP_MAX_ATTEMPTS, 10) || 5,
    OTP_RESEND_COOLDOWN_SECONDS: parseInt(env.OTP_RESEND_COOLDOWN_SECONDS, 10) || 60,
    EMAIL_DAILY_CAP: parseInt(env.EMAIL_DAILY_CAP, 10) || 90,
    EMAIL_MONTHLY_CAP: parseInt(env.EMAIL_MONTHLY_CAP, 10) || 2800,
    SESSION_DAYS_STUDENT: parseInt(env.SESSION_DAYS_STUDENT, 10) || 30,
    SESSION_DAYS_STAFF: parseInt(env.SESSION_DAYS_STAFF, 10) || 15,

    TURNSTILE_SECRET: env.TURNSTILE_SECRET || '',
    JOBS_SECRET: env.JOBS_SECRET || '',
    WHATSAPP_NUMBER: env.WHATSAPP_NUMBER || '923702062229',
    SEED_FOUNDER_EMAIL: env.SEED_FOUNDER_EMAIL || '',

    ...parseR2Config(env)
  };
}

// In non-test mode, validate immediately when imported
let envConfig = {};
if (process.env.NODE_ENV !== 'test') {
  try {
    envConfig = validateEnv(process.env);
  } catch (error) {
    console.error(`\x1b[31m[CONFIG ERROR] ${error.message}\x1b[0m`);
    // Exit if not test
    process.exit(1);
  }
} else {
  // In test mode, provide safe defaults for testing unless overridden
  envConfig = {
    NODE_ENV: 'test',
    PORT: 5001,
    CLIENT_ORIGIN: 'http://localhost:5173',
    COOKIE_DOMAIN: undefined,
    TRUST_PROXY: parseTrustProxy(process.env.TRUST_PROXY),
    MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/test',
    JWT_SECRET: process.env.JWT_SECRET || 'test_jwt_secret_key_minimum_32_characters_long',
    TOTP_ENC_KEY: process.env.TOTP_ENC_KEY || Buffer.from('0123456789abcdef0123456789abcdef').toString('base64'),
    OTP_SECRET: process.env.OTP_SECRET || Buffer.from('0123456789abcdef0123456789abcdef').toString('base64'),
    RESEND_API_KEY: 'test_resend_key',
    MAIL_FROM: 'Institute <noreply@yourdomain.com>',
    MAIL_REPLY_TO: 'institutearabicshariah@gmail.com',
    OTP_TTL_MINUTES: 10,
    OTP_MAX_ATTEMPTS: 5,
    OTP_RESEND_COOLDOWN_SECONDS: 60,
    EMAIL_DAILY_CAP: 90,
    EMAIL_MONTHLY_CAP: 2800,
    SESSION_DAYS_STUDENT: 30,
    SESSION_DAYS_STAFF: 15,
    TURNSTILE_SECRET: '',
    JOBS_SECRET: 'test_jobs_secret',
    WHATSAPP_NUMBER: '923702062229',
    SEED_FOUNDER_EMAIL: 'founder@example.com',

    // R2-S1 – test-mode defaults (overridable via process.env before require)
    ...parseR2Config(process.env)
  };
}

export {
  envConfig,
  validateEnv
};
