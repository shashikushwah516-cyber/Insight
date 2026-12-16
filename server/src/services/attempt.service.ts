import { Attempt, type AttemptDoc, type ExamDoc } from '../models/index.js';
import type { AttemptClock, AttemptSummary, ExamSummary } from '../../../shared/types.js';

/** Maps an Exam document to the safe catalog shape (no questions attached). */
export function toExamSummary(exam: ExamDoc): ExamSummary {
  const anyExam = exam as any;
  const hasDiagrams = (exam.questions ?? []).some((q) => Boolean(q.diagramUrl || (q as any).graph?.enabled));
  const hasMath = (exam.questions ?? []).some(
    (q) => Boolean(q.mathLatex || q.options?.some((o) => Boolean(o.mathLatex)))
  );
  const languages = Array.from(
    new Set((exam.questions ?? []).map((q) => (q as any).language || 'en'))
  );

  return {
    id: String(exam._id),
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
    sections: [...new Set((exam.questions ?? []).map((q) => q.section))],
    questionCount: exam.questions?.length ?? 0,
    instructions: anyExam.instructions ?? [],
    published: Boolean(exam.published),
    archived: Boolean(anyExam.archived),
    version: anyExam.version ?? 1,
    isPractice: Boolean(anyExam.isPractice || exam.negativeMarking === 0),
    showExplanationsAfterSubmit: anyExam.showExplanationsAfterSubmit !== false,
    accessibilityMetadata: {
      hasDiagrams: anyExam.accessibilityMetadata?.hasDiagrams ?? hasDiagrams,
      hasMath: anyExam.accessibilityMetadata?.hasMath ?? hasMath,
      screenReaderVerified: anyExam.accessibilityMetadata?.screenReaderVerified ?? true,
      altTextComplete: anyExam.accessibilityMetadata?.altTextComplete ?? true,
      languages: anyExam.accessibilityMetadata?.languages?.length
        ? anyExam.accessibilityMetadata.languages
        : languages,
    },
  };
}

export function toAttemptSummary(
  attempt: AttemptDoc,
  exam?: { title?: string; code?: string } | null
): AttemptSummary {
  const snapshot = (attempt as any).examSnapshot as { title?: string; code?: string } | null | undefined;
  return {
    id: String(attempt._id),
    studentId: String(attempt.studentId),
    examId: String(attempt.examId),
    examTitle: snapshot?.title ?? exam?.title ?? '',
    examCode: snapshot?.code ?? exam?.code ?? '',
    mode: attempt.mode as AttemptSummary['mode'],
    status: attempt.status as AttemptSummary['status'],
    startedAt: new Date(attempt.startedAt).toISOString(),
    expiresAt: new Date(attempt.expiresAt).toISOString(),
    submittedAt: attempt.submittedAt ? new Date(attempt.submittedAt).toISOString() : null,
    score: attempt.score ?? null,
    maxScore: attempt.maxScore ?? null,
    percentage: attempt.percentage ?? null,
    correctCount: attempt.correctCount ?? null,
    incorrectCount: attempt.incorrectCount ?? null,
    unattemptedCount: attempt.unattemptedCount ?? null,
    timeTakenSeconds:
      (attempt as any).timeTakenSeconds ??
      (attempt.submittedAt
        ? Math.max(
            0,
            Math.round((new Date(attempt.submittedAt).getTime() - new Date(attempt.startedAt).getTime()) / 1000)
          )
        : null),
  };
}

export function buildClock(attempt: AttemptDoc, serverNow = new Date()): AttemptClock {
  const expiresAt = new Date(attempt.expiresAt);
  return {
    attemptId: String(attempt._id),
    serverNow: serverNow.toISOString(),
    expiresAt: expiresAt.toISOString(),
    remainingSeconds: Math.max(0, Math.floor((expiresAt.getTime() - serverNow.getTime()) / 1000)),
    status: attempt.status as AttemptClock['status'],
  };
}

export async function findLiveAttempt(
  studentId: string,
  examId: string,
  mode: 'exam' | 'practice'
): Promise<AttemptDoc | null> {
  return Attempt.findOne({ studentId, examId, mode, status: 'in_progress' })
    .sort({ startedAt: -1 })
    .exec();
}

export async function expireIfOverdue(attempt: AttemptDoc): Promise<AttemptDoc> {
  if (attempt.status !== 'in_progress') return attempt;
  if (new Date(attempt.expiresAt).getTime() > Date.now()) return attempt;

  attempt.status = 'expired';
  attempt.submittedAt = new Date();
  await attempt.save();
  return attempt;
}
