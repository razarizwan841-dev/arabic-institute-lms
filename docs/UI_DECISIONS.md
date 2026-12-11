# UI Decisions — Arabic Institute LMS (final list)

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

## 10. Yeh faisle abhi khule (CSS se pehle chahiye)
- Kuch nahi. Sab tay ho gaya.
