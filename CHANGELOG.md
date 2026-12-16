# Changelog & Engineering Summary

## Summary of Decisions
- **Public Branding:** Standardized public-facing UI & titles on **Insight** while preserving internal `insight_*` storage keys, `insight_refresh` cookie, and package names to prevent breaking deployed resources.
- **Schema & Migration Strategy:** Added optional fields/subdocuments (`phone`, `preferredLanguage`, `status`, `deactivatedAt`, `accessibilityPreferences`, `RefreshToken`, `ProfileChangeAudit`, `AdminAuditLog`, exam `archived`/`version`/`instructions`/`accessibilityMetadata`, per-question `marks`/`negativeMarks`, attempt `examSnapshot`/`idempotencyKey`/`cachedResult`) in a backward-compatible way so legacy MongoDB documents continue loading safely.

## Files Added or Modified

### Shared & Documentation
- `shared/types.ts` — Extended theme, accessibility preference, profile audit, exam, question, and grade result contracts.
- `docs/PHASE1_AUDIT.md` — Phase 1 repository & security audit.
- `docs/SECURITY_ROTATION_CHECKLIST.md` — Secret rotation & remediation checklist (zero secrets stored).
- `docs/MANUAL_ACCESSIBILITY_CHECKLIST.md` — Accessibility verification evidence & manual test checklist.
- `.env.example`, `README.md`, `CHANGELOG.md` — Clean environment placeholders and setup guide.

### Backend (`server/src/`)
- `server/src/models/` — Created `RefreshToken.ts`, `ProfileChangeAudit.ts`, `AdminAuditLog.ts`; updated `User.ts`, `EmailVerification.ts`, `Exam.ts`, `Attempt.ts`, `index.ts`, `db.ts`.
- `server/src/services/auth.service.ts`, `question.service.ts`, `grading.service.ts`, `attempt.service.ts`, `emailService.ts` — Persisted refresh token rotation + reuse-detection revocation, authoritative per-question scoring & negative marking, attempt snapshot grading & review support.
- `server/src/middleware/requireAuth.ts`, `rateLimit.ts`, `server/src/index.ts` — Active account status check, `otpLimiter` + `sensitiveProfileLimiter`, API `Origin` CSRF guard, missing-seed-code incremental seeding.
- `server/src/routes/auth.routes.ts`, `attempts.routes.ts`, `admin.routes.ts`, `exams.routes.ts` — Removed credential bypass, enforced Google OAuth `aud`, anti-enumeration `/forgot-password`, `.strict()` validation, student profile/preference/OTP-email/phone/password/audit/deactivation endpoints, idempotent submit, snapshot isolation, `/attempts/:id/review`, duplicate/publish/archive/student-status admin endpoints, and duplicate question/option/alt-text guards.
- `server/src/seed.ts`, `server/src/catalogSeed.ts`, `server/src/data/` (`bankQuantAndDi.ts`, `bankReasoningAndEnglish.ts`, `bankGkScienceComputer.ts`, `bankExpandedPools.ts`, `bankExtraDomainPools.ts`) — Removed hardcoded student credential seeding; seeded **30 verified examinations and practice drills** containing **835 globally unique questions**.

### Frontend (`src/`)
- `index.html`, `src/styles/theme.css` — New `insight-light` calm academic theme (deep navy `#1E3A8A`, teal `#0F766E`, dark slate text `#0F172A`), `low-glare`, `dark`, and `high-contrast` modes, plus CSS hooks for `lineHeight`, `letterSpacing`, `reducedMotion`, and `focusHighlight`.
- `src/services/dataSource/` (`types.ts`, `api.ts`, `apiToken.ts`) — Removed localhost dev bypass, kept access token in memory + `sessionStorage` refresh fallback, wired profile/preferences/idempotencyKey/review/admin endpoints.
- `src/store/` (`useAuthStore.ts`, `usePreferencesStore.ts`, `useExamStore.ts`) — Database preference sync/reconciliation on login/bootstrap, profile management actions, autosave retry + visible `saveStatus`, `Idempotency-Key` submission, fixed `resetExam()` to start a real server attempt.
- `src/components/profile/StudentProfileView.tsx` — New My Profile & Edit Profile view (editable name/language/assistive profile, OTP email change, password re-auth phone/password change, profile audit timeline, deactivation confirmation, read-only official roll number & registration timestamp).
- `src/components/a11y/A11ySettingsModal.tsx`, `src/components/layout/Header.tsx`, `src/components/landing/` (`LandingHeader.tsx`, `LandingSections.tsx`), `src/components/catalog/ExamCatalogScreen.tsx`, `src/components/exam/` (`ExamScreen.tsx`, `DiagnosticReport.tsx`), `src/components/analytics/StudentAnalyticsView.tsx`, `src/components/auth/ForgotPasswordModal.tsx`, `src/components/admin/AdminPanel.tsx` — Theme/spacing UI, locked active exam mode indicator, save-status pill, catalog difficulty/duration/completion filters, CSV import (`src/utils/csvImport.ts`) & publish/archive/student-status controls.
- `src/utils/` (`assistantContext.ts`, `voiceCommandProcessor.ts`, `geminiVoiceService.ts`, `csvImport.ts`) — Voice confirmation guards before answer selection or submission, CSV parser & validator.

### QA Scripts (`scripts/`)
- `scripts/qa-integration.mjs` — Automated 14-check DB-backed integration & security suite.
- `scripts/qa-a11y-static.mjs` — Automated WCAG contrast ratio & semantic hook verifier.
- `scripts/qa-browser-a11y.mjs` — Headless Chromium `axe-core` & E2E verification script.

## Tests Executed & Results (Final Run)
- `npm run build:api` (`tsc -p tsconfig.json`) — **PASS** (exit code `0`).
- `npm run build` (`tsc -b && vite build`) — **PASS** (exit code `0`, 1968 modules transformed cleanly).
- `node server/dist/server/src/catalogSeed.js` (`validateCatalogIntegrity()`) — **PASS** (`ok: true`, `examCount: 30`, `questionCount: 835`, `errors: []`).
- `node scripts/qa-integration.mjs` against local MongoDB 9.0 + compiled Express server — **PASS (14/14 checks)**:
  1. Health check (`200`)
  2. Registration OTP dispatch, verification & signup
  3. Refresh token rotation & reuse-detection family revocation
  4. Forgot-password anti-enumeration response & full reset flow
  5. Student profile edit, preference DB persistence across logout/login, phone update & audit log
  6. Mass assignment rejection (`400` on `role`/`rollNumber`) & student/unauth RBAC rejection on admin routes
  7. Multi-user registration & admin Student Directory profile consistency
  8. Admin authentication & student roster visibility
  9. All 30 published tests loaded with >=25 unique valid questions/test and keys withheld before submit
  10. Attempt start/resume state preservation, `-0.5` negative marking scoring (`1.5 / 4`), idempotent submit, snapshot isolation after admin edit, IDOR blocking & private attempt history
  11. Bundle & source scan verifying zero leaked archive demo credentials
  12. Cross-origin CSRF `Origin` enforcement (`403`)
  13. OTP rate limiter headers & HTTP `429` enforcement
  14. CSV validator positive parse & malformed/duplicate row rejection
- `node scripts/qa-a11y-static.mjs` — **PASS**: verified mathematical contrast ratios (`>= 6.05:1` buttons, `>= 8.89:1` secondary text, `>= 12.98:1` primary text across `insight-light`, `low-glare`, `dark`, `high-contrast`), typography/motion/focus CSS rules, and semantic ARIA attributes.
- **Not Executed / Blocked in Sandbox:**
  - `npm run lint` (`oxlint`) — **FAILED** in this Windows environment due to missing optional native binary `@oxlint/binding-win32-x64-msvc`.
  - `node --experimental-websocket scripts/qa-browser-a11y.mjs` — **BLOCKED (`ETIMEDOUT` / WebSocket `1006`)** inside Windows AppContainer terminal sandbox because Edge/Chrome headless child renderer subprocesses cannot spawn inside the sandbox. Run on an unsandboxed host/CI environment.

## Rollback Instructions
1. **Frontend:** Re-deploy previous build artifact or revert theme `localStorage` key (`insight_a11y_prefs_v1`); old theme IDs (`teal-cream`, `liquid-glass`, `dark`, `high-contrast`) remain CSS-aliased for backward compatibility.
2. **Backend:** All new Mongoose fields have defaults or are optional; new collections (`refreshtokens`, `profilechangeaudits`, `adminauditlogs`) are purely additive and can be dropped without breaking prior read paths if rolling back the API version.
3. **Catalog Seed:** All seeded tests are keyed by unique `code`; re-running `npm run db:seed` safely upserts missing catalog entries without deleting custom admin exams.
