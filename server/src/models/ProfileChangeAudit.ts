import mongoose, { Schema, type HydratedDocument, type InferSchemaType, type Model } from 'mongoose';

/**
 * Audit trail for sensitive student/account profile changes.
 * Stores actor, timestamp, and changed field names without storing secrets/passwords.
 */
const profileChangeAuditSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    actorRole: { type: String, enum: ['STUDENT', 'ADMIN'], required: true },
    action: {
      type: String,
      enum: [
        'PROFILE_UPDATE',
        'EMAIL_CHANGE',
        'PHONE_CHANGE',
        'PASSWORD_CHANGE',
        'PREFERENCES_UPDATE',
        'ACCOUNT_DEACTIVATE',
        'ACCOUNT_REACTIVATE',
      ],
      required: true,
    },
    changedFields: { type: [String], default: [] },
    summary: { type: String, default: '' },
    ip: { type: String, default: '' },
  },
  { timestamps: true }
);

profileChangeAuditSchema.index({ userId: 1, createdAt: -1 });

type ProfileChangeAuditShape = InferSchemaType<typeof profileChangeAuditSchema>;
export type ProfileChangeAuditDoc = HydratedDocument<ProfileChangeAuditShape>;

export const ProfileChangeAudit: Model<ProfileChangeAuditShape> =
  (mongoose.models.ProfileChangeAudit as Model<ProfileChangeAuditShape>) ??
  mongoose.model<ProfileChangeAuditShape>('ProfileChangeAudit', profileChangeAuditSchema);
