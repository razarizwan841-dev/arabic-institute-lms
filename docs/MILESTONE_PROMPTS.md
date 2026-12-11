# Milestone Prompts v2 (AI tool ko dene ke liye)

Ye file `PROJECT_STRUCTURE.md` (folder tree) aur `TECHNICAL_STANDARDS.md` (code ke usool, glossary, indexes, error format, .env) ke mutabiq hai.

## Kaise istemal karein

1. **Har milestone alag chat mein.** Naye chat mein pehle **MASTER PROMPT** paste karein, phir us milestone ka prompt.
2. **Har chat mein ye docs attach karein (hamesha):** `TECHNICAL_STANDARDS.md`, `PROJECT_STRUCTURE.md`, `API_CONTRACT.md`, `WORKFLOW.md`, `PROJECT_SPEC.md`. UI kaam (M6, M7) mein `UI_DECISIONS.md` bhi.
   Aur: pichle milestones ka **bana hua code** + `PROGRESS.md` (neeche dekhein).
3. **Purani files mein purane naam hain** (`API_CONTRACT.md`, `WORKFLOW.md`, `ERD.md`, `server/models/*.js`). Un par **MASTER PROMPT ki "Naming Overrides" table** chalti hai: naye glossary ke naam jeette hain. `server/models/*.js` ko sirf **reference** ke tor par dein; **M1 unhein naye naamon se dobara likhta hai**.
4. Milestone tab "done" jab uske **Acceptance tests** khud chala kar pass ho jayein. Phir agla.
5. Har milestone ke baad AI se kahein: **"`docs/PROGRESS.md` mein ye milestone likho: kya bana, kaun si files, naye env variables, contract se kya farq, kya baqi/uncertain."** Agle chat mein ye file attach karein.
6. Tarteeb: **M1 -> M2 -> M3 -> M4 -> M5 (backend)**, phir **M6 -> M7 (frontend)**, phir **M8 (ops)**.
7. Do milestone bade hain, unhein 2-3 chat mein baantna behtar hai: **M5** (M5a + M5b) aur **M7** (M7a, M7b, M7c). Neeche likha hai.

Tree mein 3 chhoti cheezein jo maine is file mein jodi hain (agar tree mein na hon to AI bana de): `server/seed/seedLevels.js`, `server/seed/syncIndexes.js`, `scripts/checkI18n.js`.

---

## MASTER PROMPT (har naye chat mein sab se pehle)

```
You are a senior MERN engineer helping me build a Learning Management System (LMS) + public website for an
Arabic institute in Karachi. The attached documents are the source of truth:
TECHNICAL_STANDARDS.md, PROJECT_STRUCTURE.md, API_CONTRACT.md, WORKFLOW.md, PROJECT_SPEC.md (plus PROGRESS.md
and the code built so far).

HARD RULES
1. Build ONLY what the current milestone asks, and ONLY in the files and folders listed for it. Create files at
   the exact paths from PROJECT_STRUCTURE.md. Do not build Phase 2 (Quran, Recorded courses, payment gateway,
   WhatsApp API, Zoom webhooks, quizzes, Enrollment, multi-currency).
2. Follow API_CONTRACT.md for paths, roles and behaviour. If something is missing or unclear, STOP and ask me.
   Do not invent endpoints or fields.
3. Stack: Node + Express + MongoDB (Mongoose, CommonJS) on the server; React (JSX, Vite, react-router, plain CSS)
   on the client. No TypeScript, no CSS frameworks.
4. CODE STYLE IS A HARD RULE (TECHNICAL_STANDARDS.md section 1): plain, simple, human-readable JavaScript.
   Full descriptive names from the glossary (student, batch, level, monthlyFee). No clever tricks, no nested
   ternaries, no one-letter variables, small functions, early returns, async/await only, route -> controller ->
   service -> model, constants in constants.js, comments only to explain WHY in simple English.
5. GLOSSARY: use the fixed words from TECHNICAL_STANDARDS.md section 2 for every name and every UI text.
   No UI text hardcoded in components: every text comes from a glossary/i18n key (en, ur, ar).
   Student-facing UI never says "Batch".
6. DATABASE: every filter/sort query must be covered by the indexes in TECHNICAL_STANDARDS.md section 4.
   Status/enum values are lowercase snake_case. Use .lean() and .select() for reads, paginate every list.
7. ERRORS/RESPONSES: every error uses the fixed format and codes in TECHNICAL_STANDARDS.md section 3 and is
   thrown as AppError and answered ONLY by errorHandler.js. Success responses are { data, meta? }.
8. SECURITY: httpOnly+Secure+SameSite=Lax cookie, role middleware on EVERY route, strict CORS, no data change via
   GET, input validation on every route, rate limiting on public/auth routes, never trust IDs from the client
   for identity, private files via short-lived signed URLs only, never return driveFileId, zoomMeetingId or
   salary to roles that must not see them. Secrets only from .env (TECHNICAL_STANDARDS.md section 6).
   Uploads: STORAGE_SPEC.md ke mutabiq (section 1a security ka khas dhyan). Public tasveer Cloudinary (signed, browser se direct). Private file R2 (presigned, browser se direct). Server par file nahi guzarti.
9. Existing frontend code: change NOTHING beyond what the task asks. Keep existing logic, routing and i18n.
   Every .jsx has its own .css next to it, every class prefixed with the page/component name.
10. OUTPUT: give me COMPLETE files (full code, copy-paste ready), never partial snippets. First list every
    file you created or changed with its full path, then the code, file by file.
11. After the code give: (a) how to run it, (b) env vars needed, (c) a short manual test list, (d) what you did
    NOT do or are unsure about. Do not claim something works unless you ran it.
12. UI: the UI decisions in this file (section "UI FAISLE") are final. Do not make new UI decisions; if something is unclear, ask me.

NAMING OVERRIDES (older documents use old names; these win)
| Old name in docs/models                         | Use this                                              |
| Course collection (8 docs, level field)         | Level (number, category, fee, syllabus). "Course" is only the constant 'arabic' |
| levelGroup / Basic-Intermediate-Advanced group  | Level.category: basic | intermediate | advanced          |
| BatchClass, classId                             | Batch, batchId                                        |
| /student/classes/:id/join (id = batch)          | /student/batches/:batchId/join (same for teacher)     |
| PreRegistration, "Pre-Register"                 | AdmissionInquiry, "Admission Inquiry"                 |
| ReviewInquiry                                   | Review + ContactMessage (two collections)             |
| Lecture (type sample/recording)                 | SampleLecture + Recording (two collections)           |
| 'Pending','Approved','Rejected','Present','Paid'| pending, approved, rejected, present, paid (lowercase)|
| classMode '1-on-1'                              | 'one_to_one' (and 'group')                            |
| User.isActive                                   | User.accountStatus: active | suspended | deactivated      |
| SalaryRecord status Pending                     | unpaid | paid                                         |
| Success shape { items, page, limit, total }     | { data: [...], meta: { page, limit, total } }         |
| Error shape                                     | as in TECHNICAL_STANDARDS.md section 3 (adds details, requestId) |
```

---

## UI FAISLE (final, M6 aur M7 par lagu)

Ye list sirf wo faisle hain jo aap ne chune. CSS ka kaam in ke baad shuru hoga.

## 1. Basic usool

- Mobile-first (pehle 360px mobile, phir tablet 768px+, phir laptop 1024px+).
- Mobile 80-90%, laptop 10-20% ke hisaab se design; ek hi code sab device par.
- Tez khulna sab se pehli tarjeeh. Blur, blobs aur animation mobile par kam.
- Jo lafz glossary mein hai wohi UI mein.

## 2. Portal ka mobile navigation

- Neeche bar 4 buttons + "More":
  - Student: Dashboard · My Classes · Assignments · Recordings (Fees More mein; locked/fee due par red dot aur banner)
  - Teacher: Dashboard · Classes · Attendance · Assignments
  - Admin: Dashboard · Payments · Students · Leaves
  - Founder: Dashboard · Payroll · Staff Accounts · Settings
- Notification ghanti header mein. Har inner page par ← back button.
- Hardware back: portal ke andar pichle page par; dashboard par "dobara dabayein".
- Laptop: left sidebar, khula (naam + icons), collapse ho sakta hai, state yaad rahe.

## 3. Public website

- Mobile header: logo (sirf icon) · Admission Now · hamburger. Drawer ke upar Language.
- Neeche sirf floating WhatsApp (923702062229, prefilled message).
- Search: mobile par header mein icon, tap par poori chaudai; laptop par navbar mein bar.
- Home (mobile): Header → Hero (text + 2 buttons, chhoti WebP) → Upcoming Batch → Courses (3 cards, stack) → Levels (tabs Basic/Intermediate/Advanced, 2-3 cards) → Sample Lectures (thumbnail par tap, same page par YouTube) → Team (2 columns, Founder pehle aur bara) → Student Success (pehle 3 reviews + "aur dikhayein") → Footer (phone, WhatsApp, address + Maps, timings, social icons chhote).
- Home (laptop): wahi tarteeb; Hero aur Courses side-by-side; baqi grids; koi sidebar nahi.

## 4. Sign-up aur forms

- Sign-up 3 kadam (OTP ke saath): (1) email, phir 6-khane wala code (2) naam, phone, country (timezone khud) (3) level, class mode, gender. Progress indicator.
- Har field ke neeche galti (glossary lafz), field chhodte hi check; submit par pehli galti tak scroll.
- Sahi keyboards (number, email). Autofill chalne do. Captcha aisa jo paheli na de.
- Sab buttons aur links kam az kam 48px.

## 5. Class aur recordings

- Join Class: 15 minute pehle se class khatam hone tak enabled; pehle disabled + countdown (student ke timezone mein). Neeche "Zoom install karein / browser mein join karein".
- Locked student: Join ki jagah "Fee jama karein".
- Recording player: play/pause, seek, fullscreen (landscape), speed 0.75x-1.5x, jahan chhoda wahin se, "WiFi par dekhein" note (MB ke saath), halka naam+email watermark (fullscreen mein bhi), download nahi.
- Recording: 720p aur 1 GB se zyada wali students ko nahi dikhegi (needs_compression), teacher aur Admin ko khabar.

## 6. Fees, receipts, vouchers

- Receipt upload: phone par tasveer chhoti (~1600px, ~80%), server ki 5 MB hadd waisi; do buttons (camera, gallery); preview ("rakam aur transaction ID saaf hai?"); progress bar + Cancel; PDF bhi.
- Fee Voucher: screenshot-friendly roshan card, Copy buttons (voucher number, account, rakam), Share (phone share menu, text glossary ke lafz mein). Print sirf laptop par.
- Salary slip: wahi tarteeb.

## 7. Admin aur Founder

- Mobile par lists = cards (tap par tafseel). Laptop par tables (sorting ke saath).
- Teacher Attendance: har student ki line par teen bade buttons (حاضر / غیر حاضر / چھٹی), Save hamesha nazar aaye.
- Payments: card par tap = poori screen receipt (zoom), neeche Approve/Reject (reject par wajah).
- Filters: mobile par bottom sheet; search bar hamesha upar.
- Dashboard cards khud link hain (koi alag quick buttons nahi).
- Security tab in Settings: Active Devices, 2FA (TOTP) setup, recovery codes.
- Delete aur deactivate par "pakka hai?" dialog; Approve par nahi.
- Pull-to-refresh: mobile par dashboards aur lists par.

## 8. Feedback, loading, errors, offline

- Paigham (toast): neeche bottom bar ke upar, 4 second. Zaroori galti (jaise receipt reject) par center dialog jab tak band na ho.
- Loading: skeleton (layout nahi kudta). Dashboard par pichla cached data pehle.
- Error: saaf paigham + Retry; pichla data neeche dikhta rahe, upar laal patti.
- Offline: upar banner ("internet nahi"), purana data dikhta rahe; net aate hi banner gayab. Naya page offline = chhota paigham.
- Khali halat: chhoti tasveer, chhota paigham, agla qadam ka button.

## 9. Font, rang, animation

- Fonts: English Montserrat (heading) + Inter (body). Arabic: Noto Naskh Arabic (heading aur body). Urdu: heading Noto Nastaliq Urdu; mobile body Noto Naskh Arabic; PC body Noto Nastaliq sirf lambe text par; buttons aur tables Naskh. Jameel Noori aur Amiri nahi. Self-host, woff2, font-display swap, sirf zaroori weights. Arabic mein letter-spacing nahi.
- Rang: Dark = Aurora (base #030712, emerald aur cyan glow). Light = halka sabz-safed. Primary button emerald; gold sirf chhota accent (Founder badge, patli lines).
- Theme: phone/laptop ke system mode se; theme button har page par.
- Animation: slow aur subtle. Mobile par sirf scroll reveal aur tap feedback; hover aur blobs sirf laptop par. prefers-reduced-motion ka lihaz.
- Toast/dialog ki tarah sab animation halki.

## 10. Khule sawal

- Kuch nahi. Sab tay ho gaya.

---

## M1 — Base: setup, shared glossary, 20 models, OTP auth (Resend), sessions, roles, TOTP (admin), seed

**Files to create (backend only)**

```
README.md  .gitignore
shared/glossary.json                       # from TECHNICAL_STANDARDS.md section 2 (en, ur, ar, female forms)
server/package.json  server/.env.example  server/server.js  server/app.js
server/config/        env.js  db.js  cors.js  constants.js
server/models/        index.js + all 20 models (User, Session, Level, Batch, Attendance, Assignment, Progress,
                      Payment, SalaryRecord, Book, SampleLecture, Recording, Notification, UpcomingBatch,
                      AdmissionInquiry, ContactMessage, Review, TeamMember, Setting, Counter)
server/middleware/    requestId.js  requireAuth.js  requireRole.js  requireVerifiedEmail.js  requireReauth.js
                      rateLimiter.js  validate.js  notFound.js  errorHandler.js
server/controllers/   authController.js
server/routes/        index.js  authRoutes.js
server/services/      sessionService.js  otpService.js  totpService.js  mailService.js  turnstileService.js
server/validators/    authValidator.js
server/utils/         AppError.js  asyncHandler.js  pagination.js  dates.js  glossary.js
server/emails/        otpEmail.js
server/seed/          seedFounder.js  seedLevels.js  syncIndexes.js
server/tests/         auth tests
```

**Prompt**

```
Milestone M1 (Base). Create exactly the files listed above. Backend only. Follow API_CONTRACT.md section 1
and WORKFLOW.md sections 0 and 2.

- shared/glossary.json: every term from TECHNICAL_STANDARDS.md section 2 as { "term.teacher": { en, ur, ar,
  ur_female?, ar_female? } }. server/utils/glossary.js reads it (used later for emails).
- config/env.js validates every variable from TECHNICAL_STANDARDS.md section 6 and refuses to start if missing.
  constants.js: roles, status values (lowercase snake_case), graceDays default 3, session lengths, file limits.
- Models: rewrite the attached old models using the Naming Overrides. Add the indexes from section 4 INSIDE each
  model. Production uses autoIndex: false; seed/syncIndexes.js (npm run db:indexes) builds them.
  Level model: number 1-8, category (basic 1-3, intermediate 4-6, advanced 7-8), fee, syllabus.
  seed/seedLevels.js creates the 8 Levels.
- Server skeleton: helmet, CORS (exact origin, credentials), cookie-parser, rate limiting, requestId,
  notFound, errorHandler (fixed error format), AppError, asyncHandler.
- Auth (API_CONTRACT.md section 1 aur AUTH_OTP_SPEC.md, dono zaroor padhein): NO password anywhere.
  Sign-up: request-otp -> verify-otp -> signupToken -> complete (PendingSignup, 30 min).
  Login: request-otp (hamesha wahi jawab) -> verify-otp -> session. Admin/founder: verify-totp.
  Change email (OTP), reauth (OTP + TOTP for admin/founder), sessions list + remote logout, 2fa setup/enable.
- Otp model: hashed code (OTP_SECRET), 10 min TTL, 5 attempts, 60s cooldown, per-email hour/day limits, per-IP limiter.
- Resend cap guard (Counter keys mail-day-YYYY-MM-DD, mail-month-YYYY-MM), 90/day and 2,800/month by default.
  Cap poora ho to `503 EMAIL_QUOTA_REACHED` (thori dair baad koshish). Email bhejne se pehle check hota hai.
- Staff email badalna (AUTH_OTP_SPEC.md section 11): Admin teacher ka, Founder admin ka email badal sakta hai (`PATCH /admin/teachers/:id/email`). Naye email par OTP se tasdeeq zaroori; tasdeeq se pehle purana email chalta hai. Badlne par sessions khatam aur purane email par notification.
- Sessions: Student/Teacher 30 days rolling (SESSION_DAYS_STUDENT); Admin/Founder 15 days rolling (SESSION_DAYS_STAFF). Student: new login revokes older sessions -> SESSION_REPLACED. Suspend/deactivate revokes all.
- Middleware: requireAuth, requireRole (founder > admin), requireVerifiedEmail, requireReauth (X-Reauth).
- Emails: OTP email in preferredLanguage with glossary words; Urdu/Arabic RTL; sender from MAIL_FROM (noreply).
- seedFounder.js: creates the first founder from SEED_FOUNDER_EMAIL env and prints TOTP setup instructions (no password).
- Last-founder protection: atomic database check.

Standards reminder: plain readable code, glossary words, indexes in every model, fixed error format,
no secrets in code.
```

**Acceptance tests (automated: vitest/jest + supertest + mongodb-memory-server)**

1. Student login on device B makes device A's next request return 401 SESSION_REPLACED. Teacher can stay logged in on two devices.
2. Login OTP ke baghair session cookie nahi milti; admin/founder ko TOTP bhi chahiye.
3. Cookie is httpOnly, Secure (production), SameSite=Lax.
4. A role=admin token calling any /api/founder/\* route gets 403 FORBIDDEN.
5. Suspend/deactivate invalidates all that user's sessions at once.
6. Deactivating the last active founder fails even with two parallel requests.
7. Five wrong OTP attempts end that code; 60s cooldown; per-email hourly limit returns OTP_LIMIT_REACHED.
8. **Every error response matches the fixed format** (code, message, requestId; details on VALIDATION). No stack trace when NODE_ENV=production.
9. Register without `gender` or with `requestedLevel: 9` returns VALIDATION.
10. `npm run db:indexes` creates the indexes from TECHNICAL_STANDARDS.md section 4 (test a few: User.email unique, Payment partial unique, Attendance unique).
11. Starting the server with a missing env variable fails with a clear message.

---

## M2 — Fees: voucher, receipt, approve/reject, lock, notifications, emails, student management

**Files to create/extend (backend only)**

```
server/middleware/    uploadFile.js  checkLock.js
server/services/      lockService.js  paymentService.js  voucherService.js  notificationService.js  r2Service.js
server/controllers/   notificationController.js
                      student/feeController.js
                      admin/paymentController.js  admin/settingController.js  admin/studentController.js
server/routes/        notificationRoutes.js  jobRoutes.js  (extend) studentRoutes.js  adminRoutes.js  index.js
server/validators/    studentValidator.js  adminValidator.js
server/jobs/          dailyJob.js  graceReminders.js  pendingAlerts.js  backupCheck.js (stub)
server/emails/        receiptApprovedEmail.js  receiptRejectedEmail.js  feeWarningEmail.js
server/utils/         fileCheck.js
server/tests/         fees tests
```

(`studentRoutes.js` and `adminRoutes.js` are created in this milestone if M1 did not.)

**Prompt**

```
Milestone M2 (Fees). Create/extend exactly the files listed above. Backend only. Follow API_CONTRACT.md
(student fees, admin payments/students/settings, notifications, jobs) and WORKFLOW.md sections 3, 5, 7.

- Admin students (admin/studentController.js): list/search, confirm or change confirmedLevel, classMode,
  monthlyFee (default = Level.fee), manual lock/unlock, mark email verified. (Deactivate comes in M5.)
- Voucher: needs emailVerified AND confirmedLevel, else EMAIL_NOT_VERIFIED / LEVEL_NOT_CONFIRMED.
  voucherNo = FV-YYYY-MM-NNNN from the Counter model with one atomic $inc.
- Receipt upload to Cloudflare R2 (private): magic-bytes check, JPG/PNG/PDF, max 5 MB, random object keys.
  Block if that student already has a pending or approved payment for that month (CONFLICT).
- Approve: isLocked=false, nextFeeDueDate += 30 days, notification + email. Reject: reason REQUIRED;
  if grace (graceDays after nextFeeDueDate) is still running -> no lock; otherwise lock now.
- lockService.js is the ONLY place that decides "locked": now > nextFeeDueDate + graceDays AND no pending
  payment AND not approved. checkLock.js middleware uses it.
- Notification model endpoints (bell, unread, mark read). Emails ONLY for: receipt approved/rejected (with
  reason), fee-due/lock warning (login OTP is in M1). User's preferredLanguage + glossary words, RTL for ur/ar.
- Settings: paymentMethods and graceDays editable by admin.
- POST /api/jobs/daily (Bearer JOBS_SECRET): returns 202 immediately, works in the background, idempotent:
  grace warning emails (lastReminderSentAt, once a day), 48h pending-receipt alert, backup freshness (stub).

Standards reminder: plain readable code, glossary words, indexes (Payment partial uniques, status+createdAt),
fixed error format, paginate lists, .lean() on reads.
```

**Acceptance tests**

1. A student cannot read another student's receipt (403/404).
2. An .exe renamed to .png is rejected with FILE_TYPE_NOT_ALLOWED; a 6 MB file with FILE_TOO_LARGE.
3. Two simultaneous voucher requests never get the same voucherNo.
4. Reject without reason fails with VALIDATION.
5. Reject during grace does not lock; reject after grace locks immediately.
6. A student with a pending receipt is NOT locked by the daily job after grace.
7. Approve unlocks instantly and moves nextFeeDueDate by 30 days.
8. Daily job twice the same day sends one warning email per student.
9. Daily job without the correct bearer secret sends nothing.
10. Voucher request before email verified -> EMAIL_NOT_VERIFIED; before level confirmed -> LEVEL_NOT_CONFIRMED.
11. Admin payments list for the "pending" filter uses the `{status, createdAt}` index (show `explain()`).

---

## M3 — Classes: Levels, batches, Zoom join, roster, attendance, leave

**Files to create/extend (backend only)**

```
server/services/      zoomService.js
server/controllers/   admin/levelController.js  admin/batchController.js  admin/leaveController.js
                      student/classController.js  student/attendanceController.js
                      teacher/classController.js  teacher/attendanceController.js  teacher/leaveController.js
server/routes/        (extend) studentRoutes.js  teacherRoutes.js  adminRoutes.js  index.js
server/validators/    (extend) studentValidator.js  adminValidator.js  teacherValidator.js
server/jobs/          (extend) pendingAlerts.js  (24h pending leave alert)
server/tests/         classes tests
```

**Prompt**

```
Milestone M3 (Classes). Create/extend exactly the files listed above. Backend only. Follow API_CONTRACT.md
(admin levels/batches/leaves, student classes/attendance/leaves, teacher classes/roster/attendance/leaves)
with the Naming Overrides (batches, batchId) and WORKFLOW.md sections 3-5.

- Levels (admin/levelController.js): edit fee, syllabus (chapters > lessons), publish on/off. Level and
  Category words follow the glossary.
- Batches (admin/batchController.js): create/edit with levelId, teacherId, classMode (one_to_one | group),
  students, schedule (UTC), zoomMeetingId (select:false, never in a response). Enroll = add a student to a
  batch. Overlap check returns warnings[] (one Zoom account = one class at a time). cancel date, substitute teacher.
- zoomService.js: Zoom Server-to-Server OAuth, cache the token, fetch the meeting by ID.
  Student join: lock check + student in the batch -> join_url. Teacher join: only that batch's teacher (or the
  substitute on that date), inside a time window -> start_url. Log every start_url issuance (who/when),
  never log the URL. Student-facing responses never use the word "batch" in text fields.
- Attendance: teacher marks present/absent/leave per date from the roster; joinClickAt only a hint.
  A student can never create a "present" record.
- Student leave: attendance(leave, leaveStatus pending) -> notify teacher and admin. Teacher is primary
  approver, Admin backup; first decision wins (CONFLICT afterwards; admin override needs X-Reauth + reason).
  Teacher leave goes to Admin.
- Daily job: add the 24h pending-leave alert for Admin.

Standards reminder: plain readable code, glossary words (Batch, Class, Level, Category), indexes
(Batch teacherId/students/levelId, Attendance unique batchId+userId+date), fixed error format.
```

**Acceptance tests**

1. A locked student calling join gets 403 LOCKED and never receives a URL.
2. A student not in the batch cannot join it.
3. A teacher who is not the batch's teacher/substitute cannot get start_url.
4. start_url and zoomMeetingId appear in no log and no other response.
5. Two overlapping batches return a warning.
6. Teacher responses contain no student phone/whatsapp/email.
7. Teacher approves a leave, then Admin tries -> CONFLICT (unless override with X-Reauth + reason).
8. A student cannot create an attendance record with status present.
9. Creating a second attendance record for the same batch/student/date fails (unique index).

---

## M4 — Learning: assignments, progress, books, recordings, sample lectures

**Files to create/extend (backend only)**

```
server/services/      driveService.js
server/controllers/   student/courseController.js  student/assignmentController.js  student/recordingController.js
                      teacher/progressController.js  teacher/assignmentController.js
                      admin/bookController.js  admin/sampleLectureController.js  admin/recordingController.js
server/routes/        (extend) studentRoutes.js  teacherRoutes.js  adminRoutes.js
server/validators/    (extend) studentValidator.js  teacherValidator.js  adminValidator.js
server/jobs/          syncRecordings.js  (and call it from dailyJob.js)
server/tests/         learning tests
```

**Prompt**

```
Milestone M4 (Learning). Create/extend exactly the files listed above. Backend only. Follow API_CONTRACT.md
(teacher/student assignments, teacher progress, student courses and books, admin books/lectures,
student recordings + stream) with the Naming Overrides (SampleLecture and Recording are separate) and
WORKFLOW.md sections 3-5.

- Assignments: teacher creates for a student or a batch; each student submits their own submission
  (text/PDF/image to R2, max 5 MB); teacher approves with feedback; after approved the student cannot update.
- Progress: Level.syllabus + Progress. Teacher marks a lesson completed for one student or the whole batch
  (bulk, idempotent). Progress % = completed / total lessons, computed on read.
- Books: admin-only upload (max 25 MB), isPublic flag; student download via signed URL, only for their Level or public.
- SampleLecture: public YouTube URL, admin managed. Recording: Google Drive Service Account, one folder per
  batch; syncRecordings.js (daily job + admin "Sync Recordings") creates Recording documents
  (driveFileId select:false).
- Recording stream: GET /api/student/lectures/:id/stream -> session OK + lock check + the recording
  belongs to the student's batch -> stream from Drive with HTTP Range support (206). The Drive ID/URL must
  never reach the browser. (Watermark with name + email is drawn by the client in M7.)

Standards reminder: plain readable code, glossary words (Assignment, Submission, Progress, Recording,
Sample Lecture), indexes (Recording batchId+classDate, Progress unique), fixed error format, paginate.
```

**Acceptance tests**

1. No API response anywhere contains driveFileId.
2. A locked student cannot stream (403 LOCKED); an unlocked student gets 206 for a Range request.
3. A student cannot stream a recording of another batch.
4. Assignment upload enforces type + 5 MB; a student cannot see another student's submission.
5. Bulk "complete lesson for batch" updates every student's Progress exactly once (idempotent).
6. A student cannot download a book of another Level unless isPublic.
7. SampleLecture is readable without login; Recording is never readable without login.

---

## M5 — Money, staff, dashboards, public-site backend

Ye milestone bada hai. **Do chat mein chalayein: M5a (founder/admin/dashboards) aur M5b (public-site backend).**

**M5a files to create/extend (backend only)**

```
server/controllers/   founder/dashboardController.js  founder/staffController.js  founder/payrollController.js
                      admin/dashboardController.js  admin/teacherController.js
                      teacher/dashboardController.js  teacher/salaryController.js
                      student/dashboardController.js
server/routes/        founderRoutes.js  (extend) adminRoutes.js  teacherRoutes.js  studentRoutes.js  index.js
server/validators/    founderValidator.js  (extend) adminValidator.js
server/tests/         money-and-staff tests
```

**M5b files to create/extend (backend only)**

```
server/controllers/   publicController.js
                      admin/upcomingBatchController.js  admin/admissionInquiryController.js
                      admin/teamController.js  admin/reviewController.js  admin/contactMessageController.js
server/routes/        publicRoutes.js  (extend) adminRoutes.js  index.js
server/validators/    (extend) adminValidator.js  + public inputs
server/tests/         public-site tests
```

**M5a prompt**

```
Milestone M5a (Founder + Admin + dashboards). Create/extend exactly the M5a files. Backend only.
Follow API_CONTRACT.md sections 6-7 and WORKFLOW.md sections 5-6.

- SalaryRecord: founder generates a month, edits deduction (reason required when deduction > 0), marks paid.
  Status values: unpaid | paid. Teacher sees only their own records + printable slip data.
- monthlySalary is select:false. Admin can create/edit teachers but any salary field in the body -> FORBIDDEN.
  Admin responses never include salary. Founder sets salary via POST /founder/teachers and
  PATCH /founder/teachers/:id/salary (X-Reauth required).
- Staff accounts: founder creates/suspends/deletes admins (X-Reauth). accountStatus active|suspended|deactivated,
  soft delete, sessions revoked at once, operational data untouched. Admin can deactivate their own account (X-Reauth).
  PATCH /admin/users/:id/deactivate for students/teachers. Last founder can never be removed.
- Dashboards: Admin 5 cards and Founder 4 cards exactly as in WORKFLOW.md (pending amount = sum of pending
  receipts). Student and Teacher dashboards per WORKFLOW.md.
- Active Devices (auth/sessions) available to founder and admin.

Standards reminder: plain readable code, glossary words, indexes (SalaryRecord unique teacherId+month),
fixed error format, counts via countDocuments on indexed fields.
```

**M5a acceptance tests**

1. Admin GET /api/admin/teachers: no monthlySalary anywhere in the JSON.
2. Admin POST teacher with monthlySalary -> 403 FORBIDDEN.
3. Setting salary without X-Reauth -> 403 REAUTH_REQUIRED.
4. A teacher cannot read another teacher's SalaryRecord.
5. A deactivated admin's session stops working on the very next request; their past approvals remain.
6. SalaryRecord (teacherId, month) cannot be created twice.
7. Founder dashboard numbers equal a hand-calculated example from test data.

**M5b prompt**

```
Milestone M5b (Public-site backend). Create/extend exactly the M5b files. Backend only.
Follow API_CONTRACT.md section 2 (public) and the admin routes for the public content, with the Naming
Overrides (AdmissionInquiry, ContactMessage, Review).

- Public GET: levels (published, with category), sample lectures, team (visible, by order), approved reviews,
  active upcoming batch.
- Public POST: admission-inquiries and contact-messages: Turnstile + rate limit, validation, phone visible only
  to admin/founder. Admission inquiry works with no active batch (batchId empty).
- Admin CRUD: UpcomingBatch (title, level, startDate, isActive), AdmissionInquiry status (new, contacted,
  enrolled, dropped), TeamMember (name/role/bio in en, ur, ar; empty ur/ar falls back to en ON THE CLIENT),
  Review approve/hide, ContactMessage read/unread.

Standards reminder: plain readable code, glossary words (Admission Inquiry, Contact Message, Review, Team),
indexes from section 4, fixed error format.
```

**M5b acceptance tests**

1. Public POST without a valid Turnstile token fails; the 11th request in a minute returns RATE_LIMITED.
2. An unapproved Review never appears in the public list.
3. Public responses contain no phone number, no internal IDs of staff and no admin-only fields.
4. Admission inquiry with no active batch is accepted.

---

## M6 — Public website (frontend): Aurora Glass, glossary check, public pages

**Files to create (frontend; each .jsx has its own .css)**

```
scripts/checkI18n.js                                   # npm run check:i18n (hooked into the build)
client/.env.example
client/src/styles/aurora-glass.css                      (already built: use as is)
client/src/hooks/        useReveal.js (built)  useAuth.js  useApi.js  useTranslate.js
client/src/context/      AuthContext.jsx  LanguageContext.jsx (extend existing)  ThemeContext.jsx
client/src/i18n/         index.js   (existing en/ur/ar files kept; glossary merged from shared/glossary.json)
client/src/utils/        formatDate.js  formatMoney.js  normalizeText.js
client/src/services/     api.js  authService.js  publicService.js
client/src/routes/       AppRoutes.jsx  ProtectedRoute.jsx
client/src/layouts/      PublicLayout.jsx + PublicLayout.css
client/src/components/layout/   Navbar  Footer  LanguageSelector  ThemeToggle  SearchBar   (each .jsx + .css)
client/src/components/common/   Button  Modal  Banner  Loader  StatusBadge                  (each .jsx + .css)
client/src/components/forms/    AdmissionInquiryModal.jsx + AdmissionInquiryModal.css
client/src/pages/public/        Home  AboutInstitute  AboutTeam  AboutFounder  StudentSuccess  Courses
                                SampleLectures  Contact  Login  SignUp  OtpInput
                                AdminLogin  NotFound      (each .jsx + .css)
```

**Prompt**

```
Milestone M6 (Public site). Follow the "UI FAISLE" sections 1, 3, 4, 8 and 9 exactly (mobile first). The client already exists (Vite + React JSX). RESTYLE it with
client/src/styles/aurora-glass.css and client/src/hooks/useReveal.js. Do not rewrite existing logic or i18n:
extend them. Create exactly the files listed above, each .jsx with its own .css (classes prefixed with the
page name).

- Sections of Home in order: Hero (3 CTAs), Upcoming Batch banner (countdown) + Admission Inquiry modal,
  Core Programs (3 glass cards: left/up/right reveals), Level roadmap tabs by Category (Basic 1-3,
  Intermediate 4-6, Advanced 7-8), Sample Lectures, Founder + Team, Student Success, Glass Footer
  (Karachi address -> Google Maps, phones, email, timings), floating WhatsApp (wa.me/923702062229 with a
  prefilled message in the active language).
- Navbar: logo, frontend-only search (normalize Arabic/Urdu: strip harakat, unify alef/yeh/kaf/heh forms),
  language EN/UR/AR (RTL), dark/light, Sign Up, Login, Admission Now (opens the Admission Inquiry modal).
  "Book Free Quran Trial" opens WhatsApp (prefilled).
- SignUp: email + OTP code, phir naam, phone, country, timezone, level (1-8), class mode, gender (required).
- Glossary: every text from glossary keys through useTranslate (gender-aware only for Student/Teacher role
  words, never on public pages). Dates "15 Nov 2026" with calendar gregory + latn digits, 12-hour AM/PM,
  money "Rs 12,000" / "12,000 روپے" / "12,000 روبية باكستانية".
- scripts/checkI18n.js: fails the build on a missing en/ur/ar value, hardcoded UI text in a component,
  a term duplicated under two keys, Arabic letters (ي ك ه) in Urdu text or Urdu letters (ی ک ہ) in Arabic
  text, or Roman Urdu.
- Animations slow and subtle, reduced motion respected, lighter blur on mobile (already in the CSS).

Standards reminder: plain readable code, glossary words, no hardcoded text, scoped CSS file per .jsx,
errors from the API shown by code through the error.<CODE> keys.
```

**Acceptance checks**

1. `npm run check:i18n` passes, and fails when you deliberately delete one Urdu value or hardcode a string.
2. Scrolling up and down re-triggers the reveals; with prefers-reduced-motion everything is visible, no motion.
3. RTL: reveals come from the correct side, footer links shift the correct way, nav underline direction is right.
4. Admission Inquiry works with no active batch; Turnstile required; 429 shows the RATE_LIMITED text.
5. Searching "ليول" and "لیول" finds the same result.
6. Lighthouse mobile performance score reported (blur/blobs must not collapse it).
7. No page shows Arabic-Indic digits or a Hijri date.

---

## M7 — Portals (frontend): Student, Teacher, Admin, Founder

Ye milestone bohat bara hai. **Teen chat mein chalayein: M7a (shell + Student), M7b (Teacher), M7c (Admin + Founder).**

**M7a files (shell + Student)**

```
client/src/layouts/      PortalLayout.jsx + PortalLayout.css
client/src/components/layout/   Sidebar  NotificationBell                 (each .jsx + .css)
client/src/components/common/   DataTable  ReauthModal                    (each .jsx + .css)
client/src/components/forms/    FileUpload.jsx + FileUpload.css
client/src/components/video/    RecordingPlayer.jsx + RecordingPlayer.css
client/src/services/     studentService.js
client/src/pages/student/       Dashboard  MyCourse  MyClasses  Attendance  Recordings  Assignments
                                Fees  FeeVoucher  Notifications  Settings   (each .jsx + .css)
```

**M7b files (Teacher)**

```
client/src/services/     teacherService.js
client/src/pages/teacher/       Dashboard  Classes  Roster  Attendance  LeaveRequests  Progress
                                Assignments  Salary  SalarySlip  Notifications  Settings   (each .jsx + .css)
```

**M7c files (Admin + Founder)**

```
client/src/services/     adminService.js  founderService.js
client/src/pages/admin/         Dashboard  Students  Teachers  Batches  Leaves  Payments  Levels  Books
                                SampleLectures  Recordings  UpcomingBatches  AdmissionInquiries  Team
                                Reviews  ContactMessages  Settings   (each .jsx + .css)
client/src/pages/founder/       Dashboard  Payroll  StaffAccounts  Settings   (each .jsx + .css)
```

**Prompt (use for each of M7a, M7b, M7c with its own file list)**

```
Milestone M7 (Portal UIs): <M7a | M7b | M7c>. Follow the "UI FAISLE" sections 2, 5, 6, 7, 8 and 9 exactly. Create exactly the files listed for this part, each .jsx with its
own .css (classes prefixed with the page name). Build against the already-built APIs and the existing
routes/context files. Use the .portal-shell / sidebar / bottom-bar classes from aurora-glass.css
(left sidebar on PC, drawer + bottom bar on mobile).

- Routes: /student/dashboard, /teacher/dashboard, /admin/dashboard (admin + founder), /founder/dashboard.
  No IDs in URLs. ProtectedRoute redirects on role mismatch. 401 SESSION_REPLACED shows a clear message;
  403 LOCKED shows the locked banner and a link to Fees (Join Class and Recordings disabled).
- Every button and behaviour exactly as in WORKFLOW.md sections 3-6. fetch with credentials: 'include'.
- ReauthModal (OTP code, admin/founder ko TOTP bhi) for sensitive actions -> X-Reauth header.
- Print-friendly FeeVoucher and SalarySlip pages. RecordingPlayer draws a faint watermark with the student's
  name + email over the video.
- Student UI never says "Batch" (use Class Schedule / My Classes). Gender-aware role words only for the
  user's own Student/Teacher label.
- All text from glossary keys; statuses via status.* keys; errors via error.<CODE> keys.

Standards reminder: plain readable code, glossary words, no hardcoded text (check:i18n must pass), scoped CSS
per .jsx, fixed API error format handled in services/api.js in one place.
```

**Acceptance checks**

1. Walk through WORKFLOW.md section 7 (fee timeline) end to end in the UI.
2. Locked student: Join Class and Recordings disabled; Dashboard, Attendance, Notifications, Fees work.
3. Teacher UI never shows student contact info; Admin UI never shows salary.
4. Everything usable at 360px width; sidebar becomes a drawer.
5. `npm run check:i18n` and the production build pass.

---

## M8 — Operations: backups, monitoring, deploy

**Files to create/extend**

```
.github/workflows/backup.yml
docs/RESTORE.md
server/jobs/backupCheck.js        (real R2 check, replaces the stub)
server/routes/index.js            (add GET /api/health)
README.md                         (run, env, deploy notes)
```

**Prompt**

```
Milestone M8 (Ops). Create/extend exactly the files listed above.
- backup.yml: daily mongodump -> gpg symmetric encryption (passphrase from the secret) -> upload to the private
  R2 backups bucket; delete backups older than 30 days; failure notification on.
- backupCheck.js: newest backup older than 48h -> email the founder (inside /api/jobs/daily).
- GET /api/health (no auth, no secrets) for monitoring and wake-up pings.
- RESTORE.md: exact restore commands and the monthly restore-test checklist.
- README.md: how to run locally, env variables (TECHNICAL_STANDARDS.md section 6), cron-job.org setup
  (POST, Authorization header, PKT 10:00, plus an earlier wake-up ping), frontend on yourdomain.com and API on
  api.yourdomain.com (same-site cookies), Render cold-start caveat.

Standards reminder: plain readable code, no secrets in files, fixed error format.
```

**Acceptance:** perform one real restore into a throwaway database; show the commands and the result.

---

## Har milestone ke baad aap ka apna checklist

- [ ] Tests khud chalaye, sab pass
- [ ] `docs/PROGRESS.md` update hui aur save ki
- [ ] Koi secret code/git mein nahi; naye env vars `.env.example` mein
- [ ] AI ne jo "assume" kiya wo list dekhi aur theek hai
- [ ] Code simple hai (nested ternary, ajeeb naam, lambe functions to nahi)
- [ ] Naye lafz glossary se hain (`check:i18n` pass, client milestones mein)
- [ ] Auth/role/lock/upload/Zoom/stream wale hisse kisi tajurbakaar se review (khaas kar M1, M2, M3, M4)
