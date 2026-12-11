# Phase 1 — Launch ke waqt kya hoga (aur kya nahi)

Ye file bataati hai ke **launch wale din tak** kya kaam mukammal hona chahiye. Jo cheez "Phase 2" mein hai wo launch mein nahi banegi. Poora click-by-click flow `WORKFLOW.md` mein hai.

⚠️ = ye maine assume kiya hai, aap ne abhi tay nahi kiya. Neeche "Assumptions" mein list hai.

---

## A. Launch mein HOGA

### 1. Public Website
- [ ] Navbar: Logo + naam, Search (frontend-only), Language (EN / UR / AR, RTL), Dark/Light, Sign Up (sirf students), Login, Admission Now
- [ ] Menu: Home, About Us (Institute, Team, Founder, Student Success), Courses (**sirf Live Arabic**, 8 levels), Sample Lectures, Contact Us
- [ ] Hero + 3 buttons (Quran Trial = prefilled WhatsApp)
- [ ] Upcoming Batch banner (countdown) + Pre-Register form (Turnstile + rate limit); **Admission Now** isi form par, **Sign Up** student registration par
- [ ] Core Programs cards, 8-Level Roadmap tabs
- [ ] Sample Lectures (YouTube, bina login)
- [ ] Founder + Team section (admin se editable, 3 zubanon mein, English fallback)
- [ ] Student Success (approved reviews + videos)
- [ ] Footer: Karachi address (Google Maps link), phones, email, timings, floating WhatsApp (`923702062229`, prefilled message)
- [ ] Aurora Glass theme, scroll animations (re-trigger), hover effects, mobile par halka blur

### 2. Login / Security (OTP)
- [ ] Sign-up 3 kadam (email OTP pehle), Login (email OTP), Turnstile, 60s cooldown, per-email limit
- [ ] Admin/Founder login `/admin`: email OTP + TOTP (authenticator), recovery codes
- [ ] httpOnly cookie, CSRF guardrails, strict CORS, rate limiting
- [ ] Student single-active-session; Active Devices list (admin/founder)
- [ ] Resend email: OTP templates, custom domain `noreply@` (DNS verify), daily/monthly cap guard
- [ ] Pehla founder seed script se

### 3. Student Portal
- [ ] Dashboard (progress %, attendance %, pending assignments, agli class apne timezone mein, grace/lock banner)
- [ ] My Courses & Syllabus (chapters, completed lessons, PDF books)
- [ ] My Classes + **Join Class** (Zoom)
- [ ] Attendance + **Apply for Leave**
- [ ] Recordings (live class recordings, backend stream + watermark)
- [ ] Assignments (All / Pending / Submitted / Approved, submit/update)
- [ ] Fees & Payments (print-friendly voucher page, receipt upload, history)
- [ ] Notifications (bell), Settings (language, theme, timezone, email badlein, logout)

### 4. Teacher Portal
- [ ] Dashboard + schedule, **Join Class** (host), batch roster
- [ ] My Students (phone/WhatsApp/email hidden)
- [ ] Attendance: students ki hazri + leave approve/reject, apni hazri/leave Admin ko
- [ ] Student leave: teacher primary approver, Admin backup (jo pehle kare wohi final)
- [ ] Progress: lesson Completed (single + poori batch), assignments banana/review
- [ ] Salary (sirf apni, print slip)
- [ ] Notifications, Settings

### 5. Admin (Staff/Manager) Portal
- [ ] Dashboard: New Students (level confirm baqi), Pending Fee Receipts (48h+), Pending Leaves (24h+), Aaj ki Classes, New Pre-Registrations
- [ ] Students management (batch/level/fee set karna, manual lock/unlock, deactivate)
- [ ] Teacher account banana (salary field ke baghair)
- [ ] Batches banana (meeting ID, schedule, overlap warning), cancel/substitute
- [ ] Attendance + leave oversight (teacher ki leave approve; student leave backup agar teacher bhool jaye, 24h Pending alert)
- [ ] **Fee receipts: Approve / Reject (reason lazmi)**, 48 ghante Pending list
- [ ] Courses, Levels, Syllabus, Books (25 MB), Sample Lectures, Recordings sync
- [ ] Upcoming Batch + Pre-Registrations list
- [ ] Team members edit, Reviews approve, Contact inbox
- [ ] Settings (payment account details)

### 6. Founder Portal
- [ ] Executive Dashboard: Monthly Fee Collection (Approved vs Pending), Active Users, Monthly Payroll (Paid vs Pending), System & Critical Alerts (48h+ receipts, R2 backup health)
- [ ] Payroll: SalaryRecord generate, katauti, Paid mark
- [ ] Teacher salary set/change, aur Add Teacher form se bhi (OTP dobara)
- [ ] Admin/staff accounts: add, suspend, delete (OTP dobara)
- [ ] Operational portal ka poora access
- [ ] Aakhri founder delete nahi ho sakta

### 7. Fees aur Lock
- [ ] Manual receipts, 3 din grace, Pending protection, reject rules
- [ ] Emails sirf: receipt approve/reject, fee-due/lock warning, login/signup OTP
- [ ] Lock sirf Zoom Join + Recordings band karta hai

### 8. Operations
- [ ] Roz 10:00 PKT job (cron-job.org -> secured endpoint): grace emails, 48h pending alert, backup check
- [ ] Roz encrypted `mongodump` (GitHub Actions) -> private R2, 30 din, restore guide
- [ ] Private uploads (R2 + signed URLs), magic-bytes check, size limits

---

## B. Launch mein NAHI hoga (Phase 2)
- Quran classes, **Recorded courses**, Gmail-bound lifetime access
- Payment gateway (JazzCash/Easypaisa API), WhatsApp API
- Zoom webhook se automatic attendance
- Ek waqt mein kai classes (kai Zoom hosts)
- Quizzes / marks / tests
- Enrollment (ek student ke kai levels/courses ek saath, alag alag fee)
- Server-side search

---

## C. Launch se PEHLE tayyari (code ke bahar ke kaam)
1. Custom domain khareedna: `yourdomain.com` + `api.yourdomain.com`
2. Hosting faisla: Render free sota hai; paid always-on plan lena hai ya nahi
3. Zoom: Server-to-Server OAuth app (Marketplace), Client ID/Secret, har batch ki recurring meeting (passcode + waiting room)
4. Google: Drive Service Account + recordings ka folder (batch ke hisab se)
5. Cloudflare: R2 bucket (receipts/assignments/books/backups ke liye alag), Turnstile site key
6. Resend: account banayein, custom domain DNS verify (SPF, DKIM, DMARC), `noreply@yourdomain.com`. Gmail (`institutearabicshariah@gmail.com`) par 2-Step Verification (reply-to).
7. cron-job.org account (PKT timezone, POST + Bearer header)
8. GitHub repo + Actions (backup), passphrase founder ke paas
9. MongoDB Atlas M0
10. Content tayyar: 8 levels ka syllabus, books PDF, team photos aur bios (en/ur/ar), sample lectures YouTube par
11. Payment account details (bank/JazzCash/Easypaisa)

---

## D. Build ka tarteeb (suggested)
1. **Base:** repo structure, models, auth (OTP, cookie, session, TOTP), role middleware, seed founder
2. **Fees pipeline:** voucher, receipt upload (R2), admin approve/reject, request-time lock, notifications + emails
3. **Classes:** courses/levels/syllabus, batches, Zoom join (student + teacher), roster, attendance, leave
4. **Learning:** assignments, progress, books, recordings stream
5. **Money/staff:** salary records, founder dashboard, staff accounts
6. **Public site:** Aurora Glass restyle, team/reviews/pre-register, search
7. **Ops:** daily job, backups, monitoring, deploy, testing

---

## E. Assumptions ⚠️ (confirm karein)
1. ✅ **Tay ho gaya:** ek student = ek waqt mein ek level (ek hi monthlyFee, ek hi lock). Agla level shuru hone par Admin level/batch/fee badalta hai.
2. ✅ **Tay ho gaya:** "Book Free Quran Trial" button prefilled WhatsApp message kholta hai (Admin haath se jawab deta hai). Sab WhatsApp buttons ka number `923702062229` (active zuban mein prefilled message).
3. ✅ **Tay ho gaya:** student sign-up par level aur class mode chunta hai; Admin level confirm/badalta hai aur `monthlyFee` (default = us level ki `Course.fee`) aur batch set karta hai; us ke baad hi voucher se pehli fee.
4. ✅ **Tay ho gaya:** recordings sync, har batch ka alag Drive folder; roz 10:00 PKT ki job aur Admin ke manual "Sync Recordings" button se.
5. ✅ **Tay ho gaya:** email verification link, login ke baghair browse, voucher ke liye verified email lazmi. UX: Resend, Email badlein, Admin "Mark Verified".
