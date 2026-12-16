import mongoose, { Schema, type HydratedDocument, type InferSchemaType, type Model } from 'mongoose';
import type { AccessibilityPreference, UserRole } from '../../../shared/types.js';

const accessibilityPreferencesSchema = new Schema(
  {
    theme: {
      type: String,
      enum: [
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
      ],
      default: 'arctic-blue',
    },
    fontSize: { type: Number, enum: [100, 125, 150, 175, 200], default: 100 },
    lineHeight: { type: String, enum: ['normal', 'relaxed', 'loose'], default: 'normal' },
    letterSpacing: { type: String, enum: ['normal', 'wide', 'wider'], default: 'normal' },
    dyslexicFont: { type: Boolean, default: false },
    reducedMotion: { type: Boolean, default: false },
    focusHighlight: { type: Boolean, default: true },
    ttsEnabled: { type: Boolean, default: true },
    ttsRate: { type: Number, min: 0.5, max: 2.5, default: 1.0 },
    ttsPitch: { type: Number, min: 0.5, max: 2.0, default: 1.0 },
    ttsVoice: { type: String, default: '' },
    autoReadOnNavigate: { type: Boolean, default: true },
    soundEffectsEnabled: { type: Boolean, default: true },
    audioFeedbackEnabled: { type: Boolean, default: true },
    earconsEnabled: { type: Boolean, default: true },
    hapticEnabled: { type: Boolean, default: true },
    acousticStagingEnabled: { type: Boolean, default: true },
  },
  { _id: false }
);

/**
 * Users are students and administrators. Passwords are stored only as bcrypt
 * hashes — the plaintext never reaches the database.
 */
const userSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    rollNumber: { type: String, required: true, unique: true, trim: true, index: true },
    phone: { type: String, default: null, trim: true, maxlength: 20 },
    preferredLanguage: {
      type: String,
      enum: ['en', 'hi'],
      default: 'en',
    },
    status: {
      type: String,
      enum: ['active', 'deactivated'],
      default: 'active',
      index: true,
    },
    deactivatedAt: { type: Date, default: null },
    /**
     * Optional short login name, used by administrators. Students sign in with
     * email or roll number instead, so this stays null for them.
     */
    username: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    role: {
      type: String,
      enum: ['STUDENT', 'ADMIN'],
      default: 'STUDENT',
      index: true,
    },
    accessibilityPreference: {
      type: String,
      enum: ['Screen Reader', 'High Contrast', 'Low Vision', 'Standard'],
      default: null,
    },
    accessibilityPreferences: {
      type: accessibilityPreferencesSchema,
      default: () => ({}),
    },
    isGoogleAuthenticated: {
      type: Boolean,
      default: false,
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    googleId: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
    },
    readNotificationIds: {
      type: [{ type: Schema.Types.ObjectId, ref: 'Notification' }],
      default: [],
    },
  },
  { timestamps: true }
);

type UserShape = InferSchemaType<typeof userSchema>;
export type UserDoc = HydratedDocument<UserShape>;

export const User: Model<UserShape> =
  (mongoose.models.User as Model<UserShape>) ??
  mongoose.model<UserShape>('User', userSchema);

export type { AccessibilityPreference, UserRole };
