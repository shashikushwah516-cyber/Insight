import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { Attempt, Exam, DeletedExam, type AttemptDoc } from '../models/index.js';
import { asyncHandler, HttpError } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/requireAuth.js';
import {
  buildClock,
  expireIfOverdue,
  findLiveAttempt,
  toAttemptSummary,
} from '../services/attempt.service.js';
import { gradeAttempt, readSelected, readMarked } from '../services/grading.service.js';
import { toPublicQuestions, type QuestionLike } from '../services/question.service.js';
import type { GradeResult, StartAttemptResult } from '../../../shared/types.js';

export const attemptRouter = Router();
export const attemptsRouter = attemptRouter;

const startSchema = z
  .object({
    examId: z.string().min(1),
    code: z.string().optional(),
    title: z.string().optional(),
    mode: z.enum(['exam', 'practice']).default('exam'),
  })
  .strict();

const idParam = z.object({ id: z.string().min(1) });

const stateSchema = z
  .object({
    currentIndex: z.number().int().min(0).optional(),
    selectedOptions: z.record(z.string(), z.number().int().min(1).max(9)).optional(),
    markedForReview: z.record(z.string(), z.boolean()).optional(),
    visitedQuestions: z.record(z.string(), z.boolean()).optional(),
    idempotencyKey: z.string().max(128).optional(),
  })
  .strict();

function summaryOf(exam: {
  _id?: unknown;
  id?: string;
  code: string;
  title: string;
  description: string;
  category: string;
  durationMinutes: number;
  totalMarks: number;
  negativeMarking: number;
  difficulty: string;
  instructions?: string[];
  version?: number;
  isPractice?: boolean;
  showExplanationsAfterSubmit?: boolean;
  questions: { section: string }[];
}): StartAttemptResult['exam'] {
  return {
    id: String(exam._id ?? exam.id ?? ''),
    code: exam.code,
    title: exam.title,
    description: exam.description,
    category: exam.category,
    durationMinutes: exam.durationMinutes,
    totalMarks: exam.totalMarks,
    negativeMarking:
      exam.negativeMarking > 0
        ? `-${exam.negativeMarking} marks per incorrect response`
        : 'No negative marking (Practice)',
    difficulty: exam.difficulty,
    instructions: exam.instructions ?? [],
    version: exam.version ?? 1,
    isPractice: Boolean(exam.isPractice || exam.negativeMarking === 0),
    showExplanationsAfterSubmit: exam.showExplanationsAfterSubmit !== false,
    sections: [...new Set(exam.questions.map((q) => q.section))],
    questionCount: exam.questions.length,
  };
}

/**
 * POST /api/attempts
 * Starts (or resumes) an attempt. Stores an immutable exam snapshot so later edits
 * do not rewrite active/historical attempt questions or answer keys.
 */
attemptRouter.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = startSchema.parse(req.body);
    const studentId = req.user!.id;

    const rawKey = body.examId.trim();
    const cleanKey = rawKey
      .replace(/^new\s+(?:mock\s+test|practice\s+test|test)\s+published:\s*/i, '')
      .replace(/^(?:mock\s+test|practice\s+test|test):\s*/i, '')
      .trim();

    const searchKeys = Array.from(
      new Set([rawKey, cleanKey, body.code?.trim(), body.title?.trim()].filter(Boolean) as string[])
    );

    const isDeleted = await DeletedExam.exists({
      $or: [
        { examId: { $in: searchKeys } },
        { code: { $in: searchKeys.map((k) => k.toUpperCase()) } },
      ],
    }).exec();

    if (isDeleted) {
      throw new HttpError(
        410,
        'exam_deleted',
        'This examination has been removed by the administrator and is no longer available to attempt or retake.'
      );
    }

    let exam: any = null;
    for (const key of searchKeys) {
      if (mongoose.isValidObjectId(key)) {
        exam = await Exam.findOne({
          _id: new mongoose.Types.ObjectId(key),
          published: true,
          archived: { $ne: true },
        }).exec();
        if (exam) break;
      }
    }

    if (!exam) {
      for (const key of searchKeys) {
        const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        exam = await Exam.findOne({
          published: true,
          archived: { $ne: true },
          code: new RegExp(`^${escaped}$`, 'i'),
        }).exec();
        if (exam) break;
      }
    }

    if (!exam) {
      for (const key of searchKeys) {
        const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        exam = await Exam.findOne({
          published: true,
          archived: { $ne: true },
          title: new RegExp(`^${escaped}$`, 'i'),
        }).exec();
        if (exam) break;
      }
    }

    const genericTokens = new Set(['test', 'exam', 'practice', 'mock', 'set', 'quiz', 'series']);
    if (!exam && cleanKey.length >= 3 && !genericTokens.has(cleanKey.toLowerCase())) {
      const escaped = cleanKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      exam = await Exam.findOne({
        published: true,
        archived: { $ne: true },
        $or: [{ code: new RegExp(escaped, 'i') }, { title: new RegExp(escaped, 'i') }],
      })
        .sort({ createdAt: -1 })
        .exec();
    }

    if (!exam) {
      throw new HttpError(
        404,
        'exam_not_found',
        'This examination is no longer available in the student portal or has been removed by the administrator.'
      );
    }
    if (!exam.questions || exam.questions.length === 0) {
      throw new HttpError(409, 'empty_exam', 'This exam has no questions yet.');
    }

    const existing = await findLiveAttempt(studentId, exam.id, body.mode);

    if (existing) {
      const attempt = await expireIfOverdue(existing);
      if (attempt.status === 'in_progress') {
        const snap = (attempt as any).examSnapshot;
        const snapshotQuestions = (snap?.questions ?? exam.questions) as QuestionLike[];
        const result: StartAttemptResult = {
          attemptId: String(attempt._id),
          exam: summaryOf(snap ? { ...snap, _id: exam._id } : exam),
          questions: toPublicQuestions(snapshotQuestions, attempt.mode as 'exam' | 'practice'),
          clock: buildClock(attempt),
          state: {
            currentIndex: attempt.state?.currentIndex ?? 0,
            selectedOptions: readSelected(attempt),
            markedForReview: readMarked(attempt),
            visitedQuestions: attempt.state?.visitedQuestions
              ? typeof attempt.state.visitedQuestions.get === 'function'
                ? Object.fromEntries(attempt.state.visitedQuestions)
                : { ...(attempt.state.visitedQuestions as object) }
              : {},
          },
        };
        res.json(result);
        return;
      }
    }

    const startedAt = new Date();
    const expiresAt = new Date(startedAt.getTime() + exam.durationMinutes * 60 * 1000);
    const examPlain = exam.toObject();
    const examSnapshot = {
      id: String(exam._id),
      code: examPlain.code,
      title: examPlain.title,
      description: examPlain.description,
      category: examPlain.category,
      durationMinutes: examPlain.durationMinutes,
      totalMarks: examPlain.totalMarks,
      negativeMarking: examPlain.negativeMarking,
      difficulty: examPlain.difficulty,
      instructions: examPlain.instructions ?? [],
      isPractice: Boolean(examPlain.isPractice || examPlain.negativeMarking === 0),
      showExplanationsAfterSubmit: examPlain.showExplanationsAfterSubmit !== false,
      version: examPlain.version ?? 1,
      questions: examPlain.questions,
    };

    const attempt = await Attempt.create({
      studentId,
      examId: exam._id,
      examVersion: examPlain.version ?? 1,
      examSnapshot,
      mode: body.mode,
      status: 'in_progress',
      startedAt,
      expiresAt,
      state: {
        currentIndex: 0,
        selectedOptions: new Map(),
        markedForReview: new Map(),
        visitedQuestions: new Map(),
      },
    });

    const result: StartAttemptResult = {
      attemptId: String(attempt._id),
      exam: summaryOf(exam),
      questions: toPublicQuestions(exam.questions, body.mode),
      clock: buildClock(attempt, startedAt),
    };
    res.status(201).json(result);
  })
);

/** GET /api/attempts/:id/questions */
attemptRouter.get(
  '/:id/questions',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const attempt = await loadOwnedAttempt(req.user!.id, id);

    if (attempt.status !== 'in_progress') {
      throw new HttpError(409, 'attempt_closed', 'This attempt is already submitted.');
    }

    const snap = (attempt as any).examSnapshot;
    let questions = snap?.questions as QuestionLike[] | undefined;
    if (!questions) {
      const exam = await Exam.findById(attempt.examId).exec();
      if (!exam) throw new HttpError(404, 'not_found', 'Exam not found.');
      questions = exam.questions as unknown as QuestionLike[];
    }

    res.json({
      questions: toPublicQuestions(questions ?? [], attempt.mode as 'exam' | 'practice'),
      clock: buildClock(attempt),
    });
  })
);

/** PATCH /api/attempts/:id/state — autosave */
attemptRouter.patch(
  '/:id/state',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const patch = stateSchema.parse(req.body);
    const attempt = await loadOwnedAttempt(req.user!.id, id);

    if (attempt.status !== 'in_progress') {
      throw new HttpError(409, 'attempt_closed', 'This attempt is already submitted.');
    }

    if (patch.currentIndex !== undefined) attempt.state.currentIndex = patch.currentIndex;
    if (patch.selectedOptions !== undefined) {
      attempt.state.selectedOptions = new Map(Object.entries(patch.selectedOptions));
    }
    if (patch.markedForReview !== undefined) {
      attempt.state.markedForReview = new Map(Object.entries(patch.markedForReview));
    }
    if (patch.visitedQuestions !== undefined) {
      attempt.state.visitedQuestions = new Map(Object.entries(patch.visitedQuestions));
    }

    await attempt.save();

    res.json({ ok: true, clock: buildClock(attempt) });
  })
);

/** POST /api/attempts/:id/heartbeat */
attemptRouter.post(
  '/:id/heartbeat',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const attempt = await expireIfOverdue(await loadOwnedAttempt(req.user!.id, id));
    res.json({ clock: buildClock(attempt) });
  })
);

/**
 * POST /api/attempts/:id/submit
 * Idempotent when the same `Idempotency-Key` header or `idempotencyKey` body field is provided.
 * Grades exclusively against the server-stored snapshot/answer key.
 */
attemptRouter.post(
  '/:id/submit',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const headerKey =
      typeof req.headers['idempotency-key'] === 'string'
        ? req.headers['idempotency-key'].trim()
        : typeof req.headers['x-idempotency-key'] === 'string'
        ? req.headers['x-idempotency-key'].trim()
        : undefined;

    const parsedBody =
      req.body && typeof req.body === 'object' && Object.keys(req.body).length > 0
        ? stateSchema.parse(req.body)
        : {};
    const idempotencyKey = (headerKey || parsedBody.idempotencyKey || '').slice(0, 128) || null;

    const attempt = await loadOwnedAttempt(req.user!.id, id);

    if (attempt.status !== 'in_progress') {
      const existingKey = (attempt as any).idempotencyKey as string | null | undefined;
      const cachedResult = (attempt as any).cachedResult as GradeResult | null | undefined;
      if (idempotencyKey && existingKey && idempotencyKey === existingKey && cachedResult) {
        res.json({ result: cachedResult, idempotent: true });
        return;
      }
      throw new HttpError(409, 'already_submitted', 'This attempt was already submitted.');
    }

    if (parsedBody.currentIndex !== undefined) attempt.state.currentIndex = parsedBody.currentIndex;
    if (parsedBody.selectedOptions !== undefined) {
      attempt.state.selectedOptions = new Map(Object.entries(parsedBody.selectedOptions));
    }
    if (parsedBody.markedForReview !== undefined) {
      attempt.state.markedForReview = new Map(Object.entries(parsedBody.markedForReview));
    }
    if (parsedBody.visitedQuestions !== undefined) {
      attempt.state.visitedQuestions = new Map(Object.entries(parsedBody.visitedQuestions));
    }

    const expired = new Date(attempt.expiresAt).getTime() <= Date.now();
    attempt.status = expired ? 'expired' : 'submitted';
    attempt.submittedAt = new Date();
    const timeTakenSeconds = Math.max(
      0,
      Math.round((attempt.submittedAt.getTime() - new Date(attempt.startedAt).getTime()) / 1000)
    );

    const snapshot = (attempt as any).examSnapshot;
    const examSource = snapshot ?? (await Exam.findById(attempt.examId).exec());
    if (!examSource) throw new HttpError(404, 'not_found', 'Exam not found.');

    const questions = (examSource.questions ?? []) as QuestionLike[];
    const result = gradeAttempt(attempt, examSource, questions, timeTakenSeconds);

    attempt.score = result.totalScore;
    attempt.maxScore = result.maxScore;
    attempt.percentage = result.scorePercentage;
    attempt.correctCount = result.correctCount;
    attempt.incorrectCount = result.incorrectCount;
    attempt.unattemptedCount = result.unattemptedCount;
    attempt.markedCount = result.markedCount;
    (attempt as any).timeTakenSeconds = timeTakenSeconds;
    if (idempotencyKey) {
      (attempt as any).idempotencyKey = idempotencyKey;
    }
    (attempt as any).cachedResult = result;
    await attempt.save();

    res.json({ result });
  })
);

/** GET /api/attempts — the signed-in student's attempt history. */
attemptRouter.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const attempts = await Attempt.find({
      studentId: req.user!.id,
      clearedByStudent: { $ne: true },
      status: { $in: ['submitted', 'expired'] },
    })
      .sort({ submittedAt: -1, createdAt: -1 })
      .limit(100)
      .lean()
      .exec();

    const examIds = [...new Set(attempts.map((a) => a.examId))];
    const exams = await Exam.find({ _id: { $in: examIds } })
      .select('title code')
      .lean()
      .exec();
    const byId = new Map(exams.map((e) => [String(e._id), e]));

    res.json({
      attempts: attempts.map((a) =>
        toAttemptSummary(a as unknown as AttemptDoc, byId.get(String(a.examId)) ?? null)
      ),
    });
  })
);

/** GET /api/attempts/:id/review — allows owning student to review a closed attempt from history */
attemptRouter.get(
  '/:id/review',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const attempt = await loadOwnedAttempt(req.user!.id, id);
    if (attempt.status === 'in_progress') {
      throw new HttpError(409, 'attempt_in_progress', 'Finish submitting the attempt before reviewing.');
    }

    const cached = (attempt as any).cachedResult as GradeResult | null | undefined;
    if (cached) {
      res.json({ result: cached });
      return;
    }

    const snapshot = (attempt as any).examSnapshot;
    const examSource = snapshot ?? (await Exam.findById(attempt.examId).exec());
    if (!examSource) throw new HttpError(404, 'not_found', 'Exam not found.');

    const result = gradeAttempt(
      attempt,
      examSource,
      (examSource.questions ?? []) as QuestionLike[],
      (attempt as any).timeTakenSeconds ?? 0
    );
    res.json({ result });
  })
);

/** DELETE /api/attempts/:id — student dismissing an attempt from their personal view */
attemptRouter.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const student = req.user!;
    const { id } = z.object({ id: z.string().min(1) }).parse(req.params);
    if (!mongoose.isValidObjectId(id)) {
      res.json({ ok: true, deleted: false, preservedForAdmin: true });
      return;
    }
    const attempt = await Attempt.findOneAndUpdate(
      { _id: id, studentId: student.id },
      { $set: { clearedByStudent: true, clearedAtStudent: new Date() } }
    ).exec();
    res.json({ ok: true, deleted: !!attempt, preservedForAdmin: true });
  })
);

/** DELETE /api/attempts — student clearing history from their personal view */
attemptRouter.delete(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const student = req.user!;
    const result = await Attempt.updateMany(
      { studentId: student.id, clearedByStudent: { $ne: true } },
      { $set: { clearedByStudent: true, clearedAtStudent: new Date() } }
    ).exec();
    res.json({ ok: true, attemptsCleared: result.modifiedCount, preservedForAdmin: true });
  })
);

async function loadOwnedAttempt(studentId: string, attemptId: string): Promise<AttemptDoc> {
  if (!mongoose.isValidObjectId(attemptId)) {
    throw new HttpError(404, 'not_found', 'Attempt not found.');
  }
  const attempt = await Attempt.findById(attemptId).exec();
  if (!attempt) throw new HttpError(404, 'not_found', 'Attempt not found.');
  if (String(attempt.studentId) !== studentId) {
    throw new HttpError(403, 'forbidden', 'This attempt belongs to another student.');
  }
  return attempt;
}
