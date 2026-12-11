# API Contract — Phase 1

Base path: `/api`. JSON in/out (uploads `multipart/form-data`). Auth: httpOnly cookie (JWT with `userId`, `role`, `sessionId`). **ID kabhi client se identity ke tor par nahi mani jati.**

## Conventions
- **Error shape:** `{ "error": { "code": "FORBIDDEN", "message": "..." } }`
- **Codes:** `400 VALIDATION`, `401 UNAUTHENTICATED`, `401 SESSION_REPLACED`, `403 FORBIDDEN`, `403 LOCKED` (`reason`: `FEE_OVERDUE` | `ACCOUNT_LOCKED`), `403 EMAIL_NOT_VERIFIED`, `403 LEVEL_NOT_CONFIRMED`, `403 REAUTH_REQUIRED`, `404 NOT_FOUND`, `409 CONFLICT`, `429 RATE_LIMITED`.
- **R2 storage codes:** `413 FILE_TOO_LARGE` (100 MB), `415 FILE_TYPE_NOT_ALLOWED`, `403 STORAGE_BLOCKED` (storage >= 90%), `429 UPLOAD_LIMIT_REACHED` (Class A >= 90%), `429 SIGNED_URL_PAUSED` (Class B >= 90%), `422 FILE_REJECTED` (magic bytes galat).
- **Mutations** sirf `POST/PUT/PATCH/DELETE`. CORS: sirf `CLIENT_ORIGIN` (comma-separated list, exact match, wildcard `*` nahi), `credentials: true`. Rate limit: global `300/15min` har `/api` request + `30/15min` uploads/presign par; cross par `429 RATE_LIMITED`.
- **Role hierarchy:** `founder` bhi har `/api/admin/*` route chala sakta hai. `admin` kabhi `/api/founder/*` nahi.
- **Re-auth (hassas kaam):** `POST /api/auth/reauth/request-otp` + `POST /api/auth/reauth/verify-otp` -> `{reauthToken}` (5 minute). Hassas routes header `X-Reauth: <token>` maangte hain, warna `403 REAUTH_REQUIRED`. (Ye mera design hai; "dobara password/2FA" ka tay shuda rule isi se poora hota hai.)
- **Lock check** (request time): `now > nextFeeDueDate + graceDays` AND koi `Pending` payment nahi AND fee approve nahi -> `LOCKED`.
- **Pagination:** `?page=1&limit=20` -> `{ items, page, limit, total }`.
- **Teacher responses** mein student ka `phone`, `whatsapp`, `email` kabhi nahi. **Admin responses** mein `teacherProfile.monthlySalary` kabhi nahi.
- Files: JPG/PNG/PDF, asli magic-bytes check; student/teacher <= 5 MB, admin books <= 100 MB (`BOOK_MAX_MB`). Files R2 mein private; response mein sirf short-lived signed URL.

## 1. Auth (`/api/auth`) — OTP (password nahi)

Tafseel: `AUTH_OTP_SPEC.md`. Password, forgot/reset password aur change password khatam.

| Method | Path | Role | Kaam |
|---|---|---|---|
| POST | /auth/signup/request-otp | public + Turnstile | `{email}` -> 6-digit code email par. Jawab hamesha ek jaisa (60s cooldown) |
| POST | /auth/signup/verify-otp | public | `{email, code}` -> `{signupToken}` (30 min). Email verified |
| POST | /auth/signup/complete | signupToken | `{signupToken, name, phone, country, timezone, preferredLanguage, requestedLevel, classMode, gender}` -> student banta hai, session. Email pehle se registered -> `ACCOUNT_EXISTS` |
| POST | /auth/login/request-otp | public + Turnstile | `{email}` -> code (jawab hamesha ek jaisa; cooldown aur limits lagu) |
| POST | /auth/login/verify-otp | public | `{email, code}` -> session cookie. Student: purane sessions revoke. Admin/founder: `{twoFactorRequired:true, challengeToken}` |
| POST | /auth/admin/verify-totp | challengeToken | `{challengeToken, code | recoveryCode, rememberDevice}` -> session (admin/founder 15 din rolling) |
| POST | /auth/logout | any | Session revoke |
| GET | /auth/me | any | User, lock/grace state, unread count |
| POST | /auth/change-email/request-otp | student | `{newEmail}` -> naye email par code |
| POST | /auth/change-email/verify-otp | student | `{newEmail, code}` -> email badla; purane sessions revoke |
| POST | /auth/reauth/request-otp | any logged-in | Hassas kaam ke liye code email par (5 min) |
| POST | /auth/reauth/verify-otp | any logged-in | `{code, totpCode?}` -> `reauthToken` (5 min). Admin/founder: `totpCode` lazmi |
| PATCH | /admin/teachers/:id/email | admin, founder | `{newEmail}` -> naye email par OTP; tasdeeq ke baad badla (sessions khatam) |
| GET | /auth/sessions | any | Active Devices |
| DELETE | /auth/sessions/:sessionId | owner | Remote logout |
| POST | /auth/2fa/setup | admin/founder | TOTP secret + QR |
| POST | /auth/2fa/enable | admin/founder | TOTP code verify, recovery codes |

## 2. Public (`/api/public`)
| Method | Path | Kaam |
|---|---|---|
| GET | /public/courses | Published levels + syllabus summary |
| GET | /public/lectures/samples | Sample lectures (YouTube) |
| GET | /public/team | `TeamMember` visible, order se |
| GET | /public/reviews | `isApprovedForSite: true` |
| GET | /public/upcoming-batch | Active batch + `startDate` (nahi ho to `null`) |
| POST | /public/pre-register | Turnstile + rate limit. `{name,phone,email,selectedLevel,batchId?}` |
| POST | /public/contact | Turnstile + rate limit. -> `ReviewInquiry` (Contact) |

## 3. Student (`/api/student`, role `student`)
| Method | Path | Kaam / checks |
|---|---|---|
| GET | /student/dashboard | Progress %, attendance %, pending assignments, agli class (timezone), banner state |
| GET | /student/courses | Level, teacher naam, syllabus + `Progress`, books |
| GET | /student/books | Apni level ki ya public, `status: ready` aur hidden na ho (sirf `id,title,levelId,fileSize,isPublic` — `fileKey` kabhi nahi) |
| GET | /student/books/:id/download | Signed URL (apni course ki ya public), expiry 300s (max 600s). Class B >= 90% -> `429 SIGNED_URL_PAUSED` |
| GET | /student/classes | Aaj/aane wali |
| POST | /student/classes/:id/join | **Lock check** + apni batch -> `{ joinUrl }`. Warna `LOCKED` |
| GET | /student/attendance | Totals + history |
| POST | /student/leaves | `{classId?,date,reason}` -> Attendance(Leave, Pending) + notify teacher/admin |
| GET | /student/lectures | Apni batch ki recordings (`driveFileId` nahi) |
| GET | /student/lectures/:id/stream | **Lock check**, Range stream, `Content-Type` video; watermark frontend par |
| GET | /student/assignments?status= | All/Pending/Submitted/Approved |
| POST | /student/assignments/:id/submit | multipart `text,file`; approve ke baad band |
| GET | /student/fees | `monthlyFee`, dueDate, state, history |
| POST | /student/fees/voucher | `EMAIL_NOT_VERIFIED` / `LEVEL_NOT_CONFIRMED` ke baghair nahi. `voucherNo`, voucher data |
| POST | /student/fees/receipt | multipart `{voucherNo|forMonth,method,transactionId,paidAt,file}`. Us mahine ki Pending/Approved ho to `409` |
| GET | /student/payments/:id/receipt | Signed URL (sirf apni) |
| PATCH | /student/settings | `preferredLanguage, theme, timezone` |

## 4. Teacher (`/api/teacher`, role `teacher`)
| Method | Path | Kaam / checks |
|---|---|---|
| GET | /teacher/dashboard | Total/aaj/upcoming/cancelled |
| GET | /teacher/classes | Apni batches (substitute bhi) |
| GET | /teacher/students?q=&page=&limit= | Apni batches ke students (email/phone kabhi nahi) |
| GET | /teacher/batches?q=&page=&limit= | Apni batches + `studentCount` |
| POST | /teacher/classes/:id/join | Sirf us batch ka teacher (ya aaj ka substitute), waqt ka window -> `{ startUrl }`; har issuance log |
| GET | /teacher/batches/:id/roster | Student naam (contact nahi) |
| GET | /teacher/batches/:id/attendance?date= | Sheet + `joinClickAt` hint |
| PUT | /teacher/batches/:id/attendance | `{date, records:[{studentId,status}]}` |
| GET | /teacher/leaves?status= | Apni batches ke students ki leaves |
| PATCH | /teacher/leaves/:id | `{decision:'Approved'|'Rejected'}`; pehle faisla ho chuka to `409` |
| POST | /teacher/my-leave | Admin ko leave |
| GET | /teacher/my-attendance | Apni hazri |
| POST | /teacher/progress/complete | `{lessonId, studentId | batchId}` (batchId = poori batch) |
| GET | /teacher/students/:id/progress | Report |
| POST | /teacher/assignments | `{title,details,targetType,targetId,dueDate,file?}` |
| GET | /teacher/assignments | Apni |
| GET | /teacher/assignments/:id/submissions | Submissions + signed URLs |
| PATCH | /teacher/assignments/:id/submissions/:studentId | `{status:'Approved', feedback}` |
| GET | /teacher/salary | Sirf apne `SalaryRecord` |
| GET | /teacher/salary/:id/slip | Print-friendly data |

## 5. Shared notifications (`any` authenticated)
`GET /notifications?unread=` · `PATCH /notifications/:id/read` · `POST /notifications/read-all`

## 6. Admin (`/api/admin`, roles `admin`, `founder`)
| Method | Path | Kaam |
|---|---|---|
| GET | /admin/dashboard | 5 cards (New Students, Pending Receipts + 48h, Pending Leaves + 24h, Today's Classes, New Pre-Reg) |
| GET | /admin/students | List/search/filter |
| PATCH | /admin/students/:id | `confirmedLevel, classMode, monthlyFee, batchId` |
| PATCH | /admin/students/:id/lock | `{isLocked}` manual |
| PATCH | /admin/users/:id/deactivate | Soft delete, sessions khatam. Aakhri founder nahi |
| DELETE | /admin/me | Admin khud apna account (soft). Re-auth |
| POST | /admin/teachers | `name,email,phone,specialization,teachingModes` (login OTP se hota hai, password nahi). **`monthlySalary` bheja to `403`** (founder route alag) |
| GET/PATCH | /admin/teachers, /admin/teachers/:id | Salary ke baghair |
| POST/GET/PATCH | /admin/batches, /admin/batches/:id | `courseId,teacherId,students,schedule,zoomMeetingId`; overlap ho to `warnings[]` |
| POST | /admin/batches/:id/cancel | `{date}` -> notify |
| POST | /admin/batches/:id/substitute | `{date,teacherId}` |
| GET | /admin/leaves?role=&status= | Student + teacher leaves |
| PATCH | /admin/leaves/:id | Approve/Reject (pehle faisla ho chuka to `409`; override `X-Reauth` + wajah) |
| GET | /admin/payments?status= | List; 48h+ flag |
| GET | /admin/payments/:id/receipt | Signed URL |
| POST | /admin/payments/:id/approve | `isLocked=false`, `nextFeeDueDate += 30 din`, notify + email |
| POST | /admin/payments/:id/reject | `{reason}` lazmi; grace ke andar lock nahi, baad mein lock; notify + email |
| CRUD | /admin/courses, PUT /admin/courses/:id/syllabus | Levels, chapters, lessons, publish |
| GET | /admin/books?levelId= | List: `id,title,levelId,levelNumber,fileSize,isPublic,isHidden,status` (`fileKey` kabhi nahi) |
| POST | /admin/books/presign | `{levelId,title,isPublic,sizeBytes}` -> gate (storage/Class A) + presigned PUT URL (300s, `application/pdf`). `403 STORAGE_BLOCKED` / `429 UPLOAD_LIMIT_REACHED` / `413 FILE_TOO_LARGE` (100 MB) |
| POST | /admin/books/confirm | `{uploadKey,levelId,title,isPublic}` -> HEAD size/type -> Book create `uploading` -> magic bytes -> `ready` (galat -> `rejected` + R2 delete, `422 FILE_REJECTED`) |
| PATCH | /admin/books/:id/hidden | `{isHidden}` boolean (status se alag chhupana) |
| DELETE | /admin/books/:id | R2 `deleteObject` -> DB delete; gate kabhi nahi (hamesha allowed) |
| POST | /admin/lectures/sample | `{title,videoUrl}` |
| POST | /admin/lectures/sync | Drive folders se recordings sync |
| PATCH | /admin/lectures/:id | Title/batch/visibility |
| CRUD | /admin/upcoming-batches | `title,level,startDate,isActive` |
| GET/PATCH | /admin/pre-registrations(/:id) | Status |
| CRUD | /admin/team | `TeamMember` (en/ur/ar) |
| GET/PATCH | /admin/reviews(/:id) | `isApprovedForSite` |
| GET/PATCH | /admin/inbox(/:id) | Contact messages, `isRead` |
| GET/PUT | /admin/settings | `paymentMethods`, `graceDays` |

## 7. Founder (`/api/founder`, role `founder`)
| Method | Path | Kaam |
|---|---|---|
| GET | /founder/dashboard | 4 cards (Collection, Active Users, Payroll, Critical Alerts) |
| GET | /founder/storage | `{storage, classA, classB(source: cloudflare-verify), cloudflareUrl}` – R2 free-tier usage (80% warning, 90% block) |
| POST | /founder/staff | Naya admin (`X-Reauth`) |
| PATCH | /founder/staff/:id/suspend | `X-Reauth` |
| DELETE | /founder/staff/:id | Soft delete, `X-Reauth`; aakhri founder nahi |
| POST | /founder/teachers | Teacher add + `monthlySalary` (`X-Reauth`) |
| PATCH | /founder/teachers/:id/salary | `X-Reauth` |
| POST | /founder/payroll/generate | `{month}` -> har teacher ka `SalaryRecord` (Pending) |
| GET | /founder/payroll?month= | List |
| PATCH | /founder/payroll/:id | `{deduction, deductionReason}` (reason lazmi jab deduction > 0) |
| POST | /founder/payroll/:id/pay | Paid, notify |

## 8. Jobs
`POST /api/jobs/daily` — header `Authorization: Bearer JOBS_SECRET`. Foran `202`, kaam background mein, idempotent:
1. Grace-warning emails (`lastReminderSentAt`) 2. 48h Pending receipt alert 3. 24h Pending leave alert 4. Recordings sync 5. R2 backup freshness (>48h -> founder email).

## 9. Environment variables
`NODE_ENV, PORT, MONGODB_URI, CLIENT_ORIGIN, COOKIE_DOMAIN, JWT_SECRET, TOTP_ENC_KEY, OTP_SECRET, OTP_TTL_MINUTES, OTP_MAX_ATTEMPTS, OTP_RESEND_COOLDOWN_SECONDS, EMAIL_DAILY_CAP, EMAIL_MONTHLY_CAP, SESSION_DAYS_STUDENT, SESSION_DAYS_STAFF, RESEND_API_KEY, MAIL_FROM, MAIL_REPLY_TO, ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID, ZOOM_CLIENT_SECRET, GOOGLE_SERVICE_ACCOUNT_JSON, DRIVE_ROOT_FOLDER_ID, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_UPLOADS, R2_BUCKET_BACKUPS, R2_FREE_STORAGE_GB, R2_CLASS_A_FREE, R2_CLASS_B_FREE, R2_WARN_PERCENT, R2_BLOCK_PERCENT, BOOK_MAX_MB, TURNSTILE_SECRET, JOBS_SECRET, WHATSAPP_NUMBER, SEED_FOUNDER_EMAIL, SEED_FOUNDER_PASSWORD`
(R2 quota vars ke defaults: `10, 1000000, 10000000, 80, 90, 100`; R2 creds optional – bina creds ke server mock mode mein chalta hai.)
(GitHub Secrets alag: `BACKUP_ENCRYPTION_PASSPHRASE`, `MONGODB_URI`, R2 keys.) Koi secret code ya git mein nahi.

## 10. Jo contract mein jaan-boojh kar nahi
Quran/Recorded endpoints, payment gateway, Zoom webhooks, quizzes, Enrollment — sab Phase 2.

## 11. Uploads (STORAGE_SPEC.md)
| Method | Path | Role | Kaam |
|---|---|---|---|
| POST | /uploads/cloudinary/sign | admin, founder | `{purpose}` -> Cloudinary signed upload (public tasveer) |
| POST | /uploads/presign | student, teacher, admin, founder | `{purpose, mime, sizeBytes}` -> R2 presigned PUT URL (5 min) |
| POST | /uploads/confirm | same | `{key, purpose}` -> HEAD check, background magic-bytes job, status `ready` |
| POST | /admin/books/presign + /confirm | admin, founder | Books ke liye apna flow (R2-S1): presign -> browser PUT -> confirm; multipart route hata diya |
| GET | /student/payments/:id/file-url | student (owner) | presigned GET URL (5 min) |
| GET | /admin/payments/:id/file-url | admin, founder | presigned GET URL (5 min) |
