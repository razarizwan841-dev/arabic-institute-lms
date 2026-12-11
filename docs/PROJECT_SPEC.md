# Arabic Institute LMS + Public Website — Project Spec v2

Ye document grill-me session ke tamam faislon ke mutabiq hai. Schemas: `server/models/`, ERD: `ERD.md`.

## 1. Scope
**Phase 1 (launch):** Live Arabic (8 levels: Basic 1-3, Inter 4-6, Adv 7-8), Student/Teacher/Admin/Founder portals, manual fee flow, Zoom live classes, live-class recordings, sample lectures, public website.
**Phase 2:** Quran classes, Recorded courses (Gmail-bound lifetime access), payment gateway, WhatsApp API, Zoom webhook attendance, simultaneous multi-class, quizzes/marks.

## 2. Stack & Hosting
- MERN, **JSX** (existing Vite + React project **restyle** hoga, naya shuru se nahi). Plain CSS.
- Theme: **Aurora Glass** (client ki pasand). Mobile par blur kam, <=2 blobs, `prefers-reduced-motion` respect.
- Launch hosting: frontend (Cloudflare Pages/Netlify; Vercel free commercial use ke liye nahi), backend Render, DB Atlas M0, custom domain: `yourdomain.com` + `api.yourdomain.com`.
- Render free tier sota hai (cold start ~1 min) -> `node-cron` par bharosa nahi; paid always-on plan sochein.

## 3. Roles
| Role | Kaam |
|---|---|
| student | apna portal; single-active-session |
| teacher | apni batches, students (phone/WhatsApp/email hidden), attendance, assignments, apni salary slip |
| admin (staff/manager) | operations: batches, schedule, attendance, assignments, fee receipts, teacher accounts (salary field nahi) |
| founder | Executive Dashboard: revenue, salary/payroll, admin accounts + operational portal ka access |
Backend har route par strict role check. Admin ko salary/revenue/account-creation endpoints kabhi nahi.

## 4. Auth & Security
- **Password khatam.** Sign-up aur login dono email OTP (Resend) se. Tafseel: `AUTH_OTP_SPEC.md`.
- OTP: 6 digit, 10 minute, 5 koshishein, 60s cooldown, per-email ghanta/din ki had, Turnstile, Resend daily (90) aur monthly (2,800) cap guard.
- Admin/Founder: OTP + TOTP (⚠️ confirm). Recovery codes.
- Session: Student/Teacher 30 din rolling; Admin/Founder 15 din rolling (⚠️ confirm). Student single-device.
- Cookie: httpOnly, Secure, SameSite=Lax; same-site subdomains; strict CORS; data badalne wale kaam sirf POST/PUT/DELETE.
- Hassas kaam par OTP dobara (admin/founder: + TOTP) -> `reauthToken` (5 min).
- Suspend/deactivate/delete: us user ke sab sessions foran khatam. Aakhri founder delete nahi.
- Teacher APIs: student phone/WhatsApp/email chhupa. Admin APIs: salary chhupa.
- Uploads: R2 private, signed URL, magic-bytes check, size limit.

## 5. Fees & Lock
- Manual receipts (bank/JazzCash/Easypaisa details `Setting` se editable); gateway phase 2.
- Lock rules aur grace (3 din), Pending protection, reject rules: `ERD.md` ke aakhir mein.
- `rejectionReason` Reject par lazmi. Admin dashboard par 48 ghante se Pending receipts ka counter + list.
- Emails sirf: receipt approve/reject (reason ke saath), fee due/lock warning (grace mein), aur login/signup OTP. Sender: Resend, `noreply@yourdomain.com` (custom domain). Gmail SMTP khatam.

## 6. Zoom
- Ek central paid institute account. Admin batch mein **meeting ID** deta hai. Students: backend `isLocked` check ke baad `join_url`. Teacher: Zoom Server-to-Server OAuth se `start_url` (host) — sirf us batch ka teacher (ya substitute us tareekh par), class se pehle ke window mein, har issuance log. Links naye tab mein.
- Phase 1: ek waqt mein ek class; batch create/edit par overlap warning.
- Attendance manual (teacher roster se). `joinClickAt` sirf hint.

## 7. Videos
- Sample lectures: public YouTube.
- Live recordings: Google Drive Service Account auto-sync; **backend stream** `/api/lectures/stream/:id` (Range requests), `isLocked` check har request par, student naam/email ka dynamic watermark, `driveFileId` kabhi API response mein nahi. Recordings 720p. Screen recording nahi rukti; watermark sirf leak trace karta hai.

## 8. Public website
- Navbar: logo, **frontend-only search** (courses/levels, sample lectures, team, About/Contact; Urdu/Arabic normalization), language (EN/UR/AR, RTL), dark/light, Sign Up, Login, Admission Now.
- Hero, Upcoming Batch banner (`UpcomingBatch`, countdown, Pre-Register form -> `PreRegistration`, Turnstile + rate limit), Core Programs, 8-level Roadmap, Sample Lectures, Founder & Team (`TeamMember`, admin editable, en fallback), Student Success (approved reviews), Footer (Karachi info, Maps, WhatsApp).
- Hero/About/policy text i18n files mein.

## 9. Progress, Salary
- `Course.syllabus` + `Progress`; teacher lesson Completed mark kare (bulk "poori batch" button); progress % har load par calculate.
- `SalaryRecord`: founder month end generate, katauti wajah ke saath, Paid mark; teacher sirf apna record/slip (print-friendly page).

## 10. Operations
- Daily endpoint (cron-job.org, PKT 10:00, `POST` + Bearer secret header, `202` foran, idempotent): grace emails, 48h pending alert, backup freshness (latest R2 backup > 48h -> founder email).
- Daily encrypted `mongodump` (GitHub Actions) -> private R2, 30 din retention, restore guide, monthly test restore, passphrase founder ke paas bhi.

## 11. Baad mein tay hue faisle (v2 ke baad)
- **Ek student = ek waqt mein ek level** (ek `monthlyFee`, ek lock). `Enrollment` Phase 2.
- **Sign-up:** student level + class mode chunta hai; Admin `confirmedLevel` confirm/badalta hai; voucher tabhi jab level confirm **aur** email verified.
- **Email verification:** link (24 ghante), student foran login, sirf voucher band; Resend (60s), Email badlein, Admin "Mark Verified".
- **Voucher:** print-friendly web page, `FV-YYYY-MM-NNNN` (atomic `Counter`).
- **Leave:** teacher primary approver, Admin backup, jo pehle kare wohi final; 24h Pending Admin ko dikhti hai.
- **WhatsApp:** `923702062229`, prefilled message active zuban mein; Quran Trial button isi par.
- **Navbar:** Admission Now -> Pre-Register form; Sign Up -> student registration.
- **Settings:** student Timezone; Active Devices Founder aur Admin dono mein.
- **Founder Add Teacher:** `monthlySalary` set kar sakta hai (re-verify); Admin form mein salary nahi.
- **Search:** frontend-only filter (Urdu/Arabic normalization).
- **Dashboards:** widgets `WORKFLOW.md` Section 5 aur 6 mein lock.
- **Recordings sync:** batch ka alag Drive folder, roz 10:00 PKT job + manual button.

Baqi documents: `PHASE1_LAUNCH.md` (scope), `WORKFLOW.md` (click-by-click), `API_CONTRACT.md` (endpoints), `MILESTONE_PROMPTS.md` (AI ke liye prompts).
- **Auth (v3):** password khatam; sign-up aur login email OTP se (Resend). Tafseel `AUTH_OTP_SPEC.md` mein.
