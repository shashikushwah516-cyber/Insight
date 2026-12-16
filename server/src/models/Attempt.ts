import mongoose, { Schema, type HydratedDocument, type InferSchemaType, type Model } from 'mongoose';

const stateSchema = new Schema(
  {
    currentIndex: { type: Number, default: 0, min: 0 },
    selectedOptions: { type: Map, of: Number, default: () => new Map<string, number>() },
    markedForReview: { type: Map, of: Boolean, default: () => new Map<string, boolean>() },
    visitedQuestions: { type: Map, of: Boolean, default: () => new Map<string, boolean>() },
  },
  { _id: false }
);

const attemptSchema = new Schema(
  {
    studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    examId: { type: Schema.Types.ObjectId, ref: 'Exam', required: true, index: true },
    examVersion: { type: Number, default: 1 },

    /**
     * Immutable snapshot of the exam at attempt start so subsequent admin edits
     * never rewrite historical scores or answer explanations for past attempts.
     */
    examSnapshot: {
      type: Schema.Types.Mixed,
      default: null,
    },

    idempotencyKey: {
      type: String,
      default: null,
    },
    cachedResult: {
      type: Schema.Types.Mixed,
      default: null,
    },

    mode: { type: String, enum: ['exam', 'practice'], default: 'exam' },
    status: {
      type: String,
      enum: ['in_progress', 'submitted', 'expired'],
      default: 'in_progress',
      index: true,
    },

    startedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true, index: true },
    submittedAt: { type: Date, default: null },

    state: { type: stateSchema, default: () => ({}) },

    score: { type: Number, default: null },
    maxScore: { type: Number, default: null },
    percentage: { type: Number, default: null },
    correctCount: { type: Number, default: null },
    incorrectCount: { type: Number, default: null },
    unattemptedCount: { type: Number, default: null },
    markedCount: { type: Number, default: null },
    timeTakenSeconds: { type: Number, default: 0 },

    clearedByStudent: { type: Boolean, default: false, index: true },
    clearedAtStudent: { type: Date, default: null },
    clearedByAdmin: { type: Boolean, default: false, index: true },
    clearedAtAdmin: { type: Date, default: null },
  },
  { timestamps: true }
);

attemptSchema.index({ studentId: 1, examId: 1, mode: 1, status: 1 });
attemptSchema.index(
  { studentId: 1, _id: 1, idempotencyKey: 1 },
  { sparse: true }
);

type AttemptShape = InferSchemaType<typeof attemptSchema>;
export type AttemptDoc = HydratedDocument<AttemptShape>;

export const Attempt: Model<AttemptShape> =
  (mongoose.models.Attempt as Model<AttemptShape>) ??
  mongoose.model<AttemptShape>('Attempt', attemptSchema);
