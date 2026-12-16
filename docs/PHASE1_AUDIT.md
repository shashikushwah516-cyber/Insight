# Insight Accessible Examination Platform — Phase 1 Audit Report

**Audit Date:** 2026-12-14  
**Branch:** `insight-v2` (created from `main` working tree)  
**Product Identity:** Public-facing brand, package identifiers (`insight` / `insight-server`), storage keys (`insight_*`), and refresh cookie (`insight_refresh`) are standardized on `Insight` (external fallback deployment hostname `https://dristix.onrender.com` is retained until migrated via `VITE_API_URL` / `CLIENT_URL`).

---

## 1. Repository Tree & Entry Points

- **Frontend Root (`src/`):** React `19.2.8` + TypeScript `~6.0.2` + Vite `8.3.0` + Tailwind CSS `3.4.19` + Zustand `5.0.15`
  - Entry point: `index.html` -> `src/main.tsx` -> `src/App.tsx`
  - State stores: `src/stores/useBootstrapStore.ts`, `src/store/useAuthStore.ts`, `src/store/useExamStore.ts`, `src/store/usePreferencesStore.ts`, `src/store/useAnnouncerStore.ts`, `src/store/useNotificationStore.ts`
  - API client: `src/services/dataSource/index.ts` -> `src/services/dataSource/api.ts`, `apiToken.ts`, `apiForm.ts`, `apiUrl.ts`
  - Shared contract: `shared/types.ts`
- **Backend Root (`server/src/`):** Node.js `v20.18.0` + Express `4.21.2` + TypeScript `~5.7.2` + Mongoose `8.24.9` + Zod `4.6.7`
  - Entry point: `server/src/index.ts`
  - Environment validation: `server/src/env.ts`
  - Database connection & index init: `server/src/db.ts`
  - Seeders: `server/src/seed.ts`, `server/src/catalogSeed.ts`
  - Models: `User`, `Exam`, `Attempt`, `DeletedExam`, `EmailVerification`, `PasswordReset`, `Notification`, `Feedback`
  - Services: `auth.service.ts`, `attempt.service.ts`, `grading.service.ts`, `question.service.ts`, `emailService.ts`, `aiModels.ts`
  - Middleware: `requireAuth.ts`, `rateLimit.ts`, `errorHandler.ts`, `audioUpload.ts`

## 2. Scripts & Baseline Build Status

- `npm run build` (`tsc -b && vite build`): **PASS**
- `npm run build:api` (`npm --prefix server run build`): **PASS**
- `npm run lint` (`oxlint`): **FAIL** in current Windows environment (`Cannot find module './oxlint.win32-x64-msvc.node'`) due to missing optional native binding in `node_modules`.
- `npm run db:seed`: `tsx src/seed.ts` (requires reachable MongoDB).

## 3. Routes, Pages & User Roles

- **Roles (`User.role`):** `STUDENT` | `ADMIN`
- **Frontend Views (SPA path/state routing in `src/App.tsx`):**
  - `/` (signed out): `LandingPage`
  - `/login`, `/register`: `StudentAuthScreen` (with `ForgotPasswordModal`)
  - `/` (signed in as student): `ExamCatalogScreen` (Mock Tests & Practice Drills), `ExamScreen` + `ExamSidebar` + `QuestionPalette` + `SubmitConfirmModal`, `DiagnosticReport`, `StudentAnalyticsView`
  - `/admin`: `AdminLogin` -> `AdminPanel` (6 tabs: Dashboard, Manage Papers, Create/Edit Paper, Student Directory, Submissions & Results, Notifications)
- **Gap:** There is **no** student profile view/edit screen (`My Profile / Edit Profile`), nor any server endpoint to update student profile details.

## 4. Authentication & Session Flows

- **Registration (`POST /api/auth/send-registration-otp`, `/verify-registration-otp`, `/register`):**
  - Enforces `@gmail.com` / `@googlemail.com` domain and 6-digit OTP verification (`EmailVerification` collection, 10-min TTL, 5-attempt cap, 60s cooldown).
  - **Finding (High):** `send-registration-otp` returns `devCode` in the JSON response whenever `emailService` falls back to `'console'` mode, even if `NODE_ENV=production`.
- **Google OAuth (`GET /api/auth/google/config`, `POST /api/auth/google`):**
  - **Finding (High):** Server verifies `id_token` via Google `tokeninfo` or `userinfo` but **never checks that `tokenInfo.aud` matches `env.GOOGLE_CLIENT_ID`**, allowing tokens issued for unrelated Google OAuth apps.
- **Login (`POST /api/auth/login` & `/admin-login`):**
  - Uses `bcryptjs` cost 12 and dummy hash comparison when user is absent.
  - **Finding (Critical):** Hardcoded developer credentials exist in `server/src/index.ts` (auto-upsert on boot), `server/src/routes/auth.routes.ts` (login bypass block), `server/src/seed.ts`, and `src/services/dataSource/api.ts` (localhost login fallback returning mock tokens).
- **Refresh & Logout (`POST /api/auth/refresh`, `POST /api/auth/logout`):**
  - **Finding (High):** Refresh tokens are stateless JWTs without server-side persistence/rotation/revocation. `POST /api/auth/logout` only clears the cookie and does not revoke refresh tokens; `apiToken.ts` also persists `accessToken` and `refreshToken` in `localStorage`.
- **Password Reset (`POST /api/auth/forgot-password`, `/verify-reset-code`, `/validate-reset-token`, `/reset-password`):**
  - **Finding (Medium):** `/forgot-password` returns `email` and `maskedEmail` in the JSON response when an account exists, leaking account existence/email despite the neutral message when absent.

## 5. Student Profile Schema & Editability

- `User` fields: `email`, `passwordHash`, `name`, `rollNumber`, `username`, `role`, `accessibilityPreference`, `isGoogleAuthenticated`, `emailVerified`, `googleId`, `readNotificationIds`, `createdAt`, `updatedAt`.
- **Gap:** All fields are read-only post-registration. Missing `phone`, `preferredLanguage`, `preferences` (theme/fontSize/lineHeight/letterSpacing/dyslexicFont/reducedMotion/tts settings), `status`/`deactivatedAt`, and `ProfileChangeAudit`.

## 6. Test Catalogue Audit (`server/src/catalogSeed.ts`)

- **Current Count:** **9 exams total, 48 questions total** (far below the minimum 30 published tests and 25+ questions per full-length test):
  - `SSC-CGL-01`: 10 questions (60 min, 200 marks, -0.5)
  - `IBPS-PO-02`: 5 questions (20 min, 35 marks, -0.25)
  - `CSAT-P2-01`: 5 questions (45 min, 100 marks, -0.83)
  - `RRB-NTPC-04`: 5 questions (25 min, 50 marks, -0.33)
  - `PRACTICE-QA-01`: 5 questions (30 min, 25 marks, 0)
  - `PRACTICE-LR-02`: 4 questions (25 min, 20 marks, 0)
  - `PRACTICE-VA-03`: 4 questions (20 min, 20 marks, 0)
  - `PRACTICE-GA-04`: 4 questions (20 min, 20 marks, 0)
  - `DI-DATA-01`: 6 questions (30 min, 60 marks, 0)
- **Admin CRUD & Versioning Gaps:** No duplicate question ID/text validation on save, no publish/unpublish toggle or archive state, no exam duplication endpoint, no version snapshots so editing an exam mutates historical attempts' question text/keys.

## 7. Exam Engine, Timer, Autosave & Scoring

- **Server Timer:** `Attempt.expiresAt` is set on creation and enforced via `heartbeat` and `submit`.
- **Grading (`server/src/services/grading.service.ts`):**
  - **Finding (High):** `maxScore` is hardcoded to `totalQuestions` (1 mark/question) instead of honoring `exam.totalMarks` or per-question marks (`marks` / `negativeMarks`). For `SSC-CGL-01` (`totalMarks: 200`, 10 questions), `maxScore` returned 10 instead of 200.
  - **Finding (High):** `POST /api/attempts/:id/submit` has no idempotency key support — retrying after a transient network failure returns `409 already_submitted` instead of returning the graded result.
  - **Finding (High):** `useExamStore.resetExam()` resets local UI state without creating a new server `Attempt`, leaving the closed `attemptId` active.
  - **Finding (Medium):** `Header.tsx` renders an `Exam` / `Practice` mode switcher during an active exam.

## 8. Accessibility & Visual Theme Audit

- **Themes (`src/styles/theme.css`):** Currently `teal-cream` (warm ivory `#F7F4EF`), `liquid-glass` (purple frosted glass with heavy `backdrop-filter` and gradients), `dark` (`#111315`), `high-contrast` (`#000000` / `#FFEE00`).
- **Gaps:**
  - Primary visual theme does not follow the calm academic direction (clean white/very light neutral surfaces, deep navy/royal blue primary actions, restrained teal accent, readable dark text).
  - `lineHeight` and `letterSpacing` exist in `usePreferencesStore.ts` state, **but `applyDOMStyles()` never applies them to the DOM**, nor is there a `reducedMotion` setting!
  - Preferences are only saved in `localStorage` and are not persisted per-user in MongoDB.
  - Voice recognition (`geminiVoiceService.ts` / `voiceCommandProcessor.ts`) selects/submits without explicit confirmation for ambiguous/critical actions like submission or option selection when requested.

## 9. Security Findings Summary

| Severity | Finding | Location | Remediation |
|---|---|---|---|
| **Critical** | Hardcoded credentials & auto-login backdoor (`[redacted legacy demo credentials]`) | `server/src/index.ts`, `auth.routes.ts`, `seed.ts`, `src/services/dataSource/api.ts` | Remove all hardcoded credentials, backdoors, and client-side login fallbacks; rotate compromised credentials/secrets. |
| **Critical** | `.env` file present in workspace with API keys & credentials | `.env` (untracked in git, present in ZIP) | Rotate all exposed API keys (`GEMINI_API_KEY`, `GROQ_API_KEY`, `BREVO_API_KEY`, `JWT_SECRET`, `MONGODB_URI`, `ADMIN_PASSWORD`, SMTP); update `.env.example` with placeholders only. |
| **High** | `VITE_GEMINI_API_KEY`, `VITE_GROQ_API_KEY`, `VITE_SARVAM_API_KEY` in `.env.example` | `.env.example` | Remove `VITE_*` secret placeholders from `.env.example`; keep secrets server-only. |
| **High** | Google OAuth missing `aud` verification | `server/src/routes/auth.routes.ts` | Verify `tokenInfo.aud === env.GOOGLE_CLIENT_ID` when configured. |
| **High** | Stateless refresh tokens with no revocation or rotation | `server/src/routes/auth.routes.ts`, `auth.service.ts` | Store hashed refresh tokens in DB (`RefreshToken` model), rotate on `/refresh`, revoke on `/logout` & password reset. |
| **High** | Registration OTP `devCode` exposed on console fallback | `server/src/routes/auth.routes.ts` | Never return `devCode` in production (`!env.isProd` only, and only when explicitly in dev/test). |
| **Medium** | Forgot-password returns `email`/`maskedEmail` only for valid accounts | `server/src/routes/auth.routes.ts` | Return uniform neutral response without revealing email existence. |
| **Medium** | Missing `AdminAuditLog` and `ProfileChangeAudit` | `server/src/models/`, `admin.routes.ts` | Add persistent audit collections for admin & profile mutations. |
| **Medium** | `express-rate-limit` missing specific OTP/password-reset/profile limiters & `req.body` strictness | `server/src/middleware/rateLimit.ts`, routes | Add strict Zod `.strict()` schemas and dedicated rate limiters for OTP/reset/profile endpoints. |
