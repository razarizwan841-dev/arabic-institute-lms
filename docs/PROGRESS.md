# Progress Tracker — Arabic Institute LMS

This document tracks completed milestones, files created, environment variables introduced, deviations from contracts, and pending items.

---

## Milestone M1: Base Architecture, Glossary, 20 Models, Passwordless OTP Auth, Sessions, TOTP, and Seed Scripts

**Status:** ✅ ALL TESTS PASSED (11/11 Acceptance Tests Pass, 0 Failures)  
**Date:** 2026-11-21  
**Verified in:** `e:\web devlopment\arabic-institute-lms\server`  

### 1. What was built
- **Core Server Infrastructure:** Express application configured with security headers (`helmet`), strict CORS (`CLIENT_ORIGIN` with `credentials: true`), JSON/URL-encoded parsers (1MB limit), `cookie-parser`, custom `requestId` (header `X-Request-Id`), rate limiters (`otpIpLimiter`, `authLimiter`), `notFound` handler, and centralized `errorHandler` honoring the specified `{ error: { code, message, details?, requestId } }` format without stack traces in production.
- **Shared Glossary:** Root `shared/glossary.json` (77 keys with English, Urdu, Arabic, and feminine gender forms where applicable) and server utility `server/utils/glossary.js`. Verified with `scripts/checkI18n.js` (0 errors, 0 warnings).
- **Mongoose Data Models:** All 20 models + `Otp` and `PendingSignup` models created with Naming Overrides and comprehensive compound/TTL/partial indexes matching `TECHNICAL_STANDARDS.md` Section 4.
- **Passwordless OTP Authentication & Staff 2FA:** Student signup/login, Teacher login, Admin/Founder OTP + TOTP (RFC 6238 authenticator app / recovery codes), rolling sessions (30 days student/teacher, 15 days staff), `SESSION_REPLACED` single-active device enforcement for students, staff email updates with OTP verification, and re-authentication (`X-Reauth`) token flow.
- **Resend Email Quota Guard:** Atomic daily and monthly quota tracking on `Counter`.
- **Last-Founder Deactivation Protection:** Concurrency-safe atomic check.

### 2. Automated Acceptance Test Verification
Command: `node --test tests/auth.test.js`  
Result: **11/11 tests pass, 0 failed, 0 cancelled, 0 skipped**

---

## Milestone M2: Fees, Vouchers, Receipts, Lock System, Notifications, Reminders & Student Management

**Summary of M2:**
- **Features built:** fee voucher generation, receipt upload with validation, lock system with grace period, admin payment management, in‑app notifications, daily scheduled job (grace reminders, pending alerts), multilingual email templates, Cloudflare R2 file storage.
- **New / extended files:** see "### 2. Files Created & Extended in M2" section below.
- **New environment variables:** `JOBS_SECRET`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_UPLOADS`.
- **Tests:** 22 acceptance tests across M1 & M2, all passed.

**Status:** ✅ ALL TESTS PASSED (11/11 Acceptance Tests Pass, 0 Failures | Combined Suite: 22/22 Passing)  
**Date:** 2026-11-21  
**Verified in:** `e:\web devlopment\arabic-institute-lms\server`  

### 1. What was built
- **Student Fee Management (`server/controllers/student/feeController.js` & `server/routes/studentRoutes.js`):**
  - `GET /api/student/fees`: Status overview (monthly fee, next fee due date, lock state and reason, grace period info, payment history).
  - `POST /api/student/fees/voucher`: Generates print-ready fee voucher data with atomic sequential voucher numbers (`FV-YYYY-MM-NNNN`). Blocked if email is not verified (`EMAIL_NOT_VERIFIED`) or level is not confirmed (`LEVEL_NOT_CONFIRMED`).
  - `POST /api/student/fees/receipt`: Multipart upload for payment receipts (`file`, `forMonth`, `voucherNo`, `amount`, `method`, `transactionId`, `paidAt`). Enforces 5 MB size limit (`FILE_TOO_LARGE`) and real magic bytes check (`FILE_TYPE_NOT_ALLOWED`). Rejects duplicate pending/approved submissions for the same month with `409 CONFLICT`.
  - `GET /api/student/payments/:id/receipt`: Generates short-lived presigned GET URLs from Cloudflare R2 for the student's own receipts. Strictly blocks students from accessing other students' receipts (`FORBIDDEN`).
- **Admin Fee Operations (`server/controllers/admin/paymentController.js` & `server/routes/adminRoutes.js`):**
  - `GET /api/admin/payments`: Paginated list of student payments with status filtering (`pending`, `approved`, `rejected`), annotated with `isPendingOver48h` alert flag. Uses `{ status: 1, createdAt: 1 }` index.
  - `GET /api/admin/payments/:id/receipt`: Admin presigned view URL for receipts in R2.
  - `POST /api/admin/payments/:id/approve`: Approves payment, immediately unlocks student (`isLocked = false`), advances `nextFeeDueDate` forward by 30 days, sends in-app notification and multilingual receipt approval email.
  - `POST /api/admin/payments/:id/reject`: Rejects receipt. Rejection reason is strictly required (`VALIDATION`). Grace-aware locking: if student is within grace period, student remains unlocked; if past grace period, student is immediately locked. Sends in-app notification and rejection email with reason.
- **Admin Student Management (`server/controllers/admin/studentController.js`):**
  - `GET /api/admin/students`: Paginated search and filtering by text (name, email, phone), level, lock status, account status.
  - `GET /api/admin/students/:id`: Detailed student profile with enrollment and batch info.
  - `PATCH /api/admin/students/:id`: Updates `confirmedLevel`, `classMode`, `monthlyFee` (defaults to `Level.fee` if level is confirmed without explicit fee), `batchId`, `emailVerified`.
  - `PATCH /api/admin/students/:id/lock`: Manual lock toggle (`isLocked: true/false`).
- **Settings Management (`server/controllers/admin/settingController.js`):**
  - `GET /api/admin/settings` & `PUT /api/admin/settings`: View and edit configurable payment methods and grace days (`graceDays`).
- **Centralized Lock Architecture (`server/services/lockService.js` & `server/middleware/checkLock.js`):**
  - Sole authority on lock decisions: student is locked only if `now > nextFeeDueDate + graceDays` AND no pending payment exists AND current cycle fee is not approved.
  - A pending receipt upload suspends locking pending admin review.
  - `checkLock.js` middleware rejects access with `403 LOCKED` (`reason: FEE_OVERDUE` or `ACCOUNT_LOCKED`).
- **In-App Notifications (`server/services/notificationService.js`, `controllers/notificationController.js`, `routes/notificationRoutes.js`):**
  - `GET /api/notifications`: Paginated notifications with `?unread=true` filter.
  - `PATCH /api/notifications/:id/read`: Mark single notification as read.
  - `POST /api/notifications/read-all`: Mark all notifications as read.
- **Scheduled Daily Job (`server/jobs/dailyJob.js`, `graceReminders.js`, `pendingAlerts.js`, `backupCheck.js`, `routes/jobRoutes.js`):**
  - `POST /api/jobs/daily`: Secured with `Authorization: Bearer JOBS_SECRET`. Immediately returns `202 Accepted` and runs tasks asynchronously in background.
  - `graceReminders.js`: Evaluates students due or in grace. Locks students whose grace has expired (unless a pending receipt exists). Sends warning emails once per day (idempotent; skips duplicate sends on the same calendar day via `lastReminderSentAt`).
  - `pendingAlerts.js`: Alerts admins when fee receipts remain pending for longer than 48 hours.
  - `backupCheck.js`: Stub for database backup health check.
- **Multilingual Email Templates (`server/emails/`):**
  - `receiptApprovedEmail.js`: Multilingual (en, ur, ar), RTL support, glossary compliance.
  - `receiptRejectedEmail.js`: Multilingual, includes rejection reason, RTL support.
  - `feeWarningEmail.js`: Multilingual due date and grace period reminder, RTL support.
- **File Validation & Storage (`server/utils/fileCheck.js`, `middleware/uploadFile.js`, `services/r2Service.js`):**
  - Magic byte verification for JPG, PNG, and PDF (blocks executable and spoofed files).
  - Multer memory storage with 5 MB file size limit enforcement.
  - Cloudflare R2 presigned URLs and private file storage with random UUID keys.

---

### 2. Files Created & Extended in M2
- `server/middleware/uploadFile.js`
- `server/middleware/checkLock.js`
- `server/services/lockService.js`
- `server/services/paymentService.js`
- `server/services/voucherService.js`
- `server/services/notificationService.js`
- `server/services/r2Service.js`
- `server/controllers/notificationController.js`
- `server/controllers/student/feeController.js`
- `server/controllers/admin/paymentController.js`
- `server/controllers/admin/settingController.js`
- `server/controllers/admin/studentController.js`
- `server/routes/notificationRoutes.js`
- `server/routes/jobRoutes.js`
- `server/routes/studentRoutes.js`
- `server/routes/adminRoutes.js`
- `server/routes/index.js` (extended to mount student, admin, notification, and job routes)
- `server/validators/studentValidator.js`
- `server/validators/adminValidator.js`
- `server/jobs/dailyJob.js`
- `server/jobs/graceReminders.js`
- `server/jobs/pendingAlerts.js`
- `server/jobs/backupCheck.js`
- `server/emails/receiptApprovedEmail.js`
- `server/emails/receiptRejectedEmail.js`
- `server/emails/feeWarningEmail.js`
- `server/utils/fileCheck.js`
- `server/tests/fees.test.js`

---

### 3. Environment Variables Used
- `JOBS_SECRET`
- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_UPLOADS`
- Existing M1 auth & database variables (`MONGODB_URI`, `JWT_SECRET`, `RESEND_API_KEY`, etc.)

---

### 4. Contract Conformance & Differences
- Full conformance with `API_CONTRACT.md` Sections 3, 5, 6, 8, `STORAGE_SPEC.md`, and `WORKFLOW.md` Sections 3, 5, 7, 8.

---

### 5. Automated Acceptance Test Verification
Command: `npm test` (`node --test tests/*.test.js`) in `server/`  
Result: **22/22 tests pass across 2 suites, 0 failures, 0 skipped, 0 cancelled**

```text
▶ Milestone M1 Acceptance Tests
  ✔ 1. Student login on device B replaces device A session (SESSION_REPLACED); Teacher multi-device allowed
  ✔ 2. Login without OTP fails; Admin/Founder requires TOTP 2FA before cookie is issued
  ✔ 3. Auth cookie has httpOnly, SameSite=Lax, and Secure flags appropriately
  ✔ 4. Admin role cannot access /api/founder/* routes (returns 403 FORBIDDEN)
  ✔ 5. Suspending or deactivating a user invalidates all that user's active sessions immediately
  ✔ 6. Deactivating the last active founder fails (even with parallel requests)
  ✔ 7. Five wrong OTP attempts invalidate code; 60s cooldown; per-email hourly limit
  ✔ 8. Error response format matches specification (code, message, requestId)
  ✔ 9. Register without gender or with requestedLevel: 9 returns VALIDATION error
  ✔ 10. Database indexes are created matching TECHNICAL_STANDARDS.md section 4
  ✔ 11. Starting server with missing env variable fails with a clear message
✔ Milestone M1 Acceptance Tests (11 tests pass)

▶ Milestone M2 Acceptance Tests
  ✔ 1. A student cannot read another student's receipt (403/404)
  ✔ 2. An .exe renamed to .png is rejected with FILE_TYPE_NOT_ALLOWED; a 6 MB file with FILE_TOO_LARGE
  ✔ 3. Two simultaneous voucher requests never get the same voucherNo
  ✔ 4. Reject without reason fails with VALIDATION
  ✔ 5. Reject during grace does not lock; reject after grace locks immediately
  ✔ 6. A student with a pending receipt is NOT locked by the daily job after grace
  ✔ 7. Approve unlocks instantly and moves nextFeeDueDate by 30 days
  ✔ 8. Daily job twice the same day sends one warning email per student
  ✔ 9. Daily job without the correct bearer secret sends nothing
  ✔ 10. Voucher request before email verified -> EMAIL_NOT_VERIFIED; before level confirmed -> LEVEL_NOT_CONFIRMED
  ✔ 11. Admin payments list for the "pending" filter uses the {status, createdAt} index (show explain())
✔ Milestone M2 Acceptance Tests (11 tests pass)

ℹ tests 22
ℹ suites 2
ℹ pass 22
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

---

### 3. Milestone M3: Classes & Zoom Integration

**Status:** ✅ ALL TESTS PASSED (M3 acceptance tests: 9/9)
**Date:** 2026-11-23
**Verified in:** `e:\\web devlopment\\arabic-institute-lms\\server`

#### 1. What was built
- **Classes are Batches (Naming Overrides):** `Batch` + `Attendance` models only. `Class.js` and `AttendanceRecord.js` were removed, including their exports from `server/models/index.js`.
- **Class controller (`server/controllers/teacher/classController.js`)** with real logic for create/list/get, student/teacher join, roster, attendance and leave decisions.
- **Join rules:** student must belong to the batch and pass the fee lock check (`LOCKED`); teacher must be the batch teacher or today's substitute.
- **Privacy:** roster returns student `name` only (no email/phone/whatsapp); `zoomMeetingId` is never returned; `startUrl` only on the teacher join response.
- **Overlap warning:** creating an overlapping batch for the same teacher returns `warnings[]` with code `OVERLAP`.
- **Attendance:** duplicates are blocked by the `Attendance` unique index (`batchId + userId + date`) and surface as `409 CONFLICT`.
- **Leave:** student requests are `pending`; first teacher/admin decision wins, later decisions return `409 CONFLICT`.
- **Errors:** all controller failures use `AppError` codes (`VALIDATION`, `FORBIDDEN`, `LOCKED`, `NOT_FOUND`, `CONFLICT`).

#### 2. Files Created & Extended in M3
- `server/controllers/teacher/classController.js` (implemented)
- `server/controllers/classController.js` (thin re-export to the teacher controller)
- `server/routes/classRoutes.js` (correct controller path + per-route roles)
- `server/routes/index.js` (mounted `/api/classes`)
- `server/models/index.js` (removed `Class` / `AttendanceRecord` exports)
- `server/models/Class.js` (deleted)
- `server/models/AttendanceRecord.js` (deleted)
- `server/tests/classes.test.js` (rewritten against `Batch` + `Attendance`)

#### 3. Routes
- `POST /api/classes` (admin/teacher) — create batch, overlap `warnings[]`
- `GET /api/classes` (authenticated) — own/visible batches
- `GET /api/classes/:id` (authenticated) — batch details
- `POST /api/classes/:id/join` — student `joinUrl` (lock + membership) / teacher `startUrl`
- `GET /api/classes/:id/roster` (admin/teacher) — names only
- `POST /api/classes/:id/attendance` (admin/teacher) — records array or single record; duplicate → `409`
- `POST /api/classes/:id/leave` — student request (pending) or staff decision (`approved`/`rejected`)

#### 4. Environment Variables Used
- No new environment variables were introduced for M3.

#### 5. Automated Acceptance Test Verification
- `node -e "require('./models'); console.log('OK')"` → `OK`
- `node -e "require('./routes/index.js'); console.log('OK')"` → `OK`
- `npm test` → **35 tests, 35 pass, 0 fail**
- M3 suite: **9/9 pass**
  1. Locked student join → 403 `LOCKED`, no URL
  2. Student not in batch cannot join
  3. Non-owner teacher cannot get `start_url`
  4. `start_url`/`zoomMeetingId` not logged or leaked
  5. Overlapping batches return a warning
  6. Roster hides phone/whatsapp/email
  7. Teacher approves leave, Admin retry → 409 `CONFLICT`
  8. Student cannot create `present` attendance
  9. Duplicate batch/student/date attendance → 409 (unique index)

---

### 4. Milestone M4: Learning & Recording Sync (M4a + M4b)

**Status:** ✅ M4b completed (M4a suites + M4b suite passing)
**Date:** 2026-11-23
**Verified in:** `e:\\web devlopment\\arabic-institute-lms\\server`

#### 1. What was built (this step — M4b: Recording Sync)
- **`server/jobs/syncRecordings.js` (created):** batches → Drive folder files → `Recording` create/update.
- **`server/services/driveService.js` (extended):** added list seam — `listBatchFiles(batch)` + `setListImplementation(fn)`.
- **`server/models/Recording.js` (extended):** added `status` field (`ready` | `needs_compression`, default `ready`).
- **`server/jobs/dailyJob.js` (extended):** daily job now calls `syncRecordings`; summary includes `recordings`.

#### 2. Files Created & Extended in M4b
- Created: `server/jobs/syncRecordings.js`
- Extended: `server/services/driveService.js`, `server/models/Recording.js`, `server/jobs/dailyJob.js`, `server/tests/learning.test.js`

#### 3. Environment Variables Used
- No new environment variables were introduced for M4b.

#### 4. Automated Acceptance Test Verification (M4b)
- `node -e "require('./routes/index.js'); console.log('OK')"` → `OK`
- `npm test` → **47 tests, 47 pass, 0 fail**
- M4b suite (`M4b - Recording sync`): **3/3 pass**
  1. Sync creates a Recording from a new Drive file.
  2. Second sync does not duplicate the Recording.
  3. A file taller than 720p gets `needs_compression` and is not visible to students (stream → 404 `NOT_FOUND`).

### 5. Milestone M5a: Founder + Admin + Dashboards (Money & Staff)

**Status:** ✅ M5a COMPLETED (Backend only) — M5a acceptance tests passing
**Date:** 2026-11-23
**Verified in:** `e:\web devlopment\arabic-institute-lms\server`

#### 1. What was built (this step — M5a: Money & Staff / Founder + Admin + dashboards)
- **Founder Payroll (`server/controllers/founder/payrollController.js`):**
  - `POST /api/founder/payroll/generate` with `{ month }` → creates `SalaryRecord` (status `unpaid`, base = teacher `monthlySalary`) per teacher having a salary; duplicate teacher+month → `409 CONFLICT`.
  - `PATCH /api/founder/payroll/:id` → sets `deduction`; `deductionReason` REQUIRED when deduction > 0 (else `400 VALIDATION`); `netAmount = baseAmount - deduction`.
  - `POST /api/founder/payroll/:id/pay` → marks record `paid` (`paidAt`, `paidBy`) + notifies teacher.
- **Founder Staff & Teacher Salary (`server/controllers/founder/staffController.js`, `payrollController.setTeacherSalary`):**
  - `POST /api/founder/staff` → creates admin (X-Reauth).
  - `POST /api/founder/teachers` → creates teacher with `monthlySalary` (X-Reauth).
  - `PATCH /api/founder/teachers/:id/salary` with `{ monthlySalary }` (X-Reauth).
  - `PATCH /api/founder/staff/:id/suspend` (X-Reauth), `DELETE /api/founder/staff/:id` (soft delete via founder protection; last founder can never be removed).
- **Admin Teacher Management (`server/controllers/admin/teacherController.js`):**
  - `GET /api/admin/teachers` (paginated + search), `GET /api/admin/teachers/:id`, `POST /api/admin/teachers`, `PATCH /api/admin/teachers/:id`.
  - Admin sending `monthlySalary` in body → `403 FORBIDDEN`; admin responses never contain salary (via `select('-teacherProfile')`).
- **Dashboards:**
  - Admin 5 cards: new students (last 30 days), pending receipts (+ 48h pendingOver48h), pending leaves (+ 24h), today's classes, new pre-registrations.
  - Founder 4 cards: monthly fee collection (approved vs pending for current month), active users (students + teachers), monthly payroll (paid vs pending for current month), critical alerts (pendingOver48h).
  - Student dashboard (`student/dashboardController.js`) and Teacher dashboard (`teacher/dashboardController.js` – total/today/upcoming/cancelled).

#### 2. Files Created & Extended in M5a
- Created: `server/controllers/founder/dashboardController.js`, `server/controllers/founder/staffController.js`, `server/controllers/founder/payrollController.js`, `server/controllers/admin/dashboardController.js`, `server/controllers/admin/teacherController.js`, `server/controllers/admin/userController.js`, `server/controllers/teacher/dashboardController.js`, `server/controllers/student/dashboardController.js`, `server/routes/founderRoutes.js`, `server/validators/founderValidator.js`, `server/tests/money-and-staff.test.js`.
- Extended: `server/routes/adminRoutes.js`, `server/routes/teacherRoutes.js`, `server/routes/studentRoutes.js`, `server/routes/index.js`, `server/validators/adminValidator.js`.
- Reused (already conformant): `server/controllers/teacher/salaryController.js` (teacher sees only own SalaryRecord + slip).

#### 3. Environment Variables Used
- No new environment variables were introduced for M5a.

#### 4. Automated Acceptance Test Verification (M5a)
- `node -e "require('./routes/index.js'); console.log('OK')"` → `OK`
- Full suite (`node --test tests/...`) → **55 tests, 55 pass, 0 fail** (10 suites).
- New suite `M5a - Money and staff` → **8/8 pass**:
  1. Admin GET /api/admin/teachers: no monthlySalary in JSON.
  2. Admin POST teacher with monthlySalary → 403 FORBIDDEN.
  3. Founder sets teacher salary without X-Reauth → 403 REAUTH_REQUIRED.
  4. Teacher cannot read another teacher's SalaryRecord.
  5. Deactivated admin session stops working on next request; past approvals remain.
  6. SalaryRecord (teacherId, month) cannot be created twice.
  7. Founder dashboard numbers equal a hand-calculated example from test data.
  8. Founder updates salary deduction (reason required) and marks the record paid.

#### 5. Contract Conformance & Differences
- Founder routes mounted `requireAuth + requireRole(FOUNDER)`; Admin routes `requireAuth + requireRole(ADMIN)` (founder allowed via hierarchy).
- All mutations guarded with `requireReauth` where X-Reauth is specified (staff create/suspend/delete, teacher salary set).
- Fixed error format via AppError (`FORBIDDEN`, `REAUTH_REQUIRED`, `VALIDATION`, `CONFLICT`, `NOT_FOUND`, `ACCOUNT_SUSPENDED`) through errorHandler.

---

### 5. Milestone M5b: Public-site backend (part of M5 – public backend)

**Status:** ✅ M5b COMPLETED (Backend only) — M5b acceptance tests passing
**Date:** 2026-11-23
**Verified in:** `e:\web devlopment\arabic-institute-lms\server`

#### 1. What was built (this step — M5b: Public-site backend)
- **Public GET (`server/controllers/publicController.js` + `server/routes/publicRoutes.js`, mounted on `/api/public` in `server/routes/index.js`):**
  - `GET /api/public/courses` → published levels + syllabus.
  - `GET /api/public/lectures/samples` → public sample lectures (YouTube).
  - `GET /api/public/team` → visible `TeamMember` sorted by order.
  - `GET /api/public/reviews` → `isApprovedForSite: true` reviews only.
  - `GET /api/public/upcoming-batch` → active `UpcomingBatch` + `startDate`, else `null`.
- **Public POST:**
  - `POST /api/public/pre-register` → Turnstile + `publicLimiter` (10/min per IP) + zod validation; creates `AdmissionInquiry` (status `new`; batchId null when empty — works with no active batch).
  - `POST /api/public/contact` → Turnstile + rate limit + validation; creates `ContactMessage` (phone stripped from public response).
- **Admin CRUD (public content):** `UpcomingBatch` (list/get/create/update/delete), `AdmissionInquiry` status (new|contacted|enrolled|dropped), `TeamMember` (list/get/create/update/delete), `Review` approve/hide, `ContactMessage` read/unread.

#### 2. Files Created & Extended in M5b
- Created: `server/controllers/publicController.js`, `server/routes/publicRoutes.js`, `server/controllers/admin/upcomingBatchController.js`, `server/controllers/admin/admissionInquiryController.js`, `server/controllers/admin/teamController.js`, `server/controllers/admin/reviewController.js`, `server/controllers/admin/contactMessageController.js`, `server/tests/public-site.test.js`.
- Extended: `server/routes/index.js` (public mount), `server/routes/adminRoutes.js` (public content admin), `server/validators/adminValidator.js` (public inputs + turnstileToken), `server/middleware/rateLimiter.js` (publicLimiter).

#### 3. M5b Automated Verification
- `node -e "require('./routes/index.js'); console.log('OK')"` → `OK`
- Full suite → **59 tests, 59 pass, 0 fail** (11 suites).
- New suite `M5b - Public site backend` → **4/4 pass**:
  1. Public POST without a valid Turnstile token fails; the 11th request in a minute returns RATE_LIMITED.
  2. An unapproved Review never appears in the public list.
  3. Public responses contain no phone number, no internal ids of staff and no admin-only fields.
  4. Admission inquiry with no active batch is accepted.

#### 4. Final status
- **M5b (Public-site backend) complete aur passing hai.**
- `docs/PROGRESS.md` mein M5b ki report lik di gayi hai.

---

### 6. Remaining Milestones

- **M4:** Learning (Syllabus, books download, assignments submission/grading, progress tracking, Drive recording stream with watermark).
- **M5:** Admin & Founder Operations (Dashboards, staff accounts management, teacher payroll generation, deduction, mark paid) — **M5a + M5b COMPLETED (backend)**; **M6 / M7:** Frontend portals & public website.
- **M8:** Production ops, automated backups, restore procedures.

- **M3:** Classes & Zoom (Levels, batches, Zoom S2S OAuth, Join Class, roster, attendance, leaves, substitute teachers).
- **M4:** Learning (Syllabus, books download, assignments submission/grading, progress tracking, Drive recording stream with watermark).
- **M5:** Admin & Founder Operations (Dashboards, staff accounts management, teacher payroll generation, deduction, mark paid) — **M5a + M5b COMPLETED (backend)**; **M6 / M7:** Frontend portals & public website.
- **M8:** Production ops, automated backups, restore procedures.
