import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { Request, Response } from 'express';
import { env } from '../env.js';
import { RefreshToken } from '../models/RefreshToken.js';
import type { UserDoc } from '../models/User.js';
import type { UserAccessibilityPreferences, UserProfile } from '../../../shared/types.js';

const BCRYPT_ROUNDS = 12;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export interface AccessTokenPayload {
  sub: string;
  role: 'STUDENT' | 'ADMIN';
}

export interface RefreshTokenPayload {
  sub: string;
  role: 'STUDENT' | 'ADMIN';
  type: 'refresh';
  jti: string;
  fid: string;
}

export function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export function signAccessToken(user: {
  _id: unknown;
  role?: string | null;
}): string {
  return jwt.sign(
    { sub: String(user._id), role: user.role ?? 'STUDENT' },
    env.JWT_SECRET,
    { expiresIn: env.ACCESS_TOKEN_TTL }
  );
}

export function signRefreshToken(
  user: { _id: unknown; role?: string | null },
  jti: string = crypto.randomUUID(),
  fid: string = crypto.randomUUID()
): string {
  return jwt.sign(
    { sub: String(user._id), role: user.role ?? 'STUDENT', type: 'refresh', jti, fid },
    env.JWT_SECRET,
    { expiresIn: `${env.REFRESH_TOKEN_TTL_DAYS}d` }
  );
}

export function verifyAccessToken(token: string): AccessTokenPayload | null {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as AccessTokenPayload & { type?: string };
    if (payload.type === 'refresh') return null;
    return payload;
  } catch {
    return null;
  }
}

export function verifyRefreshToken(token: string): RefreshTokenPayload | null {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as RefreshTokenPayload;
    if (payload.type !== 'refresh' || !payload.sub) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function issuePersistedRefreshToken(
  user: { _id: unknown; role?: string | null },
  req?: Request,
  existingFamilyId?: string
): Promise<{ token: string; jti: string; fid: string }> {
  const jti = crypto.randomUUID();
  const fid = existingFamilyId ?? crypto.randomUUID();
  const token = signRefreshToken(user, jti, fid);
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

  await RefreshToken.create({
    userId: String(user._id),
    tokenId: jti,
    tokenHash: hashToken(token),
    familyId: fid,
    expiresAt,
    userAgent: String(req?.headers['user-agent'] ?? '').slice(0, 200),
    ip: String(req?.ip ?? '').slice(0, 64),
  });

  return { token, jti, fid };
}

export async function revokeRefreshTokenByRaw(rawToken: string): Promise<void> {
  const payload = verifyRefreshToken(rawToken);
  if (payload?.jti) {
    await RefreshToken.updateOne(
      { tokenId: payload.jti, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    ).exec();
    return;
  }
  await RefreshToken.updateOne(
    { tokenHash: hashToken(rawToken), revokedAt: null },
    { $set: { revokedAt: new Date() } }
  ).exec();
}

export async function revokeAllUserRefreshTokens(userId: string): Promise<void> {
  await RefreshToken.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  ).exec();
}

export const REFRESH_COOKIE = 'insight_refresh';

export function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd ? 'none' : 'lax',
    path: '/',
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  });
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE, {
    path: '/',
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd ? 'none' : 'lax',
  });
}

function normalizePrefs(raw: unknown): UserAccessibilityPreferences | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  return {
    theme: (p.theme as UserAccessibilityPreferences['theme']) ?? 'arctic-blue',
    fontSize: (p.fontSize as UserAccessibilityPreferences['fontSize']) ?? 100,
    lineHeight: (p.lineHeight as UserAccessibilityPreferences['lineHeight']) ?? 'normal',
    letterSpacing: (p.letterSpacing as UserAccessibilityPreferences['letterSpacing']) ?? 'normal',
    dyslexicFont: Boolean(p.dyslexicFont),
    reducedMotion: Boolean(p.reducedMotion),
    focusHighlight: p.focusHighlight !== undefined ? Boolean(p.focusHighlight) : true,
    ttsEnabled: p.ttsEnabled !== undefined ? Boolean(p.ttsEnabled) : true,
    ttsRate: typeof p.ttsRate === 'number' ? p.ttsRate : 1.0,
    ttsPitch: typeof p.ttsPitch === 'number' ? p.ttsPitch : 1.0,
    ttsVoice: typeof p.ttsVoice === 'string' ? p.ttsVoice : '',
    autoReadOnNavigate: p.autoReadOnNavigate !== undefined ? Boolean(p.autoReadOnNavigate) : true,
    soundEffectsEnabled: p.soundEffectsEnabled !== undefined ? Boolean(p.soundEffectsEnabled) : true,
    audioFeedbackEnabled: p.audioFeedbackEnabled !== undefined ? Boolean(p.audioFeedbackEnabled) : true,
    earconsEnabled: p.earconsEnabled !== undefined ? Boolean(p.earconsEnabled) : true,
    hapticEnabled: p.hapticEnabled !== undefined ? Boolean(p.hapticEnabled) : true,
    acousticStagingEnabled: p.acousticStagingEnabled !== undefined ? Boolean(p.acousticStagingEnabled) : true,
  };
}

export function toUserProfile(user: UserDoc): UserProfile {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    rollNumber: user.rollNumber,
    phone: (user as any).phone ?? null,
    preferredLanguage: ((user as any).preferredLanguage as 'en' | 'hi') ?? 'en',
    role: user.role as UserProfile['role'],
    status: ((user as any).status as 'active' | 'deactivated') ?? 'active',
    accessibilityPreference:
      (user.accessibilityPreference as UserProfile['accessibilityPreference']) ?? null,
    accessibilityPreferences: normalizePrefs((user as any).accessibilityPreferences),
    isGoogleAuthenticated: Boolean(user.isGoogleAuthenticated),
    emailVerified: Boolean(user.emailVerified),
    createdAt: user.createdAt ? new Date(user.createdAt).toISOString() : undefined,
    updatedAt: user.updatedAt ? new Date(user.updatedAt).toISOString() : undefined,
  };
}
