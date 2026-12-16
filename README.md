# Insight — Accessible Online Examination Platform

**Insight** is a WCAG 2.2 AA–targeted online examination and practice platform built with React, TypeScript, Vite, Node.js, Express, and MongoDB. It supports screen-reader navigation, keyboard-only workflows, user-controlled display modes, voice commands with explicit confirmation, and authoritative server-side exam timing and grading.

> Branding note: All platform UI, package identifiers (`insight` / `insight-server`), browser storage keys (`insight_*`), custom events (`insight:*`), and the HTTP-only refresh cookie (`insight_refresh`) use **Insight**. Existing deployed fallback URLs (e.g., `VITE_API_URL` / `CLIENT_URL`) can be pointed cleanly to any custom Render/Vercel hostname via environment variables.

## Architecture Overview

- **Frontend (`src/`):** React 19 + TypeScript + Vite SPA using Zustand stores (`useAuthStore`, `useExamStore`, `usePreferencesStore`, `useAnnouncerStore`) routed through `src/services/dataSource/api.ts`.
- **Shared Contract (`shared/types.ts`):** TypeScript contracts enforcing `PublicQuestion` (strips answer keys/explanations before submission) vs. `GradedQuestion` (post-submission review).
- **Backend (`server/src/`):** Node.js + Express + TypeScript REST API backed by MongoDB/Mongoose (`User`, `RefreshToken`, `EmailVerification`, `PasswordReset`, `ProfileChangeAudit`, `Exam`, `DeletedExam`, `Attempt`, `Notification`, `Feedback`, `AdminAuditLog`).
- **Database Seeding (`server/src/catalogSeed.ts`):** Idempotently seeds **30 verified examinations and practice drills** (**835 unique questions** total: 30 questions per full mock, 25 questions per practice drill) across Banking & Insurance, Staff Selection, Civil Services, Railways, Quantitative Aptitude, Logical Reasoning, Verbal Ability, General Awareness, and Computer Literacy.

## Setup Instructions

1. **Prerequisites:** Node.js `20.19+` (or `22.12+`), npm, and MongoDB (`mongod` locally or MongoDB Atlas).
2. **Environment Configuration:**
   - Copy `.env.example` to `.env` and fill in real values on the server only (never expose server secrets via `VITE_*`).
   - Required production secrets: `MONGODB_URI`, `JWT_SECRET`, `REFRESH_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ALLOWED_ORIGINS`.
3. **Install Dependencies:**
   ```bash
   npm install
   npm --prefix server install
   ```
4. **Seed & Run Development Servers:**
   ```bash
   npm run build:api
   npm run db:seed
   npm run dev:all
   ```
   Frontend runs on `http://localhost:5173` and proxies `/api` to the Express API (`PORT=4000` by default).

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite frontend dev server |
| `npm run dev:all` | Start frontend + backend (`server/src/index.ts`) together |
| `npm run build` | Typecheck (`tsc -b`) and build production frontend (`dist/`) |
| `npm run build:api` | Compile TypeScript backend to `server/dist/` |
| `npm start` | Start compiled backend API server |
| `npm run db:seed` | Run idempotent catalog seed against `MONGODB_URI` |
| `node scripts/qa-a11y-static.mjs` | Verify theme contrast ratios and semantic UI hooks |
| `node scripts/qa-integration.mjs` | Run 14 DB-backed API, security, exam-engine, and CSV validation checks (requires running MongoDB + API) |
| `node --experimental-websocket scripts/qa-browser-a11y.mjs` | Run live Chromium `axe-core`, keyboard, zoom, and responsive E2E audit outside restricted sandboxes |

## Security & Privacy Highlights

- Short-lived JWT access tokens kept in memory (no hardcoded client credentials or demo logins), paired with SHA-256 hashed rotating `RefreshToken` records in MongoDB with reuse-detection revocation.
- Scrypt password hashing (`crypto.scrypt` with salt + timing-safe comparison), server-side ownership & `STUDENT`/`ADMIN` RBAC checks, `.strict()` Zod body validation, Origin CSRF guard, Helmet headers, strict CORS allowlist, and endpoint-specific rate limiting (`authLimiter`, `otpLimiter`, `sensitiveProfileLimiter`, `apiLimiter`, `aiLimiter`).
- Sensitive profile changes (email, phone, password) require re-authentication/OTP and emit `ProfileChangeAudit` entries; admin actions emit `AdminAuditLog` entries.
- Authoritative server deadlines (`Attempt.expiresAt`), idempotent submission keys (`Idempotency-Key`), and immutable exam snapshots stored per `Attempt`.
