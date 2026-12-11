# API Checklist — Step A1 (Report Only)

- **Source:** `server/routes/*.js` (publicRoutes, authRoutes, studentRoutes, adminRoutes, founderRoutes, teacherRoutes, classRoutes, notificationRoutes, jobRoutes, index)
- **Generated:** 2026-11-29 (report only — no code changed)
- **Legend:**
  - Middleware: `requireAuth`, `requireRole(...)`, `requireReauth`, `validate(...)`, `publicLimiter`, `otpIpLimiter`, `authLimiter`, `uploadFile` (books ab presign/confirm hote hain, multipart nahi).
  - Success status & response key: `data` / `meta` / both.
  - Error codes referenced in middleware/controllers: `401 UNAUTHENTICATED`, `403 FORBIDDEN / LOCKED / REAUTH_REQUIRED`, `404 NOT_FOUND`, `409 CONFLICT`, `413 FILE_TOO_LARGE`, `415 FILE_TYPE_NOT_ALLOWED`, `400/422 VALIDATION`.

---

## Public — `/api/public` (no auth)

| # | Method | Path | Middleware | Success | Response key | Errors | Tests |
|---|---|---|---|---|---|---|
| P1 | GET | /api/public/courses | - | 200 | data | - | No |
| P2 | GET | /api/public/lectures/samples | - | 200 | data | - | No |
| P3 | GET | /api/public/team | - | 200 | data | - | Yes |
| P4 | GET | /api/public/reviews | - | 200 | data | - | Yes |
| P5 | GET | /api/public/upcoming-batch | - | 200 | data | - | No |
| P6 | POST | /api/public/pre-register | publicLimiter, validate(createPreRegisterSchema) | 201 | data | 400 / 429 | Yes |
| P7 | POST | /api/public/contact | publicLimiter, validate(createContactSchema) | 201 | data | 400 / 429 | Yes |

## Auth — `/api/auth`

| # | Method | Path | Middleware | Success | Response key | Errors | Tests |
|---|---|---|---|---|---|---|
| A1 | POST | /api/auth/signup/request-otp | otpIpLimiter, validate(requestOtpSchema) | 200 | data | 400 / 429 | No* |
| A2 | POST | /api/auth/signup/verify-otp | authLimiter, validate(verifyOtpSchema) | 200 | data | 400 / 422 / 429 | No* |
| A3 | POST | /api/auth/signup/complete | authLimiter, validate(signupCompleteSchema) | 200 | data | 400 / 422 / 429 | Yes |
| A4 | POST | /api/auth/login/request-otp | otpIpLimiter, validate(requestOtpSchema) | 200 | data | 400 / 429 | No* |
| A5 | POST | /api/auth/login/verify-otp | authLimiter, validate(verifyOtpSchema) | 200 | data | 400 / 401 / 422 / 429 | Yes |
| A6 | POST | /api/auth/admin/verify-totp | authLimiter, validate(adminVerifyTotpSchema) | 200 | data | 400 / 401 / 422 / 429 | Yes |
| A7 | POST | /api/auth/logout | requireAuth | 200 | data | 401 | No* |
| A8 | GET | /api/auth/me | requireAuth | 200 | data { user, unreadCount } | 401 | Yes |
| A9 | POST | /api/auth/change-email/request-otp | requireAuth, requireRole(STUDENT), validate(changeEmailRequestSchema) | 200 | data | 401 / 403 / 400 / 422 | No* |
| A10 | POST | /api/auth/change-email/verify-otp | requireAuth, requireRole(STUDENT), validate(changeEmailVerifySchema) | 200 | data | 401 / 403 / 400 / 422 | No* |
| A11 | POST | /api/auth/reauth/request-otp | requireAuth | 200 | data { message, cooldownSeconds } | 401 | No* |
| A12 | POST | /api/auth/reauth/verify-otp | requireAuth, validate(reauthVerifySchema) | 200 | data { reauthToken } | 400 / 401 / 422 | No* |
| A13 | GET | /api/auth/sessions | requireAuth | 200 | data | 401 | No* |
| A14 | DELETE | /api/auth/sessions/:sessionId | requireAuth | 200 | data | 401 / 404 | No* |
| A15 | POST | /api/auth/2fa/setup | requireAuth, requireRole(ADMIN, FOUNDER) | - | data | 401 / 403 / 422 | No* |
| A16 | POST | /api/auth/2fa/enable | requireAuth, requireRole(ADMIN, FOUNDER), validate(enable2faSchema) | - | data | 400 / 401 / 403 / 422 | No* |

\* Covered indirectly (auth flows); see per-route detail in tests.

## Student — `/api/student` (requireAuth + requireRole STUDENT)

| # | Method | Path | Middleware | Success | Response key | Errors | Tests |
|---|---|---|---|---|---|---|
| S1 | GET | /api/student/dashboard | requireAuth, requireRole(STUDENT) | 200 | data { total, today, upcoming, cancelled } | 401 / 403 | No |
| S2 | GET | /api/student/fees | requireAuth, requireRole(STUDENT) | 200 | data { monthlyFee, nextFeeDueDate, isLocked, ... } | 401 / 403 | No |
| S3 | POST | /api/student/fees/voucher | requireAuth, requireRole(STUDENT), validate(voucherRequestSchema) | 200 | data { voucher } | 400 / 403 (EMAIL_NOT_VERIFIED / LEVEL_NOT_CONFIRMED) / 422 | Yes |
| S4 | POST | /api/student/fees/receipt | requireAuth, requireRole(STUDENT), uploadFile('file'), validate(receiptUploadSchema) | 201 | data { payment } | 400 / 409 / 413 / 415 / 422 | Partial |
| S5 | GET | /api/student/payments/:id/receipt | requireAuth, requireRole(STUDENT) | 200 | data { signedUrl, expiresInSeconds } | 401 / 403 / 404 | Yes |

## Admin — `/api/admin` (requireAuth + requireRole ADMIN)

| # | Method | Path | Middleware | Success | Response key | Errors | Tests |
|---|---|---|---|---|---|---|
| AD1 | GET | /api/admin/dashboard | requireAuth, requireRole(ADMIN) | 200 | data | 401 / 403 | Yes |
| AD2 | GET | /api/admin/teachers | requireAuth, requireRole(ADMIN) | 200 | data + meta | 401 / 403 | Yes |
| AD3 | GET | /api/admin/teachers/:id | requireAuth, requireRole(ADMIN) | 200 | data | 401 / 403 / 404 | No |
| AD4 | POST | /api/admin/teachers | requireAuth, requireRole(ADMIN), validate(createTeacherSchema) | 201 | data | 400 / 401 / 403 / 409 / 422 | Yes |
| AD5 | PATCH | /api/admin/teachers/:id | requireAuth, requireRole(ADMIN), validate(updateTeacherSchema) | 200 | data | 400 / 401 / 403 / 422 | No |
| AD6 | PATCH | /api/admin/teachers/:id/email | requireAuth, requireRole(ADMIN, FOUNDER) | - | data | 401 / 403 / 404 | No |
| AD7 | PATCH | /api/admin/users/:id/deactivate | requireAuth, requireRole(ADMIN), requireReauth | 200 | data | 401 / 403 / 404 / REAUTH_REQUIRED | No |
| AD8 | GET | /api/admin/students | requireAuth, requireRole(ADMIN) | 200 | data + meta | 401 / 403 | No |
| AD9 | GET | /api/admin/students/:id | requireAuth, requireRole(ADMIN) | 200 | data | 401 / 403 / 404 | No |
| AD10 | PATCH | /api/admin/students/:id | requireAuth, requireRole(ADMIN), validate(updateStudentSchema) | 200 | data | 400 / 401 / 403 / 404 / 422 | No |
| AD11 | PATCH | /api/admin/students/:id/lock | requireAuth, requireRole(ADMIN), validate(lockStudentSchema) | 200 | data { id, name, isLocked } | 400 / 401 / 403 / 404 / 422 | No |
| AD12 | GET | /api/admin/payments | requireAuth, requireRole(ADMIN) | 200 | data + meta | 401 / 403 | No |
| AD13 | GET | /api/admin/payments/:id/receipt | requireAuth, requireRole(ADMIN) | 200 | data { signedUrl, expiresInSeconds } | 401 / 403 / 404 | No |
| AD14 | POST | /api/admin/payments/:id/approve | requireAuth, requireRole(ADMIN), requireReauth | 200 | data { payment } | 401 / 403 / 404 / 409 / REAUTH_REQUIRED | Yes |
| AD15 | POST | /api/admin/payments/:id/reject | requireAuth, requireRole(ADMIN), requireReauth, validate(rejectPaymentSchema) | 200 | data { payment } | 400 / 401 / 403 / 404 / 409 / REAUTH_REQUIRED / 422 | Yes |
| AD16 | GET | /api/admin/settings | requireAuth, requireRole(ADMIN) | 200 | data | 401 / 403 | No |
| AD17 | PUT | /api/admin/settings | requireAuth, requireRole(ADMIN), validate(updateSettingsSchema) | 200 | data | 400 / 401 / 403 / 422 | No |
| AD18 | GET | /api/admin/books | requireAuth, requireRole(ADMIN) | 200 | data | 401 / 403 | Yes |
| AD19 | POST | /api/admin/books/presign | requireAuth, requireRole(ADMIN) | 201 | data { uploadKey, url, expiresIn, usage } | 400 / 401 / 403 (STORAGE_BLOCKED) / 404 / 413 / 429 (UPLOAD_LIMIT_REACHED) | Yes |
| AD20 | POST | /api/admin/books/confirm | requireAuth, requireRole(ADMIN) | 201 | data | 400 / 401 / 403 / 404 / 413 / 415 / 422 | Yes |
| AD21 | PATCH | /api/admin/books/:id/hidden | requireAuth, requireRole(ADMIN) | 200 | data | 400 / 401 / 403 / 404 | Yes |
| AD22 | DELETE | /api/admin/books/:id | requireAuth, requireRole(ADMIN) | 200 | data { id, deleted } | 401 / 403 / 404 | Yes |

## Founder — `/api/founder` (requireAuth + requireRole FOUNDER)

| # | Method | Path | Middleware | Success | Response key | Errors | Tests |
|---|---|---|---|---|---|---|
| F1 | GET | /api/founder/dashboard | requireAuth, requireRole(FOUNDER) | 200 | data | 401 / 403 | Yes |
| F2 | POST | /api/founder/staff | requireAuth, requireRole(FOUNDER), requireReauth, validate(createStaffSchema) | 201 | data { id, name, email, role } | 400 / 401 / 403 / 409 / REAUTH_REQUIRED / 422 | No |
| F3 | PATCH | /api/founder/staff/:id/suspend | requireAuth, requireRole(FOUNDER), requireReauth | 200 | data { id, accountStatus } | 401 / 403 / 404 / REAUTH_REQUIRED | Yes |
| F4 | DELETE | /api/founder/staff/:id | requireAuth, requireRole(FOUNDER), requireReauth | 200 | data { id, accountStatus } | 401 / 403 / 404 / REAUTH_REQUIRED | No |
| F5 | GET | /api/founder/teachers | requireAuth, requireRole(FOUNDER) | 200 | data + meta | 401 / 403 | No |
| F6 | POST | /api/founder/teachers | requireAuth, requireRole(FOUNDER), requireReauth, validate(createFounderTeacherSchema) | 201 | data { id, name, email, monthlySalary } | 400 / 401 / 403 / 409 / REAUTH_REQUIRED / 422 | No |
| F7 | PATCH | /api/founder/teachers/:id/salary | requireAuth, requireRole(FOUNDER), requireReauth, validate(setTeacherSalarySchema) | 200 | data { id, monthlySalary } | 400 / 401 / 403 / 404 / REAUTH_REQUIRED / 422 | Yes |
| F8 | POST | /api/founder/payroll/generate | requireAuth, requireRole(FOUNDER), validate(generatePayrollSchema) | 201 | data { month, created } | 400 / 401 / 403 / 409 / 422 | Yes |
| F9 | GET | /api/founder/payroll | requireAuth, requireRole(FOUNDER) | 200 | data + meta | 401 / 403 | No |
| F10 | PATCH | /api/founder/payroll/:id | requireAuth, requireRole(FOUNDER), validate(updatePayrollSchema) | 200 | data { salaryRecord } | 400 / 401 / 403 / 404 / 422 | Yes |
| F11 | POST | /api/founder/payroll/:id/pay | requireAuth, requireRole(FOUNDER) | 200 | data { salaryRecord } | 401 / 403 / 404 / 409 | Yes |
| F12 | GET | /api/founder/storage | requireAuth, requireRole(FOUNDER) | 200 | data { storage, classA, classB, cloudflareUrl } | 401 / 403 | Yes |

## Teacher — `/api/teacher`

| # | Method | Path | Middleware | Success | Response key | Errors | Tests |
|---|---|---|---|---|---|---|---|
| T1 | GET | /api/teacher/dashboard | requireAuth, requireRole(TEACHER) | 200 | data { total, today, upcoming, cancelled } | 401 / 403 | No |
| T2 | GET | /api/teacher/classes | requireAuth, requireRole(TEACHER) | 200 | data | 401 / 403 | No |
| T3 | POST | /api/teacher/classes/:id/join | requireAuth, requireRole(TEACHER) | 201 | data | 401 / 403 / 404 / 409 | Yes (via /api/classes) |
| T4 | GET | /api/teacher/batches/:id/roster | requireAuth, requireRole(ADMIN, TEACHER) | 200 | data | 401 / 403 / 404 | Yes (via /api/classes) |
| T5 | PUT | /api/teacher/batches/:id/attendance | requireAuth, requireRole(ADMIN, TEACHER) | 200 | data | 401 / 403 / 404 / 409 | Yes (via /api/classes) |
| T6 | GET | /api/teacher/batches/:id/attendance | requireAuth, requireRole(ADMIN, TEACHER) | 200 | data | 401 / 403 / 404 | Yes (via /api/classes) |
| T7 | GET | /api/teacher/leaves | requireAuth, requireRole(TEACHER) | 200 | data | 401 / 403 | No |
| T8 | PATCH | /api/teacher/leaves/:id | requireAuth, requireRole(TEACHER) | 200 | data | 401 / 403 / 404 / 409 | No |
| T9 | POST | /api/teacher/my-leave | requireAuth, requireRole(TEACHER) | 201 | data | 401 / 403 / 409 | No |
| T10 | GET | /api/teacher/my-attendance | requireAuth, requireRole(TEACHER) | 200 | data | 401 / 403 | No |
| T11 | POST | /api/teacher/progress/complete | requireAuth, requireRole(TEACHER) | 201 | data | 401 / 403 / 404 / 422 | Yes |
| T12 | GET | /api/teacher/students/:id/progress | requireAuth, requireRole(TEACHER) | 200 | data | 401 / 403 / 404 | No |
| T13 | POST | /api/teacher/assignments | requireAuth, requireRole(TEACHER) | 201 | data { id } | 400 / 401 / 403 / 422 / 429 | Yes |
| T14 | GET | /api/teacher/assignments | requireAuth, requireRole(TEACHER) | 200 | data | 401 / 403 / 404 | Yes |
| T15 | POST | /api/teacher/assignments/:id/submissions | requireAuth, requireRole(TEACHER), uploadFile('file') | 201 | data | 400 / 401 / 403 / 404 / 413 / 415 / 422 | No |
| T16 | GET | /api/teacher/assignments/:id/submissions | requireAuth, requireRole(TEACHER) | 200 | data | 401 / 403 / 404 | No |
| T17 | PATCH | /api/teacher/assignments/:id/submissions/:studentId | requireAuth, requireRole(TEACHER) | 200 | data | 401 / 403 / 404 / 409 | No |
| T18 | GET | /api/teacher/salary | requireAuth, requireRole(TEACHER) | 200 | data + meta | 401 / 403 | Yes |
| T19 | GET | /api/teacher/salary/:id/slip | requireAuth, requireRole(TEACHER) | 200 | data { slip } | 401 / 403 / 404 | Yes |
| T20 | GET | /api/teacher/profile/salary | requireAuth, requireRole(TEACHER) | 200 | data { monthlySalary } | 401 / 403 | No |
| T21 | GET | /api/teacher/students | requireAuth, requireRole(TEACHER), validate(teacherListQuerySchema, query) | 200 | data + meta | 400 / 401 / 403 | Yes |
| T22 | GET | /api/teacher/batches | requireAuth, requireRole(TEACHER), validate(teacherListQuerySchema, query) | 200 | data + meta | 400 / 401 / 403 | Yes |

## Notifications — `/api/notifications` (requireAuth, any authenticated user)

| # | Method | Path | Middleware | Success | Response key | Errors | Tests |
|---|---|---|---|---|---|---|---|
| N1 | GET | /api/notifications | requireAuth | 200 | data | 401 | No |
| N2 | PATCH | /api/notifications/:id/read | requireAuth | 200 | data | 401 / 404 | No |
| N3 | POST | /api/notifications/read-all | requireAuth | 200 | data | 401 | No |

## Jobs — `/api/jobs`

| # | Method | Path | Middleware | Success | Response key | Errors | Tests |
|---|---|---|---|---|---|---|---|
| J1 | POST | /api/jobs/daily | auth | 202 | data | 401 | Yes |

---

## Coverage gaps (routes with No / Partial test coverage)

1. Public: `GET /api/public/courses`, `GET /api/public/lectures/samples`, `GET /api/public/upcoming-batch`.
2. Auth: signup OTP start/verify, login OTP start, logout, change-email, reauth, sessions, 2FA setup/enable — largely uncovered.
3. Student: `GET /api/student/dashboard`, `GET /api/student/fees`, success path of `POST /api/student/fees/receipt`.
4. Admin: students list/detail/update/lock, admin payments list, receipt download, admin settings, books upload, teacher update/email, user deactivate — largely uncovered.
5. Founder: staff create/delete, founder teachers create/get, founder payroll list — uncovered.
6. Teacher: teacher dashboard, teacher classes list, teacher leaves/my-attendance, teacher progress student view, teacher assignment submissions — uncovered.
7. Notifications: all three routes — uncovered.

---

## Summary

- Total route groups: Public, Auth, Student, Admin, Founder, Teacher, Notifications, Jobs.
- Fully covered: auth login/me/verify-totp, fees receipt/reject/approve flows, founder payroll, teacher salary/assignments/progress, public reviews/team/contact.
- Coverage gaps listed above are the next test-writing candidates.
