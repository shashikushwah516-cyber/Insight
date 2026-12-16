import mongoose, { Schema, type HydratedDocument, type InferSchemaType, type Model } from 'mongoose';

/**
 * Persisted refresh tokens for rotation, reuse detection, and explicit server-side revocation.
 * Stores only a SHA-256 hash of the token string; never stores raw tokens.
 */
const refreshTokenSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenId: { type: String, required: true, unique: true, index: true },
    tokenHash: { type: String, required: true, index: true },
    familyId: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    revokedAt: { type: Date, default: null },
    replacedByTokenId: { type: String, default: null },
    userAgent: { type: String, default: '' },
    ip: { type: String, default: '' },
  },
  { timestamps: true }
);

type RefreshTokenShape = InferSchemaType<typeof refreshTokenSchema>;
export type RefreshTokenDoc = HydratedDocument<RefreshTokenShape>;

export const RefreshToken: Model<RefreshTokenShape> =
  (mongoose.models.RefreshToken as Model<RefreshTokenShape>) ??
  mongoose.model<RefreshTokenShape>('RefreshToken', refreshTokenSchema);
