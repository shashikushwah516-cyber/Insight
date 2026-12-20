import { Router, type Request } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import {
  Attempt,
  Exam,
  User,
  Notification,
  DeletedExam,
  AdminAuditLog,
  type AttemptDoc,
} from '../models/index.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { requireAdmin, requireAuth } from '../middleware/requireAuth.js';
import { toAttemptSummary, toExamSummary } from '../services/attempt.service.js';
import { revokeAllUserRefreshTokens } from '../services/auth.service.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin);

async function recordAdminAudit(
  req: Request,
  action: string,
  targetType: string,
  targetId: string,
  details: string
): Promise<void> {
  try {
    await AdminAuditLog.create({
      adminId: req.user!.id,
      adminEmail: req.user!.email,
      action,
      targetType,
      targetId,
      details,
      ip: String(req.ip ?? '').slice(0, 64),
    });
  } catch (err) {
    console.warn('[insight-audit] Failed to record admin audit log:', err);
  }
}

const optionSchema = z.object({
  id: z.string().min(1),
  number: z.number().int().min(1).max(9),
  text: z.string().min(1),
  mathLatex: z.string().optional(),
});

const graphDataPointSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  value: z.number(),
});

const graphSonificationSchema = z.object({
  enabled: z.boolean().default(true),
  spatialAudio: z.boolean().default(true),
  trendDetection: z.boolean().default(true),
  peakDetection: z.boolean().default(true),
  haptic: z.boolean().default(true),
  voiceDetail: z.enum(['minimal', 'standard', 'detailed']).default('standard'),
  minFrequency: z.number().default(250),
  maxFrequency: z.number().default(900),
});

const graphSchema = z.object({
  enabled: z.boolean().default(true),
  type: z.enum(['bar', 'line', 'pie']).default('bar'),
  title: z.string().default(''),
  xAxisLabel: z.string().default(''),
  yAxisLabel: z.string().default(''),
  unit: z.string().default(''),
  data: z.array(graphDataPointSchema).default([]),
  sonification: graphSonificationSchema.default({
    enabled: true,
    spatialAudio: true,
    trendDetection: true,
    peakDetection: true,
    haptic: true,
    voiceDetail: 'standard',
    minFrequency: 250,
    maxFrequency: 900,
  }),
});

const questionSchema = z.object({
  id: z.string().optional(),
  section: z.string().min(1),
  questionType: z.enum(['MCQ', 'DI']).default('MCQ'),
  questionText: z.string().min(1),
  mathLatex: z.string().optional(),
  diagramUrl: z.string().optional(),
  diagramType: z.enum(['image', 'svg', 'chart', 'geometry']).optional(),
  diagramDescription: z.string().optional(),
  chartSummary: z.string().optional(),
  diagramAiExplanation: z
    .object({
      visualBreakdown: z.array(z.string()).default([]),
      educationalContext: z.string().default(''),
      keyPoints: z.array(z.string()).default([]),
      audioNarration: z.string().default(''),
    })
    .optional(),
  graph: graphSchema.optional(),
  options: z.array(optionSchema).min(2),
  marks: z.number().min(0.25).max(100).optional(),
  negativeMarks: z.number().min(0).max(50).optional(),
  topic: z.string().max(120).optional(),
  difficulty: z.enum(['Easy', 'Moderate', 'Challenging']).optional(),
  language: z.string().max(12).optional(),
  asOfDate: z.string().max(40).optional(),
  needsReview: z.boolean().optional(),
  correctOption: z.number().int().min(1).max(9),
  explanation: z.string().default(''),
  hint: z.string().default(''),
});

const examSchema = z.object({
  code: z.string().trim().min(2).max(40),
  title: z.string().trim().min(2).max(200),
  description: z.string().max(2000).default(''),
  category: z.string().max(80).default('Staff Selection'),
  durationMinutes: z.number().int().positive().max(600),
  totalMarks: z.number().int().positive(),
  negativeMarking: z.number().min(0).max(10).default(0),
  difficulty: z.enum(['Easy', 'Moderate', 'Challenging']).default('Moderate'),
  instructions: z.array(z.string().max(500)).default([]),
  isPractice: z.boolean().optional(),
  showExplanationsAfterSubmit: z.boolean().default(true),
  published: z.boolean().default(false),
  archived: z.boolean().default(false),
  questions: z.array(questionSchema).min(1),
});

function validateExamQuestions(questions: z.infer<typeof questionSchema>[]): void {
  const seenIds = new Set<string>();
  const seenTexts = new Set<string>();

  for (const [i, q] of questions.entries()) {
    if (!q.options.some((o) => o.number === q.correctOption)) {
      throw new HttpError(
        400,
        'invalid_answer_key',
        `Question ${i + 1}: correctOption ${q.correctOption} is not one of its options.`
      );
    }

    const optTexts = q.options.map((o) => o.text.trim().toLowerCase());
    if (new Set(optTexts).size !== optTexts.length) {
      throw new HttpError(
        400,
        'duplicate_options',
        `Question ${i + 1}: duplicate option text detected.`
      );
    }

    if (q.id) {
      if (seenIds.has(q.id)) {
        throw new HttpError(400, 'duplicate_question_id', `Duplicate question ID "${q.id}".`);
      }
      seenIds.add(q.id);
    }

    const normText = q.questionText.trim().toLowerCase().replace(/\s+/g, ' ');
    if (seenTexts.has(normText)) {
      throw new HttpError(
        400,
        'duplicate_question_text',
        `Question ${i + 1} duplicates an earlier question in this test.`
      );
    }
    seenTexts.add(normText);

    if (q.diagramUrl && !q.diagramDescription?.trim() && !q.chartSummary?.trim()) {
      throw new HttpError(
        400,
        'missing_alt_text',
        `Question ${i + 1}: diagram/chart questions require an accessible description.`
      );
    }
  }
}

/** GET /api/admin/exams */
adminRouter.get(
  '/exams',
  asyncHandler(async (_req, res) => {
    const exams = await Exam.find().sort({ createdAt: -1 }).exec();
    res.json({
      exams: exams.map((e) => ({
        ...toExamSummary(e),
        published: e.published,
        archived: Boolean((e as any).archived),
      })),
    });
  })
);

/** GET /api/admin/exams/:id */
adminRouter.get(
  '/exams/:id',
  asyncHandler(async (req, res) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'not_found', 'Exam not found.');
    const exam = await Exam.findById(id).exec();
    if (!exam) throw new HttpError(404, 'not_found', 'Exam not found.');

    res.json({
      exam: {
        ...toExamSummary(exam),
        negativeMarking: String(exam.negativeMarking),
        questions: exam.questions.map((q, i) => ({
          id: q.id || `q-${i + 1}`,
          section: q.section,
          questionNumber: q.questionNumber || i + 1,
          questionType: (q as any).questionType || 'MCQ',
          questionText: q.questionText,
          mathLatex: q.mathLatex,
          diagramUrl: q.diagramUrl,
          diagramType: q.diagramType,
          diagramDescription: q.diagramDescription,
          chartSummary: (q as any).chartSummary,
          diagramAiExplanation: q.diagramAiExplanation,
          graph: (q as any).graph,
          options: q.options,
          marks: (q as any).marks,
          negativeMarks: (q as any).negativeMarks,
          topic: (q as any).topic,
          difficulty: (q as any).difficulty,
          language: (q as any).language,
          asOfDate: (q as any).asOfDate,
          needsReview: (q as any).needsReview,
          correctOption: q.correctOption,
          explanation: q.explanation,
          hint: q.hint,
        })),
      },
    });
  })
);

/** POST /api/admin/exams */
adminRouter.post(
  '/exams',
  asyncHandler(async (req, res) => {
    const body = examSchema.parse(req.body);

    const duplicate = await Exam.findOne({ code: body.code.toUpperCase() })
      .select('_id')
      .lean()
      .exec();
    if (duplicate) {
      throw new HttpError(409, 'duplicate_code', 'An exam with that code already exists.');
    }

    validateExamQuestions(body.questions);

    const exam = await Exam.create({
      code: body.code.toUpperCase(),
      title: body.title,
      description: body.description,
      category: body.category,
      durationMinutes: body.durationMinutes,
      totalMarks: body.totalMarks,
      negativeMarking: body.negativeMarking,
      difficulty: body.difficulty,
      instructions: body.instructions,
      isPractice: body.isPractice ?? body.negativeMarking === 0,
      showExplanationsAfterSubmit: body.showExplanationsAfterSubmit,
      published: body.published,
      archived: body.archived,
      version: 1,
      questions: body.questions.map((q, i) => ({
        id: q.id || `${body.code.toUpperCase()}-q${i + 1}-${Date.now().toString(36)}`,
        questionNumber: i + 1,
        ...q,
      })),
    });

    await recordAdminAudit(
      req,
      'EXAM_CREATE',
      'Exam',
      String(exam._id),
      `Created exam ${exam.code} (${exam.questions.length} questions, published=${exam.published})`
    );

    if (exam.published && !exam.archived) {
      const isPractice =
        exam.durationMinutes === 0 ||
        exam.negativeMarking === 0 ||
        Boolean((exam as any).isPractice);
      const testTypeLabel = isPractice ? 'Practice Test' : 'Mock Test';
      const typeMode = isPractice ? 'practice' : 'exam';

      try {
        await Notification.create({
          title: `New ${testTypeLabel} Published: ${exam.title}`,
          message: `A new ${testTypeLabel.toLowerCase()} "${exam.title}" (${exam.code}) has been published. Duration: ${exam.durationMinutes} mins, Questions: ${exam.questions.length}, Total Marks: ${exam.totalMarks}. ${exam.description}`,
          type: 'TEST_PUBLISHED',
          testDetails: {
            testId: String(exam._id),
            testTitle: exam.title,
            testType: typeMode,
            code: exam.code,
            durationMinutes: exam.durationMinutes,
            totalMarks: exam.totalMarks,
          },
          targetType: 'ALL_STUDENTS',
          senderRole: 'ADMIN',
          senderName: req.user?.name || 'Insight Administrator',
        });
      } catch (err) {
        console.warn('[insight-notifications] Auto test publication notification warning:', err);
      }
    }

    res.status(201).json({ exam: toExamSummary(exam) });
  })
);

/** PUT /api/admin/exams/:id */
adminRouter.put(
  '/exams/:id',
  asyncHandler(async (req, res) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'not_found', 'Exam not found.');
    const body = examSchema.parse(req.body);

    const exam = await Exam.findById(id).exec();
    if (!exam) throw new HttpError(404, 'not_found', 'Exam not found.');

    if (exam.code !== body.code.toUpperCase()) {
      const duplicate = await Exam.findOne({
        code: body.code.toUpperCase(),
        _id: { $ne: exam._id },
      })
        .select('_id')
        .lean()
        .exec();
      if (duplicate) {
        throw new HttpError(409, 'duplicate_code', 'An exam with that code already exists.');
      }
    }

    validateExamQuestions(body.questions);

    const wasPublished = Boolean(exam.published);
    exam.code = body.code.toUpperCase();
    exam.title = body.title;
    exam.description = body.description;
    exam.category = body.category;
    exam.durationMinutes = body.durationMinutes;
    exam.totalMarks = body.totalMarks;
    exam.negativeMarking = body.negativeMarking;
    exam.difficulty = body.difficulty;
    (exam as any).instructions = body.instructions;
    (exam as any).isPractice = body.isPractice ?? body.negativeMarking === 0;
    (exam as any).showExplanationsAfterSubmit = body.showExplanationsAfterSubmit;
    exam.published = body.published;
    (exam as any).archived = body.archived;
    (exam as any).version = ((exam as any).version ?? 1) + 1;
    exam.questions = body.questions.map((q, i) => ({
      id: q.id || `${body.code.toUpperCase()}-q${i + 1}-${Date.now().toString(36)}`,
      questionNumber: i + 1,
      ...q,
    })) as any;

    await exam.save();

    await recordAdminAudit(
      req,
      'EXAM_UPDATE',
      'Exam',
      String(exam._id),
      `Updated exam ${exam.code} to v${(exam as any).version} (${exam.questions.length} questions)`
    );

    if (!wasPublished && exam.published && !(exam as any).archived) {
      const isPractice = exam.negativeMarking === 0 || Boolean((exam as any).isPractice);
      const testTypeLabel = isPractice ? 'Practice Test' : 'Mock Test';
      const typeMode = isPractice ? 'practice' : 'exam';
      try {
        await Notification.create({
          title: `New ${testTypeLabel} Published: ${exam.title}`,
          message: `A new ${testTypeLabel.toLowerCase()} "${exam.title}" (${exam.code}) has been published. Duration: ${exam.durationMinutes} mins, Questions: ${exam.questions.length}, Total Marks: ${exam.totalMarks}. ${exam.description}`,
          type: 'TEST_PUBLISHED',
          testDetails: {
            testId: String(exam._id),
            testTitle: exam.title,
            testType: typeMode,
            code: exam.code,
            durationMinutes: exam.durationMinutes,
            totalMarks: exam.totalMarks,
          },
          targetType: 'ALL_STUDENTS',
          senderRole: 'ADMIN',
          senderName: req.user?.name || 'Insight Administrator',
        });
      } catch (err) {
        console.warn('[insight-notifications] Auto test publication notification warning:', err);
      }
    }

    res.json({ exam: toExamSummary(exam) });
  })
);

/** PATCH /api/admin/exams/:id/publish */
adminRouter.patch(
  '/exams/:id/publish',
  asyncHandler(async (req, res) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'not_found', 'Exam not found.');
    const { published } = z.object({ published: z.boolean() }).strict().parse(req.body);

    const exam = await Exam.findById(id).exec();
    if (!exam) throw new HttpError(404, 'not_found', 'Exam not found.');
    if (published && (!exam.questions || exam.questions.length === 0)) {
      throw new HttpError(400, 'empty_exam', 'Cannot publish an exam with zero questions.');
    }

    exam.published = published;
    await exam.save();

    await recordAdminAudit(
      req,
      published ? 'EXAM_PUBLISH' : 'EXAM_UNPUBLISH',
      'Exam',
      String(exam._id),
      `${published ? 'Published' : 'Unpublished'} exam ${exam.code}`
    );

    res.json({ ok: true, exam: toExamSummary(exam) });
  })
);

/** PATCH /api/admin/exams/:id/archive */
adminRouter.patch(
  '/exams/:id/archive',
  asyncHandler(async (req, res) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'not_found', 'Exam not found.');
    const { archived } = z.object({ archived: z.boolean() }).strict().parse(req.body);

    const exam = await Exam.findById(id).exec();
    if (!exam) throw new HttpError(404, 'not_found', 'Exam not found.');

    (exam as any).archived = archived;
    if (archived) exam.published = false;
    await exam.save();

    await recordAdminAudit(
      req,
      archived ? 'EXAM_ARCHIVE' : 'EXAM_RESTORE',
      'Exam',
      String(exam._id),
      `${archived ? 'Archived' : 'Restored'} exam ${exam.code}`
    );

    res.json({ ok: true, exam: toExamSummary(exam) });
  })
);

/** POST /api/admin/exams/:id/duplicate — safely clones an exam as an unpublished draft */
adminRouter.post(
  '/exams/:id/duplicate',
  asyncHandler(async (req, res) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'not_found', 'Exam not found.');
    const source = await Exam.findById(id).lean().exec();
    if (!source) throw new HttpError(404, 'not_found', 'Exam not found.');

    const suffix = Date.now().toString(36).toUpperCase().slice(-4);
    const newCode = `${source.code}-COPY-${suffix}`.slice(0, 40);

    const copy = await Exam.create({
      code: newCode,
      title: `${source.title} (Copy)`,
      description: source.description,
      category: source.category,
      durationMinutes: source.durationMinutes,
      totalMarks: source.totalMarks,
      negativeMarking: source.negativeMarking,
      difficulty: source.difficulty,
      instructions: (source as any).instructions ?? [],
      isPractice: (source as any).isPractice ?? source.negativeMarking === 0,
      showExplanationsAfterSubmit: (source as any).showExplanationsAfterSubmit !== false,
      published: false,
      archived: false,
      version: 1,
      questions: (source.questions ?? []).map((q, idx) => ({
        ...q,
        id: `${newCode}-q${idx + 1}`,
      })),
    });

    await recordAdminAudit(
      req,
      'EXAM_DUPLICATE',
      'Exam',
      String(copy._id),
      `Duplicated ${source.code} as draft ${copy.code}`
    );

    res.status(201).json({ exam: toExamSummary(copy) });
  })
);

/** DELETE /api/admin/exams/:id */
adminRouter.delete(
  '/exams/:id',
  asyncHandler(async (req, res) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'not_found', 'Exam not found.');

    const exam = await Exam.findByIdAndDelete(id).exec();
    if (!exam) throw new HttpError(404, 'not_found', 'Exam not found.');

    await DeletedExam.findOneAndUpdate(
      { $or: [{ examId: String(exam._id) }, { code: exam.code }] },
      {
        $set: {
          examId: String(exam._id),
          code: exam.code,
          title: exam.title,
          deletedAt: new Date(),
        },
      },
      { upsert: true }
    ).exec();

    const removed = await Attempt.deleteMany({ examId: exam._id }).exec();

    await recordAdminAudit(
      req,
      'EXAM_DELETE',
      'Exam',
      String(exam._id),
      `Deleted exam ${exam.code} and ${removed.deletedCount} associated attempts`
    );

    res.json({ ok: true, attemptsRemoved: removed.deletedCount });
  })
);

/** GET /api/admin/students */
adminRouter.get(
  '/students',
  asyncHandler(async (_req, res) => {
    const students = await User.find({ role: 'STUDENT' })
      .select('name email rollNumber phone preferredLanguage status accessibilityPreference createdAt updatedAt')
      .sort({ rollNumber: 1 })
      .lean()
      .exec();

    res.json({
      students: students.map((s: any) => ({
        id: String(s._id),
        name: s.name,
        email: s.email,
        rollNumber: s.rollNumber,
        phone: s.phone ?? null,
        preferredLanguage: s.preferredLanguage ?? 'en',
        status: s.status ?? 'active',
        accessibilityPreference: s.accessibilityPreference ?? null,
        registeredAt: s.createdAt ? new Date(s.createdAt).toISOString() : null,
        updatedAt: s.updatedAt ? new Date(s.updatedAt).toISOString() : null,
      })),
    });
  })
);

/** PATCH /api/admin/students/:id/status */
adminRouter.patch(
  '/students/:id/status',
  asyncHandler(async (req, res) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'not_found', 'Student not found.');
    const { status } = z.object({ status: z.enum(['active', 'deactivated']) }).strict().parse(req.body);

    const student = await User.findOne({ _id: id, role: 'STUDENT' }).exec();
    if (!student) throw new HttpError(404, 'not_found', 'Student account not found.');

    (student as any).status = status;
    (student as any).deactivatedAt = status === 'deactivated' ? new Date() : null;
    await student.save();

    if (status === 'deactivated') {
      await revokeAllUserRefreshTokens(String(student._id));
    }

    await recordAdminAudit(
      req,
      status === 'deactivated' ? 'STUDENT_DEACTIVATE' : 'STUDENT_REACTIVATE',
      'User',
      String(student._id),
      `Set student ${student.rollNumber} status to ${status}`
    );

    res.json({ ok: true, status });
  })
);

/** DELETE /api/admin/students/:id */
adminRouter.delete(
  '/students/:id',
  asyncHandler(async (req, res) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'not_found', 'Student not found.');

    const user = await User.findOneAndDelete({ _id: id, role: 'STUDENT' }).exec();
    if (!user) throw new HttpError(404, 'not_found', 'Student account not found.');

    await revokeAllUserRefreshTokens(String(user._id));
    const attempts = await Attempt.deleteMany({ studentId: user._id }).exec();

    await recordAdminAudit(
      req,
      'STUDENT_DELETE',
      'User',
      String(user._id),
      `Deleted student ${user.rollNumber} and ${attempts.deletedCount} attempts`
    );

    res.json({ ok: true, attemptsRemoved: attempts.deletedCount });
  })
);

/** GET /api/admin/submissions */
adminRouter.get(
  '/submissions',
  asyncHandler(async (req, res) => {
    const status = z
      .enum(['in_progress', 'submitted', 'expired'])
      .optional()
      .parse(req.query.status);

    const filter: Record<string, any> = {
      clearedByAdmin: { $ne: true },
    };
    if (status) {
      filter.status = status;
    } else {
      filter.status = { $in: ['submitted', 'expired'] };
    }

    const attempts = await Attempt.find(filter)
      .sort({ submittedAt: -1, createdAt: -1 })
      .limit(500)
      .lean()
      .exec();

    const examIds = [...new Set(attempts.map((a) => a.examId))];
    const studentIds = [...new Set(attempts.map((a) => a.studentId))];

    const [exams, students] = await Promise.all([
      Exam.find({ _id: { $in: examIds } }).select('title code').lean().exec(),
      User.find({ _id: { $in: studentIds } })
        .select('name rollNumber email')
        .lean()
        .exec(),
    ]);

    const examsById = new Map(exams.map((e) => [String(e._id), e]));
    const studentsById = new Map(students.map((s) => [String(s._id), s]));

    res.json({
      submissions: attempts.map((a) => {
        const student = studentsById.get(String(a.studentId));
        return {
          ...toAttemptSummary(
            a as unknown as AttemptDoc,
            examsById.get(String(a.examId)) ?? null
          ),
          student: {
            id: student ? String(student._id) : String(a.studentId),
            name: student?.name ?? '',
            rollNumber: student?.rollNumber ?? '',
            email: student?.email ?? '',
          },
          studentId: String(a.studentId),
        };
      }),
    });
  })
);

/** DELETE /api/admin/submissions/:id */
adminRouter.delete(
  '/submissions/:id',
  asyncHandler(async (req, res) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'not_found', 'Submission not found.');
    const permanent = req.query.permanent === 'true';
    if (permanent) {
      const attempt = await Attempt.findByIdAndDelete(id).exec();
      await recordAdminAudit(req, 'SUBMISSION_DELETE_PERMANENT', 'Attempt', id, 'Deleted attempt permanently');
      res.json({ ok: true, deleted: !!attempt, permanent: true });
    } else {
      const attempt = await Attempt.findByIdAndUpdate(id, {
        $set: { clearedByAdmin: true, clearedAtAdmin: new Date() },
      }).exec();
      await recordAdminAudit(req, 'SUBMISSION_CLEAR', 'Attempt', id, 'Cleared attempt from admin view');
      res.json({ ok: true, deleted: !!attempt, clearedForAdmin: true });
    }
  })
);

/** DELETE /api/admin/submissions/student/:identifier */
adminRouter.delete(
  '/submissions/student/:identifier',
  asyncHandler(async (req, res) => {
    const { identifier } = z.object({ identifier: z.string().min(1) }).parse(req.params);
    const student = await User.findOne({
      $or: [
        { _id: identifier.match(/^[0-9a-fA-F]{24}$/) ? identifier : null },
        { rollNumber: identifier },
      ],
    }).exec();

    const query = student ? { studentId: student._id } : { studentId: identifier };
    const permanent = req.query.permanent === 'true';
    if (permanent) {
      const result = await Attempt.deleteMany(query).exec();
      await recordAdminAudit(req, 'SUBMISSIONS_PURGE_STUDENT', 'Attempt', identifier, `Deleted ${result.deletedCount} attempts`);
      res.json({ ok: true, attemptsRemoved: result.deletedCount, permanent: true });
    } else {
      const result = await Attempt.updateMany(query, {
        $set: { clearedByAdmin: true, clearedAtAdmin: new Date() },
      }).exec();
      res.json({ ok: true, attemptsCleared: result.modifiedCount, clearedForAdmin: true });
    }
  })
);

/** DELETE /api/admin/submissions */
adminRouter.delete(
  '/submissions',
  asyncHandler(async (req, res) => {
    const permanent = req.query.permanent === 'true';
    if (permanent) {
      const result = await Attempt.deleteMany({}).exec();
      await recordAdminAudit(req, 'SUBMISSIONS_PURGE_ALL', 'Attempt', '*', `Purged ${result.deletedCount} attempts`);
      res.json({ ok: true, attemptsRemoved: result.deletedCount, permanent: true });
    } else {
      const result = await Attempt.updateMany(
        { clearedByAdmin: { $ne: true } },
        { $set: { clearedByAdmin: true, clearedAtAdmin: new Date() } }
      ).exec();
      res.json({ ok: true, attemptsCleared: result.modifiedCount, clearedForAdmin: true });
    }
  })
);

/** POST /api/admin/notifications */
adminRouter.post(
  '/notifications',
  asyncHandler(async (req, res) => {
    const schema = z.object({
      title: z.string().trim().min(1, 'Notification title is required').max(200),
      message: z.string().trim().min(1, 'Notification message is required').max(2000),
      type: z.enum(['CUSTOM', 'ANNOUNCEMENT', 'SYSTEM', 'TEST_PUBLISHED']).default('CUSTOM'),
      testDetails: z
        .object({
          testId: z.string().optional().nullable(),
          testTitle: z.string().optional().nullable(),
          testType: z.enum(['exam', 'practice', 'Mock Test', 'Practice Test']).optional().nullable(),
          code: z.string().optional().nullable(),
          durationMinutes: z.number().optional().nullable(),
          totalMarks: z.number().optional().nullable(),
        })
        .optional()
        .nullable(),
    });

    const body = schema.parse(req.body);

    let attachedDetails = body.testDetails ?? null;
    if (!attachedDetails || (!attachedDetails.testId && !attachedDetails.code && !attachedDetails.testTitle)) {
      const cleanTitle = body.title
        .replace(/^new\s+(?:mock\s+test|practice\s+test|test)\s+published:\s*/i, '')
        .replace(/^(?:mock\s+test|practice\s+test|test):\s*/i, '')
        .trim();
      const codeMatch = body.message.match(/\(([A-Za-z0-9_\-]{2,20})\)/);
      const codeCandidate = codeMatch?.[1]?.toUpperCase();

      const orChecks: any[] = [];
      if (codeCandidate) {
        orChecks.push({ code: codeCandidate });
      }
      if (cleanTitle.length >= 3) {
        orChecks.push({ title: new RegExp(`^${cleanTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
      }

      if (orChecks.length > 0) {
        const candidate = await Exam.findOne({
          published: true,
          archived: { $ne: true },
          $or: orChecks,
        }).exec();

        if (candidate) {
          const isPractice =
            candidate.durationMinutes === 0 ||
            candidate.negativeMarking === 0 ||
            Boolean((candidate as any).isPractice);
          attachedDetails = {
            testId: String(candidate._id),
            testTitle: candidate.title,
            testType: isPractice ? 'practice' : 'exam',
            code: candidate.code,
            durationMinutes: candidate.durationMinutes,
            totalMarks: candidate.totalMarks,
          };
        }
      }
    }

    const doc = await Notification.create({
      title: body.title,
      message: body.message,
      type: body.type,
      testDetails: attachedDetails,
      targetType: 'ALL_STUDENTS',
      senderRole: 'ADMIN',
      senderName: req.user?.name || 'Insight Administrator',
    });

    await recordAdminAudit(
      req,
      'NOTIFICATION_BROADCAST',
      'Notification',
      String(doc._id),
      `Broadcast notification: ${doc.title}`
    );

    res.status(201).json({
      ok: true,
      message: 'Notification successfully sent to all registered students.',
      notification: {
        id: String(doc._id),
        title: doc.title,
        message: doc.message,
        type: doc.type,
        testDetails: doc.testDetails,
        targetType: doc.targetType,
        senderRole: doc.senderRole,
        senderName: doc.senderName,
        createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
      },
    });
  })
);

/** GET /api/admin/notifications */
adminRouter.get(
  '/notifications',
  asyncHandler(async (_req, res) => {
    const items = await Notification.find().sort({ createdAt: -1 }).limit(50).lean().exec();

    res.json({
      notifications: items.map((doc: any) => ({
        id: String(doc._id),
        title: doc.title,
        message: doc.message,
        type: doc.type,
        testDetails: doc.testDetails || null,
        targetType: doc.targetType,
        senderRole: doc.senderRole,
        senderName: doc.senderName,
        createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
      })),
    });
  })
);

/** DELETE /api/admin/notifications/:id */
adminRouter.delete(
  '/notifications/:id',
  asyncHandler(async (req, res) => {
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'not_found', 'Notification not found.');
    await Notification.findByIdAndDelete(id).exec();
    await recordAdminAudit(req, 'NOTIFICATION_DELETE', 'Notification', id, 'Deleted notification');
    res.json({ ok: true, message: 'Notification deleted.' });
  })
);

/** GET /api/admin/audit-logs */
adminRouter.get(
  '/audit-logs',
  asyncHandler(async (_req, res) => {
    const logs = await AdminAuditLog.find().sort({ createdAt: -1 }).limit(100).lean().exec();
    res.json({
      logs: logs.map((l) => ({
        id: String(l._id),
        adminId: String(l.adminId),
        adminEmail: l.adminEmail,
        action: l.action,
        targetType: l.targetType,
        targetId: l.targetId,
        details: l.details,
        createdAt: l.createdAt ? new Date(l.createdAt).toISOString() : new Date().toISOString(),
      })),
    });
  })
);
