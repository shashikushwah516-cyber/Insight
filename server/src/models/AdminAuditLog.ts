import mongoose, { Schema, type HydratedDocument, type InferSchemaType, type Model } from 'mongoose';

/**
 * Audit trail for privileged administrator actions.
 */
const adminAuditLogSchema = new Schema(
  {
    adminId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    adminEmail: { type: String, default: '' },
    action: { type: String, required: true, index: true },
    targetType: { type: String, required: true },
    targetId: { type: String, default: '' },
    details: { type: String, default: '' },
    ip: { type: String, default: '' },
  },
  { timestamps: true }
);

adminAuditLogSchema.index({ createdAt: -1 });

type AdminAuditLogShape = InferSchemaType<typeof adminAuditLogSchema>;
export type AdminAuditLogDoc = HydratedDocument<AdminAuditLogShape>;

export const AdminAuditLog: Model<AdminAuditLogShape> =
  (mongoose.models.AdminAuditLog as Model<AdminAuditLogShape>) ??
  mongoose.model<AdminAuditLogShape>('AdminAuditLog', adminAuditLogSchema);
