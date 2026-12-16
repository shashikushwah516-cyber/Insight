import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { env } from '../env.js';
import {
  User,
  PasswordReset,
  EmailVerification,
  RefreshToken,
  ProfileChangeAudit,
} from '../models/index.js';
import { sendPasswordResetEmail, sendRegistrationOtpEmail } from '../services/emailService.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { authLimiter, otpLimiter, sensitiveProfileLimiter } from '../middleware/rateLimit.js';
import {
  clearRefreshCookie,
  hashPassword,
  hashToken,
  issuePersistedRefreshToken,
  REFRESH_COOKIE,
  revokeAllUserRefreshTokens,
  revokeRefreshTokenByRaw,
  setRefreshCookie,
  signAccessToken,
  toUserProfile,
  verifyPassword,
  verifyRefreshToken,
} from '../services/auth.service.js';
import type { AuthResult } from '../../../shared/types.js';

export const authRouter = Router();

function isGoogleEmail(email: string): boolean {
  const clean = email.trim().toLowerCase();
  return clean.endsWith('@gmail.com') || clean.endsWith('@googlemail.com');
}

const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(120),
    rollNumber: z.string().trim().min(2).max(40),
    password: z.string().min(8, 'Password must be at least 8 characters.').max(200),
    accessibilityPreference: z
      .enum(['Screen Reader', 'High Contrast', 'Low Vision', 'Standard'])
      .optional(),
    inviteCode: z.string().trim().optional(),
    verificationToken: z.string().trim().min(1, 'Google Mail verification token is required.'),
  })
  .strict();

const loginSchema = z
  .object({
    identifier: z.string().trim().min(2).max(120),
    password: z.string().min(1).max(200),
  })
  .strict();

const preferencesPatchSchema = z
  .object({
    theme: z
      .enum([
        'arctic-blue',
        'sage-green',
        'lavender-calm',
        'midnight-navy',
        'insight-light',
        'teal-cream',
        'low-glare',
        'liquid-glass',
        'dark',
        'high-contrast',
      ])
      .optional(),
    fontSize: z.union([z.literal(100), z.literal(125), z.literal(150), z.literal(175), z.literal(200)]).optional(),
    lineHeight: z.enum(['normal', 'relaxed', 'loose']).optional(),
    letterSpacing: z.enum(['normal', 'wide', 'wider']).optional(),
    dyslexicFont: z.boolean().optional(),
    reducedMotion: z.boolean().optional(),
    focusHighlight: z.boolean().optional(),
    ttsEnabled: z.boolean().optional(),
    ttsRate: z.number().min(0.5).max(2.5).optional(),
    ttsPitch: z.number().min(0.5).max(2.0).optional(),
    ttsVoice: z.string().max(120).optional(),
    autoReadOnNavigate: z.boolean().optional(),
    soundEffectsEnabled: z.boolean().optional(),
    audioFeedbackEnabled: z.boolean().optional(),
    earconsEnabled: z.boolean().optional(),
    hapticEnabled: z.boolean().optional(),
    acousticStagingEnabled: z.boolean().optional(),
  })
  .strict();

async function issueSession(
  req: Request,
  res: Response,
  user: Parameters<typeof toUserProfile>[0],
  existingFamilyId?: string
): Promise<void> {
  const accessToken = signAccessToken(user);
  const { token: refreshToken } = await issuePersistedRefreshToken(user, req, existingFamilyId);
  const result: AuthResult = {
    user: toUserProfile(user),
    tokens: {
      accessToken,
      refreshToken,
      expiresIn: env.ACCESS_TOKEN_TTL,
    },
  };
  setRefreshCookie(res, refreshToken);
  res.json(result);
}

/**
 * POST /api/auth/send-registration-otp
 */
authRouter.post(
  '/send-registration-otp',
  otpLimiter,
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        email: z.string().trim().email('Invalid email address format.').max(120),
        name: z.string().trim().max(80).optional(),
      })
      .strict()
      .parse(req.body);

    const cleanEmail = body.email.toLowerCase();

    if (!isGoogleEmail(cleanEmail)) {
      throw new HttpError(
        400,
        'invalid_email_domain',
        'Only authenticated Google Mail (@gmail.com) addresses are permitted for registration.'
      );
    }

    const existing = await User.findOne({ email: cleanEmail }).select('_id').lean().exec();
    if (existing) {
      throw new HttpError(
        409,
        'already_registered',
        'That Google Mail address is already registered. Please sign in instead.'
      );
    }

    const recentVerification = await EmailVerification.findOne({
      email: cleanEmail,
      purpose: 'register',
    })
      .sort({ createdAt: -1 })
      .lean()
      .exec();

    if (recentVerification && (recentVerification as { createdAt?: Date }).createdAt) {
      const elapsedMs =
        Date.now() - new Date((recentVerification as { createdAt: Date }).createdAt).getTime();
      const COOLDOWN_MS = 60 * 1000;
      if (elapsedMs < COOLDOWN_MS) {
        const remainingSeconds = Math.ceil((COOLDOWN_MS - elapsedMs) / 1000);
        throw new HttpError(
          429,
          'cooldown_active',
          `Please wait ${remainingSeconds} second${remainingSeconds === 1 ? '' : 's'} before requesting a new verification code.`
        );
      }
    }

    const otpCode = crypto.randomInt(100000, 999999).toString();
    const salt = crypto.randomBytes(16).toString('hex');
    const codeHash = crypto.createHash('sha256').update(otpCode + salt).digest('hex') + ':' + salt;
    const verificationToken = crypto.randomBytes(32).toString('hex');

    await EmailVerification.deleteMany({ email: cleanEmail, purpose: 'register' });
    await EmailVerification.create({
      email: cleanEmail,
      purpose: 'register',
      codeHash,
      verificationToken,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    const delivery = await sendRegistrationOtpEmail(cleanEmail, body.name || 'Candidate', otpCode);

    res.json({
      ok: true,
      message: 'Verification code sent to your Google Mail address.',
      verificationToken,
      isDevFallback: !env.isProd && delivery.mode === 'console',
      devCode: !env.isProd && delivery.mode === 'console' ? otpCode : undefined,
    });
  })
);

/**
 * POST /api/auth/verify-registration-otp
 */
authRouter.post(
  '/verify-registration-otp',
  otpLimiter,
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        email: z.string().trim().email().max(120),
        code: z.string().trim().length(6, 'Verification code must be exactly 6 digits.'),
        verificationToken: z.string().trim().min(1, 'Verification token is required.').max(128),
      })
      .strict()
      .parse(req.body);

    const cleanEmail = body.email.toLowerCase();
    const record = await EmailVerification.findOne({
      email: cleanEmail,
      purpose: 'register',
      verificationToken: body.verificationToken,
    }).exec();

    if (!record || record.expiresAt < new Date()) {
      throw new HttpError(
        400,
        'expired_code',
        'Verification code has expired. Please request a new code.'
      );
    }

    if (record.attempts >= 5) {
      throw new HttpError(
        429,
        'too_many_attempts',
        'Too many incorrect attempts. Please request a new verification code.'
      );
    }

    const [hash, salt] = record.codeHash.split(':');
    const expected = crypto.createHash('sha256').update(body.code.trim() + salt).digest('hex');

    if (expected !== hash) {
      record.attempts += 1;
      await record.save();
      throw new HttpError(
        400,
        'invalid_code',
        'Invalid 6-digit verification code. Please check your Gmail and try again.'
      );
    }

    record.verified = true;
    await record.save();

    res.json({
      ok: true,
      verified: true,
      message: 'Google Mail address successfully verified.',
      verificationToken: record.verificationToken,
    });
  })
);

/** POST /api/auth/register */
authRouter.post(
  '/register',
  authLimiter,
  asyncHandler(async (req, res) => {
    const body = registerSchema.parse(req.body);

    if (env.inviteCodes && env.inviteCodes.length > 0) {
      if (!body.inviteCode || !env.inviteCodes.includes(body.inviteCode)) {
        throw new HttpError(403, 'invite_required', 'A valid invite code is required to register.');
      }
    }

    const email = body.email.toLowerCase();

    if (!isGoogleEmail(email)) {
      throw new HttpError(
        400,
        'invalid_email_domain',
        'Only authenticated Google Mail (@gmail.com) addresses are permitted for registration.'
      );
    }

    const verification = await EmailVerification.findOne({
      email,
      purpose: 'register',
      verificationToken: body.verificationToken,
      verified: true,
      expiresAt: { $gt: new Date() },
    }).exec();

    if (!verification) {
      throw new HttpError(
        400,
        'unverified_email',
        'Your Google Mail address has not been verified yet. Please enter the 6-digit verification code sent to your email.'
      );
    }

    const existing = await User.findOne({ $or: [{ email }, { rollNumber: body.rollNumber }] })
      .select('_id')
      .lean()
      .exec();
    if (existing) {
      throw new HttpError(
        409,
        'already_registered',
        'That Google Mail address or roll number is already registered. Please sign in instead.'
      );
    }

    const user = await User.create({
      name: body.name,
      email,
      rollNumber: body.rollNumber,
      passwordHash: await hashPassword(body.password),
      accessibilityPreference: body.accessibilityPreference ?? null,
      isGoogleAuthenticated: true,
      emailVerified: true,
      role: 'STUDENT',
      status: 'active',
    });

    await EmailVerification.deleteMany({ email, purpose: 'register' });

    await issueSession(req, res, user);
  })
);

/** GET /api/auth/google/config */
authRouter.get(
  '/google/config',
  asyncHandler(async (_req, res) => {
    const clientId = (env.GOOGLE_CLIENT_ID || '').trim();
    res.json({
      configured: Boolean(clientId),
      clientId,
    });
  })
);

/** POST /api/auth/google */
authRouter.post(
  '/google',
  authLimiter,
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        credential: z.string().min(1, 'Google credential token is required.').max(4096),
        tokenType: z.enum(['id_token', 'access_token']).optional(),
        accessibilityPreference: z
          .enum(['Screen Reader', 'High Contrast', 'Low Vision', 'Standard'])
          .optional(),
      })
      .strict()
      .parse(req.body);

    const configuredClientId = (env.GOOGLE_CLIENT_ID || '').trim();
    if (!configuredClientId) {
      throw new HttpError(
        503,
        'google_oauth_unconfigured',
        'Google Sign-In is not configured on this server.'
      );
    }

    let tokenInfo: Record<string, unknown> | null = null;
    let lastError = '';

    if (
      body.tokenType === 'access_token' ||
      (!body.credential.includes('.') && body.credential.startsWith('ya29.'))
    ) {
      try {
        const infoRes = await fetch(
          `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(body.credential)}`
        );
        const uRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${body.credential}` },
        });
        if (infoRes.ok && uRes.ok) {
          const infoJson = (await infoRes.json()) as Record<string, unknown>;
          const userJson = (await uRes.json()) as Record<string, unknown>;
          tokenInfo = { ...userJson, aud: infoJson.aud ?? infoJson.azp };
        }
      } catch (err: unknown) {
        lastError = err instanceof Error ? err.message : String(err);
      }
    }

    if (!tokenInfo) {
      try {
        const gRes = await fetch(
          `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(body.credential)}`
        );
        if (gRes.ok) {
          tokenInfo = (await gRes.json()) as Record<string, unknown>;
        } else {
          lastError = `Status ${gRes.status} on id_token`;
        }
      } catch (err: unknown) {
        lastError = err instanceof Error ? err.message : String(err);
      }
    }

    if (!tokenInfo || (!tokenInfo.email && !tokenInfo.sub)) {
      console.warn('[insight-auth] Google token validation error:', lastError);
      throw new HttpError(401, 'invalid_google_token', 'Invalid or expired Google credential.');
    }

    // Enforce audience binding to prevent confused-deputy token acceptance
    if (tokenInfo.aud && String(tokenInfo.aud) !== configuredClientId) {
      throw new HttpError(401, 'invalid_google_audience', 'Google token audience mismatch.');
    }

    const googleEmail = String(tokenInfo.email || '').trim().toLowerCase();
    const isEmailVerified =
      tokenInfo.email_verified === 'true' ||
      tokenInfo.email_verified === true ||
      tokenInfo.verified_email === true;

    if (!googleEmail || !isEmailVerified) {
      throw new HttpError(
        403,
        'unverified_google_email',
        'Your Google account does not have a verified email address.'
      );
    }

    let user = await User.findOne({
      $or: [{ email: googleEmail }, { googleId: String(tokenInfo.sub) }],
    }).exec();

    if (user) {
      if ((user as { status?: string }).status === 'deactivated') {
        throw new HttpError(403, 'account_deactivated', 'This account has been deactivated.');
      }
      if (!user.googleId && tokenInfo.sub) user.googleId = String(tokenInfo.sub);
      user.isGoogleAuthenticated = true;
      user.emailVerified = true;
      await user.save();
      await issueSession(req, res, user);
      return;
    }

    const candidateName = String(tokenInfo.name || tokenInfo.given_name || 'Google Candidate').slice(0, 80);

    let assignedRoll = `IN-G${crypto.randomInt(1000, 9999)}`;
    while (await User.findOne({ rollNumber: assignedRoll }).select('_id').lean().exec()) {
      assignedRoll = `IN-G${crypto.randomInt(1000, 9999)}`;
    }

    const randomPass = crypto.randomBytes(32).toString('hex');
    const passwordHash = await hashPassword(randomPass);

    user = await User.create({
      name: candidateName,
      email: googleEmail,
      rollNumber: assignedRoll,
      passwordHash,
      accessibilityPreference: body.accessibilityPreference ?? null,
      isGoogleAuthenticated: true,
      emailVerified: true,
      googleId: tokenInfo.sub ? String(tokenInfo.sub) : undefined,
      role: 'STUDENT',
      status: 'active',
    });

    await issueSession(req, res, user);
  })
);

/** POST /api/auth/login */
authRouter.post(
  '/login',
  authLimiter,
  asyncHandler(async (req, res) => {
    const body = loginSchema.parse(req.body);
    const identifier = body.identifier.trim();
    const cleanLower = identifier.toLowerCase();

    let user = await User.findOne({
      role: 'STUDENT',
      $or: [{ email: cleanLower }, { rollNumber: identifier }, { rollNumber: identifier.toUpperCase() }],
    }).exec();

    if (!user) {
      const adminUser = await User.findOne({ email: cleanLower, role: 'ADMIN' })
        .select('_id')
        .lean()
        .exec();
      if (adminUser) {
        throw new HttpError(
          403,
          'examiner_account',
          'This email is registered as an Examiner/Admin. Please use the Examiner / Admin Studio login.'
        );
      }
    }

    const DUMMY = '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidinv';
    const hash = user?.passwordHash ?? DUMMY;
    const ok = await verifyPassword(body.password, hash);

    if (!user || !ok) {
      throw new HttpError(
        401,
        'invalid_credentials',
        'Invalid credentials. Please verify your email or roll number and password.'
      );
    }

    if ((user as { status?: string }).status === 'deactivated') {
      throw new HttpError(
        403,
        'account_deactivated',
        'This student account has been deactivated. Contact your administrator to reactivate it.'
      );
    }

    await issueSession(req, res, user);
  })
);

/**
 * POST /api/auth/refresh
 *
 * Rotates refresh tokens on every use and detects reuse of revoked tokens.
 */
authRouter.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const cookieToken = req.cookies?.[REFRESH_COOKIE];
    const bodyToken = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken.trim() : null;
    const headerToken = req.headers['x-refresh-token'];
    const rawHeader = typeof headerToken === 'string' ? headerToken.trim() : null;

    const token = cookieToken || bodyToken || rawHeader;
    if (typeof token !== 'string' || !token) {
      throw new HttpError(401, 'no_session', 'No active session.');
    }

    const payload = verifyRefreshToken(token);
    if (!payload) {
      clearRefreshCookie(res);
      throw new HttpError(401, 'session_expired', 'Session expired. Please sign in again.');
    }

    const stored = await RefreshToken.findOne({ tokenId: payload.jti }).exec();
    if (!stored || stored.tokenHash !== hashToken(token)) {
      clearRefreshCookie(res);
      throw new HttpError(401, 'session_expired', 'Session expired. Please sign in again.');
    }

    // Reuse detection: if an already-revoked refresh token is replayed, revoke the entire token family.
    if (stored.revokedAt) {
      await RefreshToken.updateMany(
        { familyId: stored.familyId, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      ).exec();
      clearRefreshCookie(res);
      throw new HttpError(401, 'session_expired', 'Session invalidated. Please sign in again.');
    }

    if (stored.expiresAt < new Date()) {
      clearRefreshCookie(res);
      throw new HttpError(401, 'session_expired', 'Session expired. Please sign in again.');
    }

    const user = await User.findById(payload.sub).exec();
    if (!user || (user as { status?: string }).status === 'deactivated') {
      clearRefreshCookie(res);
      throw new HttpError(401, 'session_expired', 'Session expired. Please sign in again.');
    }

    const accessToken = signAccessToken(user);
    const rotated = await issuePersistedRefreshToken(user, req, stored.familyId);
    stored.revokedAt = new Date();
    stored.replacedByTokenId = rotated.jti;
    await stored.save();

    setRefreshCookie(res, rotated.token);
    res.json({
      user: toUserProfile(user),
      tokens: { accessToken, refreshToken: rotated.token, expiresIn: env.ACCESS_TOKEN_TTL },
    } satisfies AuthResult);
  })
);

/** POST /api/auth/admin-login */
authRouter.post(
  '/admin-login',
  authLimiter,
  asyncHandler(async (req, res) => {
    const { username, password } = z
      .object({
        username: z.string().trim().min(1).max(80),
        password: z.string().min(1).max(200),
      })
      .strict()
      .parse(req.body);

    const cleanUser = username.trim().toLowerCase();

    const user = await User.findOne({
      username: cleanUser,
      role: 'ADMIN',
    }).exec();

    const DUMMY = '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidinv';
    const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY);

    if (!user || !ok) {
      throw new HttpError(401, 'invalid_credentials', 'Invalid administrator credentials.');
    }

    await issueSession(req, res, user);
  })
);

/** GET /api/auth/me */
authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user!.id).exec();
    if (!user) throw new HttpError(404, 'not_found', 'Account not found.');
    res.json({ user: toUserProfile(user) });
  })
);

/**
 * PATCH /api/auth/profile
 *
 * Allows the authenticated user to update allowed personal details:
 * - display name (`name`)
 * - preferred language (`preferredLanguage`)
 * - primary accessibility profile (`accessibilityPreference`)
 * - granular accessibility preferences (`accessibilityPreferences`)
 *
 * Immutable/protected fields (`role`, `rollNumber`, `email`, `_id`) are rejected by `.strict()`.
 */
authRouter.patch(
  '/profile',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        name: z.string().trim().min(2, 'Display name must be at least 2 characters.').max(80).optional(),
        preferredLanguage: z.enum(['en', 'hi']).optional(),
        accessibilityPreference: z
          .enum(['Screen Reader', 'High Contrast', 'Low Vision', 'Standard'])
          .nullable()
          .optional(),
        accessibilityPreferences: preferencesPatchSchema.optional(),
      })
      .strict()
      .parse(req.body);

    const user = await User.findById(req.user!.id).exec();
    if (!user) throw new HttpError(404, 'not_found', 'Account not found.');

    const changedFields: string[] = [];

    if (body.name !== undefined && body.name !== user.name) {
      user.name = body.name;
      changedFields.push('name');
    }

    if (body.preferredLanguage !== undefined && body.preferredLanguage !== (user as any).preferredLanguage) {
      (user as any).preferredLanguage = body.preferredLanguage;
      changedFields.push('preferredLanguage');
    }

    if (
      body.accessibilityPreference !== undefined &&
      body.accessibilityPreference !== user.accessibilityPreference
    ) {
      user.accessibilityPreference = body.accessibilityPreference;
      changedFields.push('accessibilityPreference');
    }

    if (body.accessibilityPreferences !== undefined) {
      const current = ((user as any).accessibilityPreferences?.toObject?.() ??
        (user as any).accessibilityPreferences ??
        {}) as Record<string, unknown>;
      (user as any).accessibilityPreferences = {
        ...current,
        ...body.accessibilityPreferences,
      };
      changedFields.push('accessibilityPreferences');
    }

    if (changedFields.length > 0) {
      await user.save();
      await ProfileChangeAudit.create({
        userId: user._id,
        actorId: user._id,
        actorRole: user.role,
        action:
          changedFields.length === 1 && changedFields[0] === 'accessibilityPreferences'
            ? 'PREFERENCES_UPDATE'
            : 'PROFILE_UPDATE',
        changedFields,
        summary: `Updated ${changedFields.join(', ')}`,
        ip: String(req.ip ?? '').slice(0, 64),
      });
    }

    res.json({ ok: true, user: toUserProfile(user), changedFields });
  })
);

/**
 * PATCH /api/auth/preferences
 * Syncs accessibility preferences to MongoDB for the authenticated user.
 */
authRouter.patch(
  '/preferences',
  requireAuth,
  asyncHandler(async (req, res) => {
    const prefs = preferencesPatchSchema.parse(req.body);
    const user = await User.findById(req.user!.id).exec();
    if (!user) throw new HttpError(404, 'not_found', 'Account not found.');

    const current = ((user as any).accessibilityPreferences?.toObject?.() ??
      (user as any).accessibilityPreferences ??
      {}) as Record<string, unknown>;
    (user as any).accessibilityPreferences = {
      ...current,
      ...prefs,
    };
    await user.save();

    res.json({ ok: true, user: toUserProfile(user) });
  })
);

/**
 * POST /api/auth/profile/send-email-otp
 * Initiates verified email change by sending an OTP to the new email address.
 * Requires current password re-authentication.
 */
authRouter.post(
  '/profile/send-email-otp',
  requireAuth,
  sensitiveProfileLimiter,
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        newEmail: z.string().trim().email('Please provide a valid email address.').max(120),
        currentPassword: z.string().min(1, 'Current password is required.'),
      })
      .strict()
      .parse(req.body);

    const user = await User.findById(req.user!.id).exec();
    if (!user) throw new HttpError(404, 'not_found', 'Account not found.');

    const ok = await verifyPassword(body.currentPassword, user.passwordHash);
    if (!ok) {
      throw new HttpError(401, 'invalid_password', 'Current password is incorrect.');
    }

    const cleanEmail = body.newEmail.toLowerCase();
    if (cleanEmail === user.email) {
      throw new HttpError(400, 'same_email', 'New email must differ from your current email.');
    }
    if (!isGoogleEmail(cleanEmail)) {
      throw new HttpError(
        400,
        'invalid_email_domain',
        'Email updates must use a valid @gmail.com address.'
      );
    }

    const exists = await User.findOne({ email: cleanEmail, _id: { $ne: user._id } })
      .select('_id')
      .lean()
      .exec();
    if (exists) {
      throw new HttpError(409, 'email_in_use', 'That email address is already linked to another account.');
    }

    const otpCode = crypto.randomInt(100000, 999999).toString();
    const salt = crypto.randomBytes(16).toString('hex');
    const codeHash = crypto.createHash('sha256').update(otpCode + salt).digest('hex') + ':' + salt;
    const verificationToken = crypto.randomBytes(32).toString('hex');

    await EmailVerification.deleteMany({ userId: user._id, purpose: 'change_email' });
    await EmailVerification.create({
      email: cleanEmail,
      purpose: 'change_email',
      userId: user._id,
      codeHash,
      verificationToken,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    const delivery = await sendRegistrationOtpEmail(cleanEmail, user.name, otpCode);
    res.json({
      ok: true,
      message: 'Verification code sent to your new email address.',
      verificationToken,
      isDevFallback: !env.isProd && delivery.mode === 'console',
      devCode: !env.isProd && delivery.mode === 'console' ? otpCode : undefined,
    });
  })
);

/**
 * POST /api/auth/profile/change-email
 * Completes email change once the OTP sent to the new address is verified.
 */
authRouter.post(
  '/profile/change-email',
  requireAuth,
  sensitiveProfileLimiter,
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        newEmail: z.string().trim().email().max(120),
        code: z.string().trim().length(6, 'Verification code must be 6 digits.'),
        verificationToken: z.string().trim().min(1).max(128),
      })
      .strict()
      .parse(req.body);

    const cleanEmail = body.newEmail.toLowerCase();
    const record = await EmailVerification.findOne({
      email: cleanEmail,
      purpose: 'change_email',
      userId: req.user!.id,
      verificationToken: body.verificationToken,
    }).exec();

    if (!record || record.expiresAt < new Date()) {
      throw new HttpError(400, 'expired_code', 'Verification code has expired. Please request a new one.');
    }

    if (record.attempts >= 5) {
      throw new HttpError(429, 'too_many_attempts', 'Too many incorrect attempts.');
    }

    const [hash, salt] = record.codeHash.split(':');
    const expected = crypto.createHash('sha256').update(body.code.trim() + salt).digest('hex');
    if (expected !== hash) {
      record.attempts += 1;
      await record.save();
      throw new HttpError(400, 'invalid_code', 'Invalid 6-digit verification code.');
    }

    const exists = await User.findOne({ email: cleanEmail, _id: { $ne: req.user!.id } })
      .select('_id')
      .lean()
      .exec();
    if (exists) {
      throw new HttpError(409, 'email_in_use', 'That email address is already registered.');
    }

    const user = await User.findById(req.user!.id).exec();
    if (!user) throw new HttpError(404, 'not_found', 'Account not found.');

    user.email = cleanEmail;
    user.emailVerified = true;
    await user.save();

    await EmailVerification.deleteMany({ userId: user._id, purpose: 'change_email' });
    await ProfileChangeAudit.create({
      userId: user._id,
      actorId: user._id,
      actorRole: user.role,
      action: 'EMAIL_CHANGE',
      changedFields: ['email'],
      summary: 'Verified email address updated',
      ip: String(req.ip ?? '').slice(0, 64),
    });

    res.json({ ok: true, user: toUserProfile(user) });
  })
);

/**
 * POST /api/auth/profile/change-phone
 * Updates candidate phone number after password re-authentication.
 */
authRouter.post(
  '/profile/change-phone',
  requireAuth,
  sensitiveProfileLimiter,
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        phone: z
          .string()
          .trim()
          .regex(/^\+?[0-9\s\-()]{7,20}$/, 'Enter a valid phone number (7 to 20 characters).'),
        currentPassword: z.string().min(1, 'Current password is required to update phone number.'),
      })
      .strict()
      .parse(req.body);

    const user = await User.findById(req.user!.id).exec();
    if (!user) throw new HttpError(404, 'not_found', 'Account not found.');

    const ok = await verifyPassword(body.currentPassword, user.passwordHash);
    if (!ok) {
      throw new HttpError(401, 'invalid_password', 'Current password is incorrect.');
    }

    const normalized = body.phone.replace(/[\s\-()]+/g, '');
    if (!/^\+?[0-9]{7,15}$/.test(normalized)) {
      throw new HttpError(400, 'invalid_phone', 'Phone number must contain 7 to 15 digits.');
    }

    (user as any).phone = normalized;
    await user.save();

    await ProfileChangeAudit.create({
      userId: user._id,
      actorId: user._id,
      actorRole: user.role,
      action: 'PHONE_CHANGE',
      changedFields: ['phone'],
      summary: 'Contact phone number updated',
      ip: String(req.ip ?? '').slice(0, 64),
    });

    res.json({ ok: true, user: toUserProfile(user) });
  })
);

/**
 * POST /api/auth/profile/change-password
 * Updates password after verifying current password, revokes older refresh tokens.
 */
authRouter.post(
  '/profile/change-password',
  requireAuth,
  sensitiveProfileLimiter,
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        currentPassword: z.string().min(1, 'Current password is required.'),
        newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(200),
      })
      .strict()
      .parse(req.body);

    if (body.currentPassword === body.newPassword) {
      throw new HttpError(400, 'same_password', 'New password must be different from current password.');
    }

    const user = await User.findById(req.user!.id).exec();
    if (!user) throw new HttpError(404, 'not_found', 'Account not found.');

    const ok = await verifyPassword(body.currentPassword, user.passwordHash);
    if (!ok) {
      throw new HttpError(401, 'invalid_password', 'Current password is incorrect.');
    }

    user.passwordHash = await hashPassword(body.newPassword);
    await user.save();

    await revokeAllUserRefreshTokens(String(user._id));

    await ProfileChangeAudit.create({
      userId: user._id,
      actorId: user._id,
      actorRole: user.role,
      action: 'PASSWORD_CHANGE',
      changedFields: ['passwordHash'],
      summary: 'Account password changed',
      ip: String(req.ip ?? '').slice(0, 64),
    });

    await issueSession(req, res, user);
  })
);

/**
 * GET /api/auth/profile/audit
 * Returns non-sensitive profile change history for the signed-in user.
 */
authRouter.get(
  '/profile/audit',
  requireAuth,
  asyncHandler(async (req, res) => {
    const entries = await ProfileChangeAudit.find({ userId: req.user!.id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean()
      .exec();

    res.json({
      entries: entries.map((e) => ({
        id: String(e._id),
        actorId: String(e.actorId),
        actorRole: e.actorRole,
        action: e.action,
        changedFields: e.changedFields ?? [],
        summary: e.summary ?? '',
        createdAt: e.createdAt ? new Date(e.createdAt).toISOString() : new Date().toISOString(),
      })),
    });
  })
);

/**
 * POST /api/auth/profile/deactivate
 * Allows a student to deactivate their account after password re-authentication and explicit confirmation.
 * Retention: exam attempt records are retained for institutional integrity unless purged by admin policy.
 */
authRouter.post(
  '/profile/deactivate',
  requireAuth,
  sensitiveProfileLimiter,
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        currentPassword: z.string().min(1, 'Current password is required.'),
        confirmation: z.literal('DEACTIVATE'),
      })
      .strict()
      .parse(req.body);

    if (req.user!.role === 'ADMIN') {
      throw new HttpError(403, 'admin_cannot_self_deactivate', 'Administrators cannot self-deactivate.');
    }

    const user = await User.findById(req.user!.id).exec();
    if (!user) throw new HttpError(404, 'not_found', 'Account not found.');

    const ok = await verifyPassword(body.currentPassword, user.passwordHash);
    if (!ok) {
      throw new HttpError(401, 'invalid_password', 'Current password is incorrect.');
    }

    (user as any).status = 'deactivated';
    (user as any).deactivatedAt = new Date();
    await user.save();

    await revokeAllUserRefreshTokens(String(user._id));
    clearRefreshCookie(res);

    await ProfileChangeAudit.create({
      userId: user._id,
      actorId: user._id,
      actorRole: user.role,
      action: 'ACCOUNT_DEACTIVATE',
      changedFields: ['status', 'deactivatedAt'],
      summary: 'Candidate requested account deactivation',
      ip: String(req.ip ?? '').slice(0, 64),
    });

    res.json({
      ok: true,
      message: 'Your account has been deactivated. Exam attempt records are retained per institutional policy.',
    });
  })
);

/** POST /api/auth/logout */
authRouter.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const cookieToken = req.cookies?.[REFRESH_COOKIE];
    const bodyToken = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken.trim() : null;
    const headerToken = typeof req.headers['x-refresh-token'] === 'string'
      ? req.headers['x-refresh-token'].trim()
      : null;

    const raw = cookieToken || bodyToken || headerToken;
    if (typeof raw === 'string' && raw) {
      await revokeRefreshTokenByRaw(raw);
    }
    clearRefreshCookie(res);
    res.json({ ok: true });
  })
);

/**
 * POST /api/auth/forgot-password
 * Uniform neutral response to prevent account enumeration.
 */
authRouter.post(
  '/forgot-password',
  otpLimiter,
  asyncHandler(async (req, res) => {
    const { identifier, portal } = z
      .object({
        identifier: z.string().trim().min(1, 'Identifier is required.').max(120),
        portal: z.enum(['student', 'admin']).default('student'),
      })
      .strict()
      .parse(req.body);

    const cleanIdent = identifier.toLowerCase();

    const user =
      portal === 'admin'
        ? await User.findOne({
            role: 'ADMIN',
            $or: [{ email: cleanIdent }, { username: cleanIdent }, { rollNumber: cleanIdent.toUpperCase() }],
          }).exec()
        : await User.findOne({
            role: 'STUDENT',
            status: { $ne: 'deactivated' },
            $or: [
              { email: cleanIdent },
              { rollNumber: cleanIdent.toUpperCase() },
              { rollNumber: cleanIdent },
            ],
          }).exec();

    const neutralMessage =
      'If an account matches those details, a verification code has been dispatched to the registered email.';

    if (!user) {
      res.json({ ok: true, message: neutralMessage });
      return;
    }

    await PasswordReset.deleteMany({ email: user.email }).exec();

    const verificationCode = crypto.randomInt(100000, 999999).toString();
    const resetToken = crypto.randomBytes(32).toString('hex');
    const codeHash = await hashPassword(verificationCode);

    await PasswordReset.create({
      email: user.email,
      codeHash,
      resetToken,
      role: user.role,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    });

    await sendPasswordResetEmail(user.email, user.name, verificationCode, resetToken, portal);

    res.json({ ok: true, message: neutralMessage });
  })
);

/** POST /api/auth/validate-reset-token */
authRouter.post(
  '/validate-reset-token',
  otpLimiter,
  asyncHandler(async (req, res) => {
    const { email, resetToken } = z
      .object({
        email: z.string().trim().email().max(120),
        resetToken: z.string().min(1).max(128),
      })
      .strict()
      .parse(req.body);

    const record = await PasswordReset.findOne({
      email: email.toLowerCase(),
      resetToken,
      used: false,
      expiresAt: { $gt: new Date() },
    }).exec();

    if (!record) {
      throw new HttpError(
        400,
        'invalid_token',
        'This password reset link has expired or already been used. Please request a new one.'
      );
    }

    res.json({ ok: true, valid: true });
  })
);

async function resolveResetEmail(identifierOrEmail: string): Promise<string> {
  const clean = identifierOrEmail.trim().toLowerCase();
  if (clean.includes('@')) return clean;
  const user = await User.findOne({
    $or: [{ username: clean }, { rollNumber: clean.toUpperCase() }, { rollNumber: identifierOrEmail.trim() }],
  })
    .select('email')
    .lean()
    .exec();
  return user?.email ?? clean;
}

/** POST /api/auth/verify-reset-code */
authRouter.post(
  '/verify-reset-code',
  otpLimiter,
  asyncHandler(async (req, res) => {
    const { email, code } = z
      .object({
        email: z.string().trim().min(1).max(120),
        code: z.string().trim().length(6),
      })
      .strict()
      .parse(req.body);

    const targetEmail = await resolveResetEmail(email);
    const record = await PasswordReset.findOne({
      email: targetEmail,
      used: false,
      expiresAt: { $gt: new Date() },
    }).exec();

    if (!record) {
      throw new HttpError(
        400,
        'invalid_or_expired_code',
        'The verification code has expired or is invalid. Please request a new code.'
      );
    }

    if (record.attempts >= 5) {
      await PasswordReset.deleteOne({ _id: record._id }).exec();
      throw new HttpError(429, 'too_many_attempts', 'Too many invalid attempts. Please request a fresh code.');
    }

    const ok = await verifyPassword(code, record.codeHash);
    if (!ok) {
      record.attempts += 1;
      await record.save();
      throw new HttpError(400, 'invalid_code', 'Incorrect verification code. Please check your email and try again.');
    }

    res.json({
      ok: true,
      resetToken: record.resetToken,
      message: 'Code verified successfully. You may now create your new password.',
    });
  })
);

/** POST /api/auth/reset-password */
authRouter.post(
  '/reset-password',
  otpLimiter,
  asyncHandler(async (req, res) => {
    const { email, resetToken, newPassword } = z
      .object({
        email: z.string().trim().min(1).max(120),
        resetToken: z.string().min(1).max(128),
        newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(200),
      })
      .strict()
      .parse(req.body);

    const targetEmail = await resolveResetEmail(email);
    const record = await PasswordReset.findOne({
      email: targetEmail,
      resetToken,
      used: false,
      expiresAt: { $gt: new Date() },
    }).exec();

    if (!record) {
      throw new HttpError(
        400,
        'invalid_session',
        'Password reset session has expired or is invalid. Please restart the reset process.'
      );
    }

    const user = await User.findOne({ email: targetEmail }).exec();
    if (!user) {
      throw new HttpError(404, 'user_not_found', 'User account not found.');
    }

    user.passwordHash = await hashPassword(newPassword);
    await user.save();

    await revokeAllUserRefreshTokens(String(user._id));

    record.used = true;
    await record.save();
    await PasswordReset.deleteMany({ email: user.email }).exec();

    res.json({
      ok: true,
      message: 'Your password has been successfully updated. You may now sign in with your new password.',
    });
  })
);
