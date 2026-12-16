import mongoose, { Schema, type HydratedDocument, type InferSchemaType, type Model } from 'mongoose';

const optionSchema = new Schema(
  {
    id: { type: String, required: true },
    number: { type: Number, required: true, min: 1, max: 9 },
    text: { type: String, required: true },
    mathLatex: { type: String, default: undefined },
  },
  { _id: false }
);

const graphDataPointSchema = new Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    value: { type: Number, required: true },
  },
  { _id: false }
);

const graphSonificationSchema = new Schema(
  {
    enabled: { type: Boolean, default: true },
    spatialAudio: { type: Boolean, default: true },
    trendDetection: { type: Boolean, default: true },
    peakDetection: { type: Boolean, default: true },
    haptic: { type: Boolean, default: true },
    voiceDetail: { type: String, enum: ['minimal', 'standard', 'detailed'], default: 'standard' },
    minFrequency: { type: Number, default: 250 },
    maxFrequency: { type: Number, default: 900 },
  },
  { _id: false }
);

const graphSchema = new Schema(
  {
    enabled: { type: Boolean, default: true },
    type: { type: String, enum: ['bar', 'line', 'pie'], default: 'bar' },
    title: { type: String, default: '' },
    xAxisLabel: { type: String, default: '' },
    yAxisLabel: { type: String, default: '' },
    unit: { type: String, default: '' },
    data: { type: [graphDataPointSchema], default: [] },
    sonification: { type: graphSonificationSchema, default: () => ({}) },
  },
  { _id: false }
);

const questionSchema = new Schema(
  {
    id: { type: String, required: true },
    section: { type: String, required: true, trim: true },
    questionNumber: { type: Number, required: true, min: 1 },
    questionType: { type: String, enum: ['MCQ', 'DI'], default: 'MCQ' },
    questionText: { type: String, required: true },
    mathLatex: { type: String, default: undefined },
    diagramUrl: { type: String, default: undefined },
    diagramType: { type: String, enum: ['image', 'svg', 'chart', 'geometry'], default: 'image' },
    diagramDescription: { type: String, default: undefined },
    chartSummary: { type: String, default: undefined },
    diagramAiExplanation: {
      visualBreakdown: { type: [String], default: [] },
      educationalContext: { type: String, default: '' },
      keyPoints: { type: [String], default: [] },
      audioNarration: { type: String, default: '' },
    },
    graph: { type: graphSchema, default: undefined },
    options: { type: [optionSchema], required: true },
    marks: { type: Number, min: 0.25, max: 100, default: undefined },
    negativeMarks: { type: Number, min: 0, max: 50, default: undefined },
    topic: { type: String, trim: true, default: undefined },
    difficulty: { type: String, enum: ['Easy', 'Moderate', 'Challenging'], default: 'Moderate' },
    language: { type: String, default: 'en' },
    asOfDate: { type: String, default: undefined },
    needsReview: { type: Boolean, default: false },

    // ── SENSITIVE. Never leaves the server until after submission. ──
    correctOption: { type: Number, required: true, min: 1, max: 9 },
    explanation: { type: String, default: '' },
    hint: { type: String, default: '' },
  },
  { _id: false }
);

const examSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    category: { type: String, default: 'Staff Selection', index: true },
    durationMinutes: { type: Number, required: true, min: 1, max: 600 },
    totalMarks: { type: Number, required: true, min: 1 },
    negativeMarking: { type: Number, default: 0, min: 0, max: 10 },
    difficulty: { type: String, enum: ['Easy', 'Moderate', 'Challenging'], default: 'Moderate' },
    instructions: { type: [String], default: [] },
    isPractice: { type: Boolean, default: false, index: true },
    showExplanationsAfterSubmit: { type: Boolean, default: true },
    published: { type: Boolean, default: false, index: true },
    archived: { type: Boolean, default: false, index: true },
    version: { type: Number, default: 1, min: 1 },
    accessibilityMetadata: {
      hasDiagrams: { type: Boolean, default: false },
      hasMath: { type: Boolean, default: false },
      screenReaderVerified: { type: Boolean, default: true },
      altTextComplete: { type: Boolean, default: true },
      languages: { type: [String], default: ['en'] },
    },
    questions: {
      type: [questionSchema],
      default: [],
      validate: {
        validator: function (qs: unknown[]) {
          return !this.published || qs.length > 0;
        },
        message: 'A published exam must contain at least one question.',
      },
    },
  },
  { timestamps: true }
);

type ExamShape = InferSchemaType<typeof examSchema>;
export type ExamDoc = HydratedDocument<ExamShape>;

export const Exam: Model<ExamShape> =
  (mongoose.models.Exam as Model<ExamShape>) ??
  mongoose.model<ExamShape>('Exam', examSchema);
