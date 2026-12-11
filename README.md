# Arabic Institute LMS + Public Website

Learning Management System (LMS) and public website for an Arabic Institute in Karachi (معهد اللغة العربية والشريعة الإسلامية).

## Stack
- **Server:** Node.js, Express, MongoDB (Mongoose, CommonJS).
- **Client:** React (JSX, Vite, React Router, plain CSS).
- **Theme:** Aurora Glass (Dark base `#030712` with emerald/cyan glow, Light mode clean green-white).

## Repository Structure
- `server/`: Express backend API (`/api`).
- `client/` or `src/`: React frontend portal and public website.
- `shared/`: Shared resources such as `glossary.json`.
- `docs/`: Design and architectural specifications.

## Milestone 1 (Base Auth & Core Models)
Milestone 1 introduces the complete backend foundation:
- Passwordless OTP authentication via email (Resend)
- Authenticator TOTP 2FA for Admin and Founder roles
- 20 Mongoose data models + Otp & PendingSignup models with comprehensive indexing
- Express server skeleton with rate limiting, helmet, CORS, requestId, and centralized error handling
- Founder seeding and Level syllabus seeding scripts
