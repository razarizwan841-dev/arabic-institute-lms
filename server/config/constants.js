// Application-wide constants according to TECHNICAL_STANDARDS.md and API_CONTRACT.md

const ROLES = Object.freeze({
  STUDENT: 'student',
  TEACHER: 'teacher',
  ADMIN: 'admin',
  FOUNDER: 'founder'
});

const ACCOUNT_STATUS = Object.freeze({
  ACTIVE: 'active',
  SUSPENDED: 'suspended',
  DEACTIVATED: 'deactivated'
});

const LEVEL_CATEGORIES = Object.freeze({
  BASIC: 'basic',
  INTERMEDIATE: 'intermediate',
  ADVANCED: 'advanced'
});

const COURSE_NAME = 'arabic';

const CLASS_MODES = Object.freeze({
  ONE_TO_ONE: 'one_to_one',
  GROUP: 'group'
});

const ATTENDANCE_STATUS = Object.freeze({
  PRESENT: 'present',
  ABSENT: 'absent',
  LEAVE: 'leave'
});

const LEAVE_STATUS = Object.freeze({
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected'
});

const PAYMENT_STATUS = Object.freeze({
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected'
});

const SALARY_STATUS = Object.freeze({
  UNPAID: 'unpaid',
  PAID: 'paid'
});

const ADMISSION_INQUIRY_STATUS = Object.freeze({
  NEW: 'new',
  CONTACTED: 'contacted',
  ENROLLED: 'enrolled',
  DROPPED: 'dropped'
});

const BATCH_STATUS = Object.freeze({
  ACTIVE: 'active',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled'
});

const ASSIGNMENT_SUBMISSION_STATUS = Object.freeze({
  PENDING: 'pending',
  SUBMITTED: 'submitted',
  APPROVED: 'approved',
  REJECTED: 'rejected'
});

const ASSIGNMENT_TARGET_TYPES = Object.freeze({
  STUDENT: 'student',
  BATCH: 'batch'
});

const GENDERS = Object.freeze({
  MALE: 'male',
  FEMALE: 'female'
});

const LANGUAGES = Object.freeze({
  EN: 'en',
  UR: 'ur',
  AR: 'ar'
});

const OTP_PURPOSES = Object.freeze({
  SIGNUP: 'signup',
  LOGIN: 'login',
  REAUTH: 'reauth',
  EMAIL_CHANGE: 'email_change'
});

// R2-S1 – Book upload status (STORAGE_SPEC.md section 6)
const BOOK_STATUS = Object.freeze({
  UPLOADING: 'uploading',
  READY: 'ready',
  REJECTED: 'rejected'
});

// R2-S1 – Book PDF hadd: 100 MB (route, client, API_CONTRACT, STORAGE_SPEC ke saath)
const BOOK_MAX_MB = 100;
const BOOK_MAX_BYTES = BOOK_MAX_MB * 1024 * 1024;

// R2-S1 – Usage levels for free-tier gates (STORAGE_SPEC.md section 5)
const USAGE_LEVELS = Object.freeze({
  OK: 'ok',
  WARNING: 'warning',
  BLOCK: 'block'
});

const DEFAULTS = Object.freeze({
  GRACE_DAYS: 3,
  // Session hardening (absolute max age; JWT/cookie must not exceed absolute)
  SESSION_ABSOLUTE_HOURS_ADMIN: 8,
  SESSION_ABSOLUTE_HOURS_FOUNDER: 8,
  SESSION_ABSOLUTE_HOURS_TEACHER: 8,
  SESSION_ABSOLUTE_HOURS_STUDENT: 24,
  SESSION_IDLE_MINUTES_ADMIN: 240, // 4h sliding idle
  SESSION_IDLE_MINUTES_FOUNDER: 240,
  SESSION_IDLE_MINUTES_TEACHER: 240,
  SESSION_IDLE_MINUTES_STUDENT: 1440, // <= absolute
  SESSION_LAST_USED_THROTTLE_MS: 60000,
  // Legacy (kept for backward compat / env fallback)
  SESSION_DAYS_STUDENT: 30,
  SESSION_DAYS_STAFF: 15,
  OTP_TTL_MINUTES: 10,
  OTP_MAX_ATTEMPTS: 5,
  OTP_RESEND_COOLDOWN_SECONDS: 60,
  SIGNUP_TOKEN_TTL_MINUTES: 30,
  REAUTH_TOKEN_TTL_MINUTES: 5,
  MAX_OTP_PER_EMAIL_HOUR: 5,
  MAX_OTP_PER_EMAIL_DAY: 10,
  MAX_OTP_PER_IP_HOUR: 20,
  OTP_GLOBAL_MAX_PER_HOUR: 200,
  EMAIL_DAILY_CAP: 90,
  EMAIL_MONTHLY_CAP: 2800,
  PAGINATION_PAGE: 1,
  PAGINATION_LIMIT: 20,
  PAGINATION_MAX_LIMIT: 100,
  FILE_SIZE_LIMIT_USER: 5 * 1024 * 1024, // 5 MB
  FILE_SIZE_LIMIT_ADMIN: 25 * 1024 * 1024, // 25 MB
  BOOK_MAX_MB, // R2-S1 – direct R2 book upload
  BOOK_MAX_BYTES // 100 MB
});

export {
  ROLES,
  ACCOUNT_STATUS,
  LEVEL_CATEGORIES,
  COURSE_NAME,
  CLASS_MODES,
  ATTENDANCE_STATUS,
  LEAVE_STATUS,
  PAYMENT_STATUS,
  SALARY_STATUS,
  ADMISSION_INQUIRY_STATUS,
  BATCH_STATUS,
  ASSIGNMENT_SUBMISSION_STATUS,
  ASSIGNMENT_TARGET_TYPES,
  GENDERS,
  LANGUAGES,
  OTP_PURPOSES,
  DEFAULTS,
  BOOK_STATUS,
  USAGE_LEVELS,
  BOOK_MAX_MB,
  BOOK_MAX_BYTES
};
