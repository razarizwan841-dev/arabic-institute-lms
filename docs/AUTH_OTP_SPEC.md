# Auth: OTP se Sign-up aur Login (Resend)

Ye file auth ka **single source of truth** hai. Baqi docs (API_CONTRACT, WORKFLOW, PROJECT_SPEC, TECHNICAL_STANDARDS, MILESTONE_PROMPTS, PHASE1_LAUNCH, UI_DECISIONS) isi ke mutabiq update ho chuke hain.

## 1. Faisle (final)
- **Password khatam.** Sign-up aur login dono sirf email OTP se. Password field, forgot/reset password, change password: sab hata diye gaye.
- Naye login ka tareeqa hi reset hai. Email ka code bhool jaye to wahi email se dobara code mangein.
- **Email verification alag step nahi.** Sign-up ka OTP hi email verify karta hai.
- Admin/Founder: OTP + **TOTP (authenticator app)**. **Confirmed.**
- **Admin aur Founder ke accounts public sign-up se nahi bante.** Founder pehla account seed script se banata hai (`SEED_FOUNDER_EMAIL`). Founder naya Admin account banata hai (email Founder khud likhta hai). Public sign-up sirf student ke liye hai.
- **Teacher account bhi public sign-up se nahi banta.** Admin teacher ka account banata hai (naam, email, phone, specialization). Teacher pehli dafa `login/request-otp` se code leta hai, aur wahi email us ka login hai. Teacher ka koi sign-up page nahi.
- Role server par tay hota hai: `signup/complete` sirf `student` banata hai. Koi request role nahi chun sakti.
- Email sender: **Resend**, custom domain `noreply@yourdomain.com`. Gmail SMTP khatam.

## 2. OTP ke usool
| Cheez | Qaida |
|---|---|
| Code | 6 digit, crypto random |
| Storage | Sirf HMAC hash (`OTP_SECRET`). Plain code kabhi DB, log ya response mein nahi |
| Expiry | 10 minute (`OTP_TTL_MINUTES`) |
| Koshishein | Ek code par max 5 galat (`OTP_MAX_ATTEMPTS`). 5wi ke baad code band, naya mangna parega |
| Ek waqt mein | Ek email ke liye sirf ek active code. Naya request purana band kar deta hai |
| Resend cooldown | 60 second per email (`OTP_RESEND_COOLDOWN_SECONDS`). Jawab mein `retryAfterSeconds` |
| Per-email limit | 5 requests per ghanta, 10 per din (`Otp` collection se ginti) |
| Per-IP limit | 20 requests per ghanta (rate limiter) |
| Turnstile | Har request (sign-up aur login) par lazmi |
| Enumeration | Login request ka jawab hamesha wahi: "agar account hai to code bheja gaya". Sign-up par `ACCOUNT_EXISTS` sirf code sahi hone ke baad |

**Resend ki free limit guard** (aap ke di hue numbers: 100/din, 3,000/mahina; launch se pehle Resend ki current pricing page par confirm karein):
- Daily cap: `EMAIL_DAILY_CAP=90` (100 se neeche safety).
- Monthly cap: `EMAIL_MONTHLY_CAP=2800` (3,000 se neeche).
- Counter keys (`Counter` model): `mail-day-YYYY-MM-DD`, `mail-month-YYYY-MM`. Har email bhejne se pehle atomic `$inc`.
- Cap poora ho to `503 EMAIL_QUOTA_REACHED`, aur Admin dashboard par alert (email nahi, kyunke wo bhi cap mein hi jaata).

## 3. Sign-up (student) — 3 kadam, OTP pehle
**Step 1 — Email aur code**
1. `POST /auth/signup/request-otp {email, turnstileToken}` -> code email par.
2. `POST /auth/signup/verify-otp {email, code}` -> `{signupToken}` (30 minute). Ye `PendingSignup` record banata hai (sirf `tokenHash`).

**Step 2 — Details**
3. Client naam, phone, country, timezone (device se khud), preferred language (site ki zuban) jama karta hai. Sirf client mein; server par abhi kuch save nahi.

**Step 3 — Level aur account**
4. `POST /auth/signup/complete {signupToken, name, phone, country, timezone, preferredLanguage, requestedLevel, classMode, gender}`:
   - `signupToken` check (30 min ke andar, ek dafa).
   - Email ab bhi khali hai? Warna `ACCOUNT_EXISTS`.
   - User banta hai: `role: student`, `emailVerified: true`, `isLocked: true`. `PendingSignup` delete.
   - Session banta hai, Dashboard khulta hai, Admin ko notification ("Naya student, Level X").
5. Admin `confirmedLevel` confirm karta hai (pehle jaisa). Voucher tab jab level confirm ho.

## 4. Login
**Student aur Teacher**
1. `POST /auth/login/request-otp {email, turnstileToken}` -> code (jawab hamesha wahi).
2. `POST /auth/login/verify-otp {email, code}` -> session cookie.
   - Student: purane sab sessions revoke (single-active-session).
   - Teacher: multi-device theek.
3. Account `suspended` ya `deactivated` ho to code sahi hone ke baad bhi `403 ACCOUNT_SUSPENDED` / `ACCOUNT_DEACTIVATED`, session nahi.
4. Locked student (fee) login kar sakta hai; lock sirf Join Class aur Recordings par.

**Admin aur Founder (`/admin`)**
1. Step 1 same (email code).
2. Step 2: `POST /auth/admin/verify-totp {challengeToken, code | recoveryCode, rememberDevice}` -> session.
3. TOTP enabled na ho to pehli baar `2fa/setup` (QR + recovery codes) lazmi.

## 5. Session
- Cookie: JWT (`userId`, `role`, `sessionId`), httpOnly, Secure, SameSite=Lax.
- **Student aur Teacher: 30 din rolling** (`SESSION_DAYS_STUDENT=30`). ⚠️ user ki range 15-30 mein se.
- **Admin aur Founder: 15 din rolling** (`SESSION_DAYS_STAFF=15`). ⚠️ confirm.
- "Rolling": har istemaal par `lastUsedAt` update; poori muddat bekaar rahe to khatam.
- Logout us device ka session revoke. Active Devices se remote logout.
- Suspend/deactivate/delete: us user ke sab sessions foran khatam (pehle jaisa).
- Password nahi hai, to "password badalne par sessions khatam" wala rule ab lagu nahi.

## 6. Hassas kaam par dobara verify (re-auth)
- `POST /auth/reauth/request-otp` -> code email par (5 minute mein expire, same limits).
- `POST /auth/reauth/verify-otp {code, totpCode?}` -> `reauthToken` (5 minute). Admin/Founder ke liye `totpCode` bhi lazmi (agar TOTP on hai).
- Hassas routes `X-Reauth` header maangte hain (pehle jaisa): salary set/change, admin banana/suspend/delete, teacher salary.

## 7. Email sender aur templates
- **Resend** account. Custom domain `yourdomain.com` par DNS verify (SPF, DKIM, DMARC) launch se pehle.
- `MAIL_FROM="Institute <noreply@yourdomain.com>"`, `MAIL_REPLY_TO=institutearabicshariah@gmail.com`.
- Templates (`server/emails/`): `otpEmail.js` (login aur signup, reauth ke liye bhi). Baqi: receipt approve/reject, fee warning (M2).
- OTP email ka matan: code bada aur saaf; "Ye code kisi se share na karein. Agar aap ne request nahi ki to ignore karein."
- Zuban: user ki `preferredLanguage` (sign-up ke baad) ya site ki zuban (sign-up se pehle), glossary ke lafz, RTL.

## 8. Data model changes (M1 mein)
- **User:** `password`, `passwordResetToken`, `passwordResetExpires`, `emailVerificationToken`, `emailVerificationExpires`, `emailVerificationSentAt` **hata diye**. `emailVerified` rahega (sign-up par hamesha `true`). `failedLoginCount`, `lockUntil` hata diye (rate limit `Otp` par). `totpSecret` (encrypted), `totpEnabled`, `recoveryCodes` (hashed) **rahenge** (admin/founder).
- **Otp** (naya): `email`, `purpose` (`signup` | `login` | `reauth` | `email_change`), `codeHash`, `attempts`, `expiresAt` (TTL), `consumedAt`, `ip`, `createdAt`. Index: `{email:1, purpose:1, createdAt:-1}`, TTL `expiresAt`.
- **PendingSignup** (naya): `email`, `tokenHash`, `verifiedAt`, `expiresAt` (TTL 30 min). Index: `tokenHash` unique.
- **Counter**: mail quota keys (upar dekhein).
- **Session**: waise hi.

## 9. Error codes (naye)
| HTTP | code | Kab |
|---|---|---|
| 400 | `OTP_INVALID` | Code galat (`attemptsLeft` ke saath) |
| 400 | `OTP_EXPIRED` | 10 minute se purana |
| 429 | `OTP_ATTEMPTS_EXCEEDED` | 5 galat koshishen; naya code mangein |
| 429 | `OTP_COOLDOWN` | 60 second ke andar (`retryAfterSeconds`) |
| 429 | `OTP_LIMIT_REACHED` | Per-email ghanta/din ki had |
| 503 | `EMAIL_QUOTA_REACHED` | Resend free limit ki hadd; thori dair baad |
| 409 | `ACCOUNT_EXISTS` | Sign-up par email pehle se registered |
| 400 | `SIGNUP_EXPIRED` | 30 minute khatam, dobara shuru karein |
| 401 | `TWO_FACTOR_REQUIRED` | Admin/founder ko TOTP chahiye (pehle jaisa) |

## 10. Khule sawal (confirm karein)
1. ✅ **Admin/Founder: OTP + TOTP.** Confirmed.
2. ✅ **Session muddat:** Student/Teacher 30 din, Admin/Founder 15 din. Confirmed.
3. **Resend limits:** aap ke numbers (100/din, 3,000/mahina) ki launch se pehle Resend ki current pricing page par tasdeeq.
4. **Email hi chaabi hai:** login sirf email par hai, to student ko bataya jaye ke apna Gmail/email 2-Step Verification par rakhe (help text mein).
5. **Admin "Mark Email Verified" ka button** ab zaroori nahi (OTP se sab verify hota hai). Hata dein?

## 11. Staff accounts ka email badalna (confirmed)
- Admin teacher ka email badal sakta hai (`PATCH /admin/teachers/:id/email`). Founder admin ka email badal sakta hai.
- Naya email par pehle **OTP se tasdeeq** lazmi. Tasdeeq hone se pehle login email purani hi rehti hai.
- Badlne par us user ke sab sessions khatam, aur purani email par notification ("Aap ka email badla gaya").
- Teacher ka welcome email: naam, aur "Login ke liye apni email par code mangein" ka step.
