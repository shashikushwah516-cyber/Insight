# Security Remediation & Secret Rotation Checklist

> **Security Policy:** Never paste, commit, or log actual secret values in documentation, source code, or reports. Track rotation completion dates and operators here instead.

## 1. Exposed Credentials & Secrets Identified During Audit

The originally supplied project archive contained an untracked `.env` file and a compiled client bundle (`dist/assets/*`) containing a localhost development-only login shortcut and embedded credentials/provider keys. Treat every credential present in that archive or any prior build artifact as **compromised**.

## 2. Mandatory Secret Rotation Checklist

| Item | Location | Action Required | Status / Notes |
| :--- | :--- | :--- | :--- |
| MongoDB Atlas connection password / URI | `MONGODB_URI` (Server `.env` / host env) | Create a new database user / rotate password in MongoDB Atlas; restrict IP/network access list; delete old database password. | [ ] Rotate on deployment host |
| JWT signing secret | `JWT_SECRET` | Generate a new high-entropy random secret (`openssl rand -hex 48`); deploying it immediately invalidates all prior access tokens. | [ ] Rotate & redeploy |
| Refresh token secret | `REFRESH_SECRET` | Generate a new independent random secret (`openssl rand -hex 48`) and clear `RefreshToken` collection in MongoDB to revoke all active sessions. | [ ] Rotate & purge sessions |
| Administrator account password | `ADMIN_USERNAME` / `ADMIN_PASSWORD` + MongoDB `User` (`role: ADMIN`) | Set a new strong admin password in server environment variables; re-run bootstrap/update password hash for any existing admin documents in MongoDB. | [ ] Rotate & verify login |
| Legacy embedded demo student account | MongoDB `User` collection | Delete or deactivate any previously seeded demo student account using the leaked archive email/password and clear its refresh tokens. | [x] Auto-seeding removed from `seed.ts` & `client`; [ ] Purge legacy DB record if present |
| Email / SMTP / Transactional Mail keys | `BREVO_API_KEY`, `RESEND_API_KEY`, `SMTP_PASS` | Revoke previous API keys/app passwords in Brevo, Resend, and Google Workspace; issue fresh keys restricted to sending domain. | [ ] Rotate in mail provider |
| Google OAuth Client Secret (if configured) | Google Cloud Console | Verify `GOOGLE_CLIENT_ID` (public client ID) has exact authorized origins and check Cloud Console for any secret exposure; audit `aud` claim validation. | [x] Server enforces `aud` match |
| Gemini & Groq API Keys | `GEMINI_API_KEY`, `GROQ_API_KEY` | Revoke exposed provider keys in Google AI Studio and Groq Console; issue new server-only keys with quota alerts. Never prefix with `VITE_`. | [ ] Rotate in AI consoles |

## 3. Code & Repository Hardening Completed

- Removed hardcoded credential login bypass and demo credentials from frontend source (`src/services/dataSource/api.ts`) and rebuilt `dist/` (verified zero matches in `dist/assets/*.js`).
- Removed automatic seeding of a demo student/admin password in `server/src/seed.ts`.
- Gated OTP/reset `devCode` out of forgot-password responses to prevent unauthenticated account enumeration or OTP interception; restricted registration OTP `devCode` strictly to `!env.isProd` console-fallback mode.
- Moved refresh-token tracking to MongoDB (`RefreshToken` model) with SHA-256 hashing, per-use rotation, and full-family revocation on replay/reuse detection.
- Added API `Origin` CSRF guard, `.strict()` Zod request validation, ownership & status enforcement on `requireAuth`, `otpLimiter`, and `sensitiveProfileLimiter`.
- Removed `VITE_*` secret placeholders from `.env.example`.

## 4. Pre-Deployment Verification

- Confirm `.env` is ignored (`git status` / `git ls-files .env` returns empty) and run a secret scanner across commit history before pushing to remote.
- Confirm `NODE_ENV=production`, `ALLOWED_ORIGINS` is set to exact production origins, and HTTPS/TLS is active so `insight_refresh` cookies carry the `Secure` attribute.
