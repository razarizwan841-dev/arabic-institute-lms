// Input validation schemas for Auth routes using Zod (TECHNICAL_STANDARDS.md section 3)
import { z } from 'zod';
import { emailSchema } from './emailValidator.js';
import { CLASS_MODES, GENDERS, LANGUAGES } from '../config/constants.js';

const requestOtpSchema = z.object({
  email: emailSchema({ message: 'Must be a valid email address' }),
  turnstileToken: z.string().optional()
});

const verifyOtpSchema = z.object({
  email: emailSchema({ message: 'Must be a valid email address' }),
  code: z
    .string({ required_error: 'Verification code is required' })
    .regex(/^\d{6}$/, 'Verification code must be exactly 6 digits')
});

// SECURITY: public signup only - privileged fields (role/accountStatus/isLocked/etc.)
// are never accepted from client. strict() => unknown keys (e.g. role) => 400 VALIDATION.
const signupCompleteSchema = z
  .object({
    signupToken: z.string({ required_error: 'Signup token is required' }).min(1, 'Signup token cannot be empty'),
    name: z.string({ required_error: 'Name is required' }).trim().min(2, 'Name must be at least 2 characters'),
    phone: z.string({ required_error: 'Phone number is required' }).trim().min(7, 'Phone number must be at least 7 characters'),
    country: z.string().trim().optional().default('Pakistan'),
    timezone: z.string().trim().optional().default('Asia/Karachi'),
    preferredLanguage: z.enum(Object.values(LANGUAGES)).optional().default(LANGUAGES.UR),
    requestedLevel: z
      .number({ required_error: 'Level is required' })
      .int('Level must be an integer')
      .min(1, 'Level must be between 1 and 8')
      .max(8, 'Level must be between 1 and 8'),
    classMode: z.enum(Object.values(CLASS_MODES), {
      required_error: 'Class mode is required (one_to_one or group)'
    }),
    gender: z.enum(Object.values(GENDERS), {
      required_error: 'Gender is required (male or female)'
    })
  })
  .strict();

const adminVerifyTotpSchema = z.object({
  challengeToken: z.string({ required_error: 'Challenge token is required' }),
  code: z.string().regex(/^\d{6}$/, 'TOTP code must be 6 digits').optional(),
  recoveryCode: z.string().trim().min(6).optional(),
  rememberDevice: z.boolean().optional()
}).refine((data) => data.code || data.recoveryCode, {
  message: 'Either TOTP code or recovery code must be provided',
  path: ['code']
});

const changeEmailRequestSchema = z.object({
  newEmail: emailSchema({
    requiredMessage: 'New email is required',
    message: 'Must be a valid email address',
    path: ['newEmail']
  })
});

const changeEmailVerifySchema = z.object({
  newEmail: emailSchema({
    requiredMessage: 'New email is required',
    message: 'Must be a valid email address',
    path: ['newEmail']
  }),
  code: z.string({ required_error: 'Verification code is required' }).regex(/^\d{6}$/, 'Verification code must be 6 digits')
});

const reauthVerifySchema = z.object({
  code: z.string({ required_error: 'OTP code is required' }).regex(/^\d{6}$/, 'Code must be 6 digits'),
  totpCode: z.string().regex(/^\d{6}$/, 'TOTP code must be 6 digits').optional()
});

const enable2faSchema = z.object({
  secret: z.string({ required_error: 'TOTP secret is required' }),
  code: z.string({ required_error: 'Verification code is required' }).regex(/^\d{6}$/, 'Verification code must be 6 digits')
});

export {
  requestOtpSchema,
  verifyOtpSchema,
  signupCompleteSchema,
  adminVerifyTotpSchema,
  changeEmailRequestSchema,
  changeEmailVerifySchema,
  reauthVerifySchema,
  enable2faSchema
};
