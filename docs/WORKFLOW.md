# Complete Workflow — kis button par kya hoga

Har section mein: **Button / Action -> Frontend -> Backend check -> Nateeja**.
⚠️ = assumption (PHASE1_LAUNCH.md ka Section E dekhein).

---

## 0. Wo rules jo HAR click par lagte hain
1. **Login cookie:** har request mein httpOnly cookie jati hai. Backend cookie se `userId`, `role`, `sessionId` nikalta hai. URL ya body se kabhi ID par bharosa nahi hota (IDOR band).
2. **Session check:** `Session` collection mein `sessionId` valid hona chahiye (revoked na ho, expire na ho). Warna `401`.
   - Student ka session kisi aur device ne le liya -> `401 SESSION_REPLACED` -> "Aap ka account kisi aur device par login ho gaya".
3. **Role check:** route ke liye sahi role hona chahiye warna `403`.
4. **Lock check** (sirf Join Class aur Recordings par): `now > nextFeeDueDate + 3 din` AND koi `Pending` payment nahi AND fee approve nahi -> locked.
5. **Data badalne wale kaam** hamesha `POST/PUT/DELETE`, kabhi `GET` nahi.
6. **Files** hamesha private R2 se, kuch minute ke signed URL se.

---

## 1. Visitor (bina login) — Public Website

| Button / Action | Kya hota hai |
|---|---|
| Language (EN/UR/AR) | Pura UI us zuban mein badalta hai; UR/AR par RTL; choice browser mein yaad rehti hai (login ke baad `User.preferredLanguage` mein) |
| Dark/Light | Theme badalta hai |
| Search bar | Frontend par courses/levels, sample lectures, team, About/Contact ke titles filter; koi naya backend call nahi |
| Logo / Home | Landing page |
| About Us -> Institute / Team / Founder / Student Success | Public pages; Team/Founder `TeamMember` se, Success approved `ReviewInquiry` se |
| Courses -> Live Arabic | 8 levels ki details (Basic 1-3, Inter 4-6, Adv 7-8) |
| Sample Lectures / "Watch Sample Lectures" | Lectures ki list; play par YouTube player, login nahi chahiye |
| Contact Us | Form bhar kar **Submit** -> `ReviewInquiry` (type Contact) save + Admin ko notification |
| Footer address | Naye tab mein Google Maps |
| Floating WhatsApp | Naye tab mein `wa.me/923702062229?text=...`, prefilled message active zuban (EN/UR/AR) mein |
| Phone number | Call link |
| **Pre-Register Now** (banner) | Form khulta hai (naam, phone, email, level) -> **Submit** -> Turnstile + rate limit check -> `PreRegistration` save -> "Shukriya, hum rabta karenge". Phone sirf Admin/Founder ko nazar aata hai |
| Countdown | Active `UpcomingBatch.startDate` tak ghati; koi active batch nahi to banner chhup jata hai |
| **Admission Now** (navbar) | Upcoming Batch ka **Pre-Register form** khulta hai. Active batch na ho tab bhi form chalta hai (`batchId` khali, interest save hoti hai) |
| **Sign Up** (navbar) | Seedha student registration page |
| **Take Live Admission** (hero) | Sign Up page ⚠️ (aap ne sirf navbar ke buttons tay kiye the) |
| **Book Free Quran Trial** | Naye tab mein WhatsApp (`wa.me/923702062229?text=...`) khulta hai, message pehle se likha hua ("Mujhe Free Quran Trial chahiye"), jo active zuban (EN/UR/AR) mein hota hai. Jawab Admin haath se deta hai (Quran Phase 2 mein) |
| Login | Login page (neeche) |
| `/admin` URL | Admin/Founder login page (menu mein link nahi) |

---

## 2. Sign Up aur Login (OTP se, password nahi)

Tafseel: `AUTH_OTP_SPEC.md`.

### Sign Up (student) — 3 kadam, OTP pehle
1. Email daalein -> **Code bhejein** (Turnstile). Screen par 6 khane aur 60 second ka "dobara bhejein" countdown.
2. Code daalein -> **Verify**. Galat code: "galat code, baqi koshishein: N". 5 galat par "naya code mangein".
3. Kadam 2: naam, phone, country (timezone khud), zuban (site ki zuban). -> **Agla**.
4. Kadam 3: level (1-8), class mode, gender -> **Account banayein**. Student **foran login** hota hai, Dashboard khulta hai. Admin ko notification ("Naya student, Level X").
5. Dashboard banner: "Level confirm hona baqi hai" (Admin confirm karega). Voucher tab tak band.
- 30 minute ke andar kadam 3 na ho to: "Dobara shuru karein".

### Login (student aur teacher)
1. Email -> **Code bhejein**. Jawab hamesha wahi (koi account hai ya nahi, pata nahi chalta).
2. Code -> **Login**. Student: naye device par purane session khatam ("aap ka account kisi aur device par login ho gaya"). Teacher: kai devices theek.
3. Session 30 din (rolling). Suspend ya deactivate ho to code ke baad bhi login nahi.

### Login (admin aur founder) — sirf `/admin`
1. Email -> code.
2. Agla step: **6 digit TOTP** (authenticator app) ya recovery code. Pehli dafa QR setup.
3. "Is device ko 15 din yaad rakhein" (rolling).

### Logout
**Logout** -> us device ka session revoke, cookie saaf.

### Password nahi
Password, "Forgot password" aur "Password badlein" ka koi page nahi hai. Email ka code hi login hai. Isliye student ko help text mein bataya jayega ke apni email 2-Step Verification par rakhe.

## 3. Student Portal

| Button / Page | Kya hota hai |
|---|---|
| **Dashboard** | Progress %, attendance %, pending assignments, agli class apne timezone mein. Grace mein peela warning banner; lock mein laal banner "Fee jama karein" + Fees page ka link |
| **My Courses & Syllabus** | Level, teacher ka naam (phone ke baghair), chapters, completed lessons (`Progress`). **Download Book** -> backend check (apni course ki ya public book) -> signed URL |
| **My Classes** | Aaj/aane wali classes |
| **Join Class** | Backend: session OK? student isi batch mein hai? `isLocked` false? Haan -> `join_url` Zoom API se laata hai, naye tab mein khulta hai (participant). Locked -> "Fee jama karein" paigham, link nahi milta |
| **Attendance** | Total/present/absent/%, history. Student khud Present nahi laga sakta |
| **Apply for Leave** | Form (tareekh, wajah) -> `Attendance` (status Leave, `leaveStatus` Pending) -> teacher aur admin ko notification |
| **Recordings -> Play** | `/api/lectures/stream/:id`: session OK, `isLocked` false, apni batch ki recording? Haan -> backend Drive se Range stream karta hai; player par student ka naam+email watermark. Drive ka link/ID kabhi browser tak nahi |
| **Assignments** (All/Pending/Submitted/Approved) | Filter list |
| **Submit / Update** | Text/PDF/image (JPG/PNG/PDF, max 5 MB, asli file type check) -> R2 -> submission status `Submitted` -> teacher ko notification. Approve hone ke baad update band |
| **Fees -> Generate Voucher** | Sirf tab jab email verified ho **aur** Admin level confirm kar chuka ho. `voucherNo` (`FV-YYYY-MM-NNNN`, atomic counter se) ke saath **print-friendly web page** (naam, level, mahina, amount = `monthlyFee`, payment account details, voucher number). Student browser se **Print** ya **Save as PDF** karta hai; server PDF nahi banata. Pehle button band aur wajah likhi hoti hai ("Email verify karein" ya "Level confirm hona baqi") |
| **Upload Receipt** | Method, Transaction ID, tareekh, receipt file -> `Payment` (Pending, `forMonth`). Us mahine ki Pending/Approved pehle se ho to block. Admin ko notification |
| **Payment History** | Date, method, status; Rejected par `rejectionReason` saaf nazar aata hai; **Download Receipt** signed URL se |
| **Notifications (bell)** | Unread counter; click par us page par jata hai aur read ho jata hai; All/Unread |
| **Settings** | Language, theme, **Timezone select** (class ke waqt isi mein dikhte hain), Email badlein (code se), Logout |

---

## 4. Teacher Portal

| Button / Page | Kya hota hai |
|---|---|
| **Dashboard / Schedule** | Total, aaj, aane wali, cancelled classes (1-on-1 aur Group alag) |
| **Join Class** | Backend: yehi batch ka teacher (ya aaj ka substitute)? class ke waqt ka window? Haan -> Zoom S2S OAuth se `start_url`, naye tab mein **host** ke tor par. Har dafa log hota hai |
| **Roster** | Us batch ke enrolled students ke naam (phone/WhatsApp/email nahi) |
| **My Students** | Active/Inactive, 1-on-1 aur Group alag, privacy ke saath |
| **Mark Attendance** | Har student ke liye Present/Absent/Leave, tareekh ke saath; "Join dabaya" ka waqt sirf ishara dikhta hai. Save -> `Attendance` |
| **Student Leave: Approve / Reject** | Teacher **primary** approver hai. `leaveStatus` badalta hai, `reviewedBy` = teacher -> student ko notification. Agar Admin pehle faisla kar chuka ho to yahan "Admin ne pehle hi faisla kar diya" dikhta hai |
| **Meri Hazri / Meri Leave** | Apni leave Admin ko bhejna -> Admin ko notification |
| **Student Progress -> Lesson Completed** | Ek student ke liye tick, ya **poori batch ke liye** ek button -> `Progress.completedLessons` |
| **Assignments -> Create** | Title, details, target (student ya batch), due date, attachment -> students ko notification |
| **Assignments -> Review** | Submitted dekhein -> **Approve** (feedback ke saath) -> student ko notification |
| **Salary** | Sirf apne `SalaryRecord` (mahina, base, katauti+wajah, net, Paid/Pending). **Print Slip** |
| **Notifications / Settings** | Student jaisa |

---

## 5. Admin (Staff/Manager) Portal

| Button / Page | Kya hota hai |
|---|---|
| **Dashboard** | 5 cards: (1) **New Students** (level confirm baqi, quick link) (2) **Pending Fee Receipts** (total + 48 ghante se purani laal counter) (3) **Pending Leaves** (student aur teacher, 24 ghante se purani alag list) (4) **Aaj ki Classes** (schedule) (5) **New Pre-Registrations** (status New wali ginti) |
| **Students** | List/search. **Level Confirm/Badlein** (student ka `requestedLevel` dikhta hai), `classMode`, `monthlyFee`, batch; **Lock/Unlock** manual; **Deactivate** (soft, sessions foran khatam) |
| **Teachers -> Add Teacher** | Naam, email (Admin ke banaye accounts `emailVerified=true`), phone, specialization, 1-on-1/Group, login OTP. **Salary field nahi** (sirf founder). Salary bheji gayi to `403`. Founder yehi form kholay to wahan `monthlySalary` bhi set kar sakta hai (password/2FA dobara) |
| **Batches -> Create** | Course/level, teacher, students, schedule (din + waqt PKT mein dikhaya, UTC mein save), Zoom **meeting ID**. Waqt kisi doosri batch se takrae to warning (ek Zoom account) |
| **Cancel Class** | Tareekh `cancelledDates` mein -> students aur teacher ko notification |
| **Substitute Teacher** | Tareekh + naya teacher -> us tareekh ke liye `start_url` us ka |
| **Attendance Oversight** | Teachers ki hazri/leave **Approve/Reject**, students ka backup control |
| **Student Leave (backup)** | Teacher bhool jaye to Admin Pending leave ko **Approve/Reject** kar sakta hai (`reviewedBy` = admin). Jo pehle faisla kare wohi final. Faisle ke baad badalna ho to sirf Admin, wajah likh kar. 24 ghante se Pending leave Admin dashboard par alag list mein dikhti hai |
| **Payments -> Pending list** | Receipt dekhein (signed URL). 48 ghante se purani wali alag counter mein laal |
| **Approve** | `Payment` Approved, `reviewedBy`; student `isLocked=false`, `nextFeeDueDate += 30 din`; student ko notification + email |
| **Reject** | **Reason likhna lazmi**. Grace baqi hai? -> lock nahi, student dobara upload kare. Grace khatam? -> foran lock. Notification + email (reason ke saath) |
| **Courses / Levels / Syllabus** | Level banana, chapters/lessons likhna, publish on/off |
| **Books -> Upload** | PDF (max 25 MB, sirf admin), public ya portal-only |
| **Lectures -> Add Sample** | YouTube link, public |
| **Lectures -> Sync Recordings** | Har batch ka alag Drive folder; nayi recordings `Lecture` mein, us batch se jori hui. Ye sync roz 10:00 PKT ki job bhi karti hai, button manual hai |
| **Upcoming Batch** | Title, level, start date, on/off -> hero countdown |
| **Pre-Registrations** | List (naam, phone), status New/Contacted/Enrolled/Dropped |
| **Team Members** | Naam/role/bio (en, ur, ar), photo, order, show/hide |
| **Reviews** | Approve for website / hide; Contact inbox (read/unread) |
| **Settings** | Payment account details, grace din (default 3) |
| **Settings -> Active Devices** | Apni logged-in devices dekhein, kisi ko **remote logout** (Founder jaisa) |
| **Mera Account -> Delete** | Soft-delete foran, sessions khatam, data mehfooz. Aakhri founder nahi |

---

## 6. Founder Portal

| Button / Page | Kya hota hai |
|---|---|
| **Executive Dashboard** | 4 cards: (1) **Monthly Fee Collection:** is mahine ki Approved rakam vs Pending receipts ki rakam (2) **Active Users:** Active Students aur Active Teachers (3) **Monthly Payroll:** is mahine ki Paid vs Pending salaries ka total (4) **System & Critical Alerts:** 48 ghante se purani Pending receipts ki ginti aur R2 ke sab se naye backup ki sehat (48 ghante se purana ho to laal) |
| **Operational Portal** | Admin wala poora portal |
| **Payroll -> Generate Month** | Har teacher ke liye `SalaryRecord` (base = us ki `monthlySalary`), status Pending |
| **Katauti** | Amount + **wajah lazmi** -> `netAmount` khud calculate |
| **Mark Paid** | Status Paid, `paidAt`, `paidBy` -> teacher ko notification |
| **Teacher Salary set/change** | **OTP dobara** maanga jata hai (admin/founder ko TOTP bhi) |
| **Staff Accounts -> Add Admin** | Naam/email -> **OTP dobara** (+ TOTP) -> account + 2FA setup |
| **Suspend / Delete Admin** | **OTP dobara** (+ TOTP) -> soft-delete, sessions foran khatam, data mehfooz |
| **Active Devices** | Apni logged-in devices dekhein, kisi ko **remote logout** |

---

## 7. Fee ka poora safar (misaal)

`nextFeeDueDate = 1 Dec` farz karein:

| Waqt | Kya hota hai |
|---|---|
| Pehle | Student normal, Join/Recordings chalte hain |
| **1 Dec (due date)** | Dashboard par peela banner; roz 10:00 job grace-warning email bhejti hai (`lastReminderSentAt` duplicate roktaa hai) |
| 2-4 Dec (grace 3 din) | Join/Recordings **chalte rehte hain**; warning email roz |
| Student receipt upload karta hai | `Payment` Pending -> **lock band** jab tak Admin faisla na kare; Admin ko notification |
| Admin **Approve** | `isLocked=false`, `nextFeeDueDate=31 Dec`, notification + email |
| Admin **Reject** (grace ke andar) | Lock nahi, `rejectionReason` dikhta hai, student dobara upload kare |
| Receipt nahi aayi aur grace khatam (5 Dec se) | Request-time check par **locked**: Join/Recordings band, Dashboard/Fees/Attendance/Notifications khule |
| Admin **Reject** (grace ke baad) | Foran locked |
| Receipt 48 ghante se Pending | Admin dashboard par laal alert |
| Locked student fee ke baad | Approve hote hi **foran unlock** |

---

## 8. Jo khud chalta hai (koi click nahi)

| Kaun | Kab | Kya |
|---|---|---|
| cron-job.org -> daily endpoint (`POST` + Bearer key) | Roz 10:00 PKT | Grace warning emails; 48h Pending receipt alert; 24h Pending leave alert; **Recordings sync** (har batch ka Drive folder); **backup freshness** (naya backup 48 ghante se purana ho to founder ko email); endpoint foran `202` deta hai |
| Request-time lock check | Login, Join Class, Recording stream | Lock ka faisla us waqt (server so raha ho tab bhi theek) |
| GitHub Actions | Roz | Encrypted `mongodump` -> private R2, 30 din baad purane delete |
| Notifications | Har event par | In-app bell; email sirf receipt result aur lock/fee warning (login OTP alag hai) |

---

## 9. Dashboards aur baqi khuli cheezein
Dono dashboards ke widgets upar Section 5 aur 6 mein lock hain.

Chhoti baatein jo code likhte waqt dhyan mein rakhni hain:
1. Founder dashboard ka "Pending amount" = **Pending receipts mein padi rakam**. Jin students ki fee due hai lekin unhon ne abhi receipt upload hi nahi ki, un ki baqaya rakam (outstanding dues) alag number hai, aur abhi dashboard mein nahi.
2. Hero ka "Take Live Admission" button abhi Sign Up par jata hai (navbar ke tay shuda buttons ke ilawa ye maine rakha hai).
