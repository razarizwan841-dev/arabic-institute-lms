# Technical Standards — Arabic Institute LMS

Ye file AI ke liye "qaanoon" hai. Har milestone ke saath is ko attach karein.
Hissay: 1 Code ke usool · 2 Naming + Glossary · 3 Error aur Success format · 4 Mongoose indexes · 5 Speed ka usool · 6 `.env` · 7 CSS ke usool.

---

## 1. Plain aur parhne mein aasaan code (PERMANENT RULE)

Ye rule har file par hamesha lagta hai. Code aisa ho ke naya banda 1 minute mein samajh jaye.

1. **Saada JavaScript.** Koi "hoshiyari" nahi: lambi chained one-liners, nested ternary (`a ? b : c ? d : e`), reduce ke andar reduce, ajeeb regex ya kam jaanne wale tricks nahi.
2. **Naam poore aur saaf.** `student`, `batch`, `monthlyFee`: glossary wale lafz. `s`, `b`, `tmp`, `data2`, `x` nahi. Ek cheez ka ek hi naam poore project mein.
3. **Chhote functions.** Ek function ek kaam, aam taur par 30-40 lines se kam.
4. **Early return.** Pehle galat halat nipta kar wapas, phir asli kaam (gehre `if` ke andar `if` nahi).
5. **`async/await` hi.** Callbacks ya `.then` ki lambi zanjeer nahi.
6. **Teen tah:** `route -> controller -> service -> model`. Controller sirf: input check, permission, service ko bulao, jawab bhejo. Asli logic service mein.
7. **Magic numbers nahi.** `3`, `30`, `5 * 1024 * 1024` seedha nahi; `constants.js` mein naam ke saath.
8. **Comments sirf "kyun" ke liye,** saade English mein. "Kya" code khud bata de.
9. **Har jagah ek jaisa tarz:** ek hi error class (`AppError`), ek hi response format, ek hi tareeqa tareekh/paise dikhane ka.
10. **Koi UI text code mein seedha nahi.** Sab i18n key se (glossary).
11. **Koi secret code mein nahi.** Sirf `.env`.
12. **Jo kaam nahi maanga wo nahi.** Phase 2 ki cheez, "ayinda kaam aaye ga" wala code nahi.
13. **Maujooda frontend code** wahi badle jo hukum ho. Baqi jon ka ton chhua na jaye.

**AI ke liye ready paragraph (MASTER PROMPT mein jorna hai, Step 3 mein):**
```
Code style is a hard rule: write plain, simple, human-readable JavaScript. Use full descriptive names from the
glossary (student, batch, level, monthlyFee). No clever tricks, no nested ternaries, no one-letter variables,
small functions, early returns, async/await only, route -> controller -> service -> model, constants in
constants.js, comments only to explain WHY in simple English. Never hardcode UI text or secrets.
```

---

## 2. Naming usool + poori Glossary

### Naming
| Cheez | Qaida | Misal |
|---|---|---|
| Server file | camelCase.js | `paymentService.js` |
| React page/component | PascalCase.jsx + usi naam ki .css | `Fees.jsx`, `Fees.css` |
| Hook | useSomething.js | `useReveal.js` |
| Mongoose model | PascalCase, ek (singular) | `Level`, `Batch`, `AdmissionInquiry` |
| Collection | Mongoose khud (plural) | `levels`, `batches` |
| API path | kebab-case, jama | `/api/admission-inquiries` |
| DB/API field | camelCase | `nextFeeDueDate`, `confirmedLevel` |
| DB/API status/enum values | chhote harf snake_case | `pending`, `one_to_one`, `class_cancelled` |
| Error code | BADE_HARF_SNAKE | `SESSION_REPLACED`, `LOCKED` |
| i18n key | `group.name` | `term.teacher`, `status.pending` |
| CSS class (page) | pagenaam-element | `fees-table`, `home-hero` |

### Glossary ke usool
- **Ek lafz = ek key = ek matlab.** Naya lafz pehle glossary mein, phir code mein.
- **Gender:** role ke lafz ki female shakal sirf `Student` aur `Teacher` ke liye (`gender: 'female'`). Public website par masculine. Role ka lafz kisi shakhs ke baare mein seedha nahi likhna: greeting mein naam.
- **Arabic mein akela "تسجيل" kabhi nahi**; hamesha poora jumla.
- **Arabic "دفعة" ka matlab sirf Batch**; paise ke liye "المدفوعات".
- **Urdu "قسم" sirf Category.** Class Mode ke liye "کلاس کا طریقہ".
- **Ank 0-9, Gregorian tareekh ("15 Nov 2026"), 12-ghante AM/PM, sirf PKR.**
- **Urdu mein ی ک ہ, Arabic mein ي ك ه.** Roman Urdu kahin nahi. UI mein Arabic harakat nahi.
- **Status ka lafz UI mein sirf `status.*` key se.**

### Glossary (final)
| Key | English | Urdu | Arabic |
|---|---|---|---|
| **Roles** | | | |
| term.teacher | Teacher | استاد (female: استانی) | مدرّس (female: مدرّسة) |
| term.student | Student | طالب علم (female: طالبہ) | طالب (female: طالبة) |
| term.students | Students | طلبہ | طلاب |
| term.admin | Admin | ایڈمن | مسؤول |
| term.founder | Founder | بانی | المؤسس |
| **Structure** | | | |
| term.course | Course | کورس | دورة |
| term.category | Category | قسم | المرحلة |
| term.level | Level | لیول | مستوى |
| term.syllabus | Syllabus | نصاب | المنهج |
| term.chapter | Chapter | باب | باب |
| term.lesson | Lesson | سبق | درس |
| term.book | Book | کتاب | كتاب |
| **Classes** | | | |
| term.batch | Batch | بیچ | دفعة |
| term.class | Class | کلاس | حصة |
| term.classMode | Class Mode | کلاس کا طریقہ | نوع الحصة |
| mode.one_to_one | One-to-One | انفرادی | حصة فردية |
| mode.group | Group | گروپ | حصة جماعية |
| action.joinClass | Join Class | کلاس جوائن کریں | انضم إلى الحصة |
| term.myClasses | My Classes | میری کلاسیں | حصصي |
| term.classSchedule | Class Schedule | کلاس شیڈول | جدول الحصص |
| term.roster | Roster | طلبہ کی فہرست | قائمة الطلاب |
| term.upcomingBatch | Upcoming Batch | آنے والا بیچ | الدفعة القادمة |
| action.enroll | Enroll (Admin) | بیچ میں شامل کریں | إضافة إلى الدفعة |
| **Attendance** | | | |
| term.attendance | Attendance | حاضری | الحضور |
| attendance.present | Present | حاضر | حاضر |
| attendance.absent | Absent | غیر حاضر | غائب |
| attendance.leave | Leave | چھٹی | إجازة |
| term.leaveRequest | Leave Request | چھٹی کی درخواست | طلب إجازة |
| **Learning** | | | |
| term.assignment | Assignment | اسائنمنٹ | واجب |
| term.submission | Submission | جمع شدہ کام | التسليم |
| term.progress | Progress | پیش رفت | التقدّم |
| term.sampleLecture | Sample Lecture | سیمپل لیکچر | محاضرة تجريبية |
| term.recording | Recording | ریکارڈنگ | تسجيل الحصة |
| **Money** | | | |
| term.fee | Fee | فیس | الرسوم |
| term.monthlyFee | Monthly Fee | ماہانہ فیس | الرسوم الشهرية |
| term.feeVoucher | Fee Voucher | فیس چالان | قسيمة الرسوم |
| term.receipt | Receipt | رسید | إيصال |
| term.payment | Payment | ادائیگی | المدفوعات |
| term.dueDate | Due Date | آخری تاریخ | تاريخ الاستحقاق |
| term.gracePeriod | Grace Period | مہلت | فترة السماح |
| term.salary | Salary | تنخواہ | الراتب |
| term.deduction | Deduction | کٹوتی | الخصم |
| term.payroll | Payroll | تنخواہیں | الرواتب |
| salary.paid | Paid | ادا شدہ | مدفوع |
| salary.unpaid | Unpaid | ادا نہیں ہوئی | غير مدفوع |
| **Status** | | | |
| status.pending | Pending | زیرِ غور | قيد المراجعة |
| status.approved | Approved | منظور | مقبول |
| status.rejected | Rejected | نامنظور | مرفوض |
| account.locked | Locked | لاک | مقيّد |
| account.suspended | Suspended | معطل | موقوف |
| account.deactivated | Deactivated | غیر فعال | معطّل |
| status.active | Active | جاری | نشط |
| status.inactive | Inactive | غیر جاری | غير نشط |
| status.completed | Completed | مکمل | مكتمل |
| status.verified | Verified (email) | تصدیق شدہ | موثّق |
| status.confirmed | Confirmed (level) | کنفرم | مؤكَّد |
| **Entry** | | | |
| action.signUp | Sign Up | اکاؤنٹ بنائیں | إنشاء حساب |
| action.login | Login | لاگ ان | تسجيل الدخول |
| action.logout | Logout | لاگ آؤٹ | تسجيل الخروج |
| action.admissionNow | Admission Now | داخلہ لیں | سجّل الآن |
| term.admissionInquiry | Admission Inquiry | داخلہ انکوائری | استفسار عن التسجيل |
| **Portal / Menu** | | | |
| term.portal | Portal | پورٹل | بوابة |
| term.dashboard | Dashboard | ڈیش بورڈ | لوحة التحكم |
| term.settings | Settings | سیٹنگز | الإعدادات |
| term.notifications | Notifications | نوٹیفکیشنز | الإشعارات |
| term.studentSuccess | Student Success | طلبہ کی کامیابیاں | قصص نجاح الطلاب |
| term.review | Review | رائے | تقييم |
| term.team | Team | ٹیم | الفريق |
| term.contactUs | Contact Us | رابطہ کریں | اتصل بنا |
| menu.home | Home | ہوم | الرئيسية |
| menu.aboutUs | About Us | ہمارے بارے میں | من نحن |
| menu.institute | Institute | ادارہ | المعهد |
| menu.courses | Courses | کورسز | الدورات |
| menu.sampleLectures | Sample Lectures | سیمپل لیکچرز | محاضرات تجريبية |
| term.search | Search | تلاش | بحث |
| term.language | Language | زبان | اللغة |
| term.darkMode | Dark mode | ڈارک موڈ | الوضع الداكن |
| term.lightMode | Light mode | لائٹ موڈ | الوضع الفاتح |

Format: `Rs 12,000` / `12,000 روپے` / `12,000 روبية باكستانية`. Tareekh: `15 Nov 2026` / `15 نومبر 2026` / `15 نوفمبر 2026`. Waqt: `6:30 PM`.
⚠️ Arabic aur Urdu lafz kisi maahir se confirm karwa lein.

Abhi glossary mein nahi (tay hona baqi): Contact Message (Admin inbox) ka naam, Admission Inquiries ki list ka header.

---

## 3. Error aur Success ka format (har response ek jaisa)

**Kamyabi:**
```json
{ "data": { }, "meta": { "page": 1, "limit": 20, "total": 134 } }
```
`meta` sirf list wale jawab mein. Khali list: `{ "data": [], "meta": {...} }`.

**Error (fixed, hamesha yehi):**
```json
{
  "error": {
    "code": "VALIDATION",
    "message": "Email is not valid",
    "details": [ { "field": "email", "message": "Must be a valid email" } ],
    "requestId": "9f3c2a1e"
  }
}
```
- `code`: BADE_HARF (neeche list). Frontend isi se i18n key `error.<CODE>` ka lafz dikhata hai.
- `message`: English, developer ke liye. Production mein user ko seedha nahi dikhta.
- `details`: sirf VALIDATION par; baqi mein `[]` ya gayab.
- `requestId`: har jawab mein, log se milane ke liye.
- **Stack trace kabhi production mein nahi.**

| HTTP | code | Kab |
|---|---|---|
| 400 | `VALIDATION` | Input galat |
| 401 | `UNAUTHENTICATED` | Login nahi / session khatam |
| 401 | `SESSION_REPLACED` | Student doosre device par login |
| 401 | `TWO_FACTOR_REQUIRED` | Admin/Founder ko 2FA code chahiye |
| 403 | `FORBIDDEN` | Role ko ijazat nahi |
| 403 | `LOCKED` | Fee lock (`reason`: `FEE_OVERDUE` / `ACCOUNT_LOCKED`) |
| 403 | `EMAIL_NOT_VERIFIED` | Voucher se pehle |
| 403 | `LEVEL_NOT_CONFIRMED` | Voucher se pehle |
| 403 | `REAUTH_REQUIRED` | Hassas kaam par dobara OTP (admin/founder: + TOTP) |
| 400 | `OTP_INVALID` | Code galat (`attemptsLeft` ke saath) |
| 400 | `OTP_EXPIRED` | Code 10 minute se purana |
| 429 | `OTP_ATTEMPTS_EXCEEDED` | 5 galat koshishen; naya code mangein |
| 429 | `OTP_COOLDOWN` | 60 second ke andar dobara (`retryAfterSeconds`) |
| 429 | `OTP_LIMIT_REACHED` | Is email par ghanta/din ki had |
| 503 | `EMAIL_QUOTA_REACHED` | Free email limit ki hadd; thori dair baad |
| 409 | `ACCOUNT_EXISTS` | Sign-up par email pehle se registered |
| 400 | `SIGNUP_EXPIRED` | 30 minute khatam; dobara shuru karein |
| 403 | `ACCOUNT_SUSPENDED` / `ACCOUNT_DEACTIVATED` | Account ki halat |
| 404 | `NOT_FOUND` | Record nahi |
| 409 | `CONFLICT` | Pehle se faisla/record (jaise duplicate receipt) |
| 413 | `FILE_TOO_LARGE` | Hadd se bari file |
| 415 | `FILE_TYPE_NOT_ALLOWED` | Ghalat file type |
| 429 | `RATE_LIMITED` | Bohat zyada koshishein |
| 500 | `INTERNAL` | Baqi sab (tafseel sirf log mein) |

Qaida: har error `AppError(code, message, status, details?)` se uthta hai, aur sirf `errorHandler.js` jawab banata hai. Controller mein `res.status(...).json({error...})` seedha nahi.

### Rate limits (har IP; limit cross par standard `429 RATE_LIMITED` JSON)

| Limiter | Had | Window | Kahan lagta hai |
|---|---|---|---|
| Global `apiLimiter` | 300 | 15 minute | Har `/api` request (app.js) |
| `authLimiter` | 100 | 15 minute | `/api/auth` ke login/OTP routes |
| `otpIpLimiter` | 20 | 1 hour | OTP request routes (signup/login/email-change) |
| `publicLimiter` | 10 | 1 minute | `/api/public` (pre-register, contact) |
| `uploadLimiter` | 30 | 15 minute | Uploads/presign: `/admin/books/presign`, `/student/fees/receipt`, `/student/assignments/:id/submit` |

- Jawab hamesha `{ "error": { "code": "RATE_LIMITED", ... } }` (errorHandler) + `RateLimit-*` headers.
- Global limiter har `/api` request count karta hai; route wale limiters uske upar alag se count karte hain (double count manzoor).

### CORS
- `CLIENT_ORIGIN` **comma-separated list** (trim + empty hatao), har origin **exact match** se allow hoti hai; wildcard `*` support nahi. List mein na ho to reject (`CORS blocked` error).
- `credentials: true` hamesha; production mein bhi exact match (koi substring/regex nahi).

---

## 4. Mongoose Indexes

Qaida: index model file mein likhein. **Production mein `autoIndex: false`**; indexes `npm run db:indexes` (syncIndexes) se banein, taake server start dheema na ho.

| Model | Indexes |
|---|---|
| **User** | `email` unique · `{ role:1, accountStatus:1 }` · `{ role:1, isLocked:1, nextFeeDueDate:1 }` (lock/warning) · `{ role:1, createdAt:-1 }` (admin list) · `{ confirmedLevel:1 }` |
| **Session** | `sessionId` unique · `{ userId:1, revokedAt:1 }` · TTL: `revokedAt` par 90 din baad khud delete |
| **Level** | `number` unique · `{ category:1, number:1 }` |
| **Batch** | `{ teacherId:1, status:1 }` · `{ students:1 }` · `{ levelId:1, status:1 }` · `{ status:1, 'schedule.daysOfWeek':1 }` |
| **Attendance** | unique `{ batchId:1, userId:1, date:1 }` · `{ userId:1, date:-1 }` · `{ leaveStatus:1, createdAt:1 }` (24h Pending leaves) |
| **Assignment** | `{ teacherId:1, createdAt:-1 }` · `{ targetType:1, targetId:1 }` · `{ 'submissions.studentId':1 }` |
| **Progress** | unique `{ studentId:1, levelId:1 }` |
| **Payment** | `voucherNo` unique sparse · `{ studentId:1, createdAt:-1 }` · `{ status:1, createdAt:1 }` (48h Pending) · unique partial `{ studentId, type, forMonth }` jahan `status:'pending'` · unique partial isi par jahan `status:'approved'` |
| **SalaryRecord** | unique `{ teacherId:1, month:1 }` · `{ month:1, status:1 }` |
| **Book** | `{ levelId:1 }` · `{ status:1, isHidden:1 }` (R2-S1 storage usage) |
| **SampleLecture** | `{ isPublic:1, order:1 }` |
| **Recording** | `{ batchId:1, classDate:-1 }` |
| **Notification** | `{ userId:1, isRead:1, createdAt:-1 }` · TTL: `createdAt` par 180 din |
| **UpcomingBatch** | `{ isActive:1, startDate:1 }` |
| **AdmissionInquiry** | `{ status:1, createdAt:-1 }` · `{ batchId:1 }` |
| **ContactMessage** | `{ isRead:1, createdAt:-1 }` |
| **Review** | `{ isApprovedForSite:1, createdAt:-1 }` |
| **TeamMember** | `{ isVisible:1, order:1 }` |
| **Setting** | `key` unique |
| **Counter** | `_id` (khud) |

Ek index sirf tab jab koi sawal usay istemal kare. Bina wajah ka index likhne par write dheema hota hai.

---

## 5. 3-second ka usool (speed)

Maqsad: **har page ka jawab (warm server par) 3 second se kam, aam taur par 1 second se bhi kam.**

1. **Har filter/sort wali query ka index** (upar table).
2. **Pagination hamesha:** default 20, max 100. Poori list kabhi nahi.
3. **`.lean()`** jahan sirf parhna ho; **`.select()`** sirf zaroori fields.
4. **`populate` ek tah se zyada nahi.** Loop ke andar query nahi (N+1 nahi).
5. **Dashboard ki ginti `countDocuments`** indexed fields par; bhaari hisab roz ki job mein, har click par nahi.
6. **Gzip compression** (`compression` middleware); video stream par nahi.
7. **Response mein sirf wahi jo UI ko chahiye.**
8. **Frontend:** loading skeleton, lazy-loaded routes, aur API ko ek dafa fetch kar ke cache.
9. **Naap:** har request ka waqt log ho; **1 second se upar warning, 3 se upar error-level.**
10. ⚠️ **Sach:** Render free tier ka sota hua server jaagne mein ~1 minute leta hai. Ye "pehli request" par 3 second ka usool tod dega. Is liye usool "warm server par" ka hai, aur frontend "server jaag raha hai" ka loader dikhaye. Always-on paid plan par ye masla nahi.

---

## 6. `.env` ki mukammal list

Qaida: `.env` kabhi git mein nahi. `.env.example` git mein (khali values ke saath). Server start par `config/env.js` har variable check kare; kam ho to **start hi na ho** aur saaf paigham de.

### server/.env
```
# App
NODE_ENV=development            # development | production | test
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
COOKIE_DOMAIN=localhost         # production: .yourdomain.com
LOG_LEVEL=info

# Database
MONGODB_URI=

# Auth
JWT_SECRET=
TOTP_ENC_KEY=                   # 2FA secret database mein encrypt karne ki key (32 bytes, base64)

# Email (Resend, custom domain)
RESEND_API_KEY=
MAIL_FROM="Institute <noreply@yourdomain.com>"
MAIL_REPLY_TO=institutearabicshariah@gmail.com

# OTP aur email limits (AUTH_OTP_SPEC.md)
OTP_SECRET=                     # OTP hash ki key (32 bytes, base64)
OTP_TTL_MINUTES=10
OTP_MAX_ATTEMPTS=5
OTP_RESEND_COOLDOWN_SECONDS=60
EMAIL_DAILY_CAP=90             # Resend free 100/din se neeche
EMAIL_MONTHLY_CAP=2800         # Resend free 3,000/mahina se neeche
SESSION_DAYS_STUDENT=30
SESSION_DAYS_STAFF=15

# Zoom (Server-to-Server OAuth)
ZOOM_ACCOUNT_ID=
ZOOM_CLIENT_ID=
ZOOM_CLIENT_SECRET=

# Google Drive (recordings)
GOOGLE_SERVICE_ACCOUNT_JSON=    # base64 kiya hua JSON
DRIVE_ROOT_FOLDER_ID=

# Cloudflare R2
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_UPLOADS=
R2_BUCKET_BACKUPS=

# R2 free-tier limits (STORAGE_SPEC.md section 5, R2-S1)
R2_FREE_STORAGE_GB=10        # storage gate: 80% warning, 90% block
R2_CLASS_A_FREE=1000000      # presign/confirm/delete operations per mahina
R2_CLASS_B_FREE=10000000     # signed GET URL per din
R2_WARN_PERCENT=80
R2_BLOCK_PERCENT=90
BOOK_MAX_MB=100              # book PDF ki hadd (client aur API_CONTRACT ke saath)

# Captcha
TURNSTILE_SECRET=

# Jobs (cron-job.org)
JOBS_SECRET=

# Contact
WHATSAPP_NUMBER=923702062229

# Seed (sirf pehla founder banane ke waqt, baad mein hata dein)
SEED_FOUNDER_EMAIL=
SEED_FOUNDER_PASSWORD=
```

### client/.env
```
VITE_API_BASE_URL=http://localhost:5000/api
VITE_TURNSTILE_SITE_KEY=
VITE_WHATSAPP_NUMBER=923702062229
VITE_SITE_URL=http://localhost:5173
```
⚠️ `VITE_` wale variable browser mein khule nazar aate hain: yahan **kabhi koi secret nahi.** Sirf public keys.

### GitHub Actions Secrets (backup.yml)
```
MONGODB_URI
BACKUP_ENCRYPTION_PASSPHRASE    # founder ko bhi alag se, kisi mehfooz jagah
R2_ACCOUNT_ID
R2_ACCESS_KEY_ID
R2_SECRET_ACCESS_KEY
R2_BUCKET_BACKUPS
```

---

## 7. CSS ke usool (plain CSS)

1. **Ek page = ek `.css`** usi naam ki (`Fees.jsx` + `Fees.css`), usi folder mein.
2. Plain CSS **global** hoti hai, to **har class ka prefix page/component ke naam par** (`fees-table`, `navbar-link`). Do pages mein ek jaisi class nahi.
3. **Shared cheezein sirf `styles/aurora-glass.css` mein** (`.glass`, `.btn`, `.chip`, `.banner`, `.reveal`). Page ki CSS inhein dobara na likhe.
4. **Rang/spacing seedha nahi;** `var(--emerald)` jaise tokens se.
5. **Logical properties** (`margin-inline-start`, `padding-inline`) taake RTL khud theek ho.
6. Mobile pehle: `@media (max-width: 768px)` ke andar tabdeeli.
7. `prefers-reduced-motion` ka khayal.
