import type { SectionDiagnostic, GradeResult } from '../../../shared/types.js';
import type { AttemptDoc } from '../models/index.js';
import { toGradedQuestion, type QuestionLike } from './question.service.js';

export interface ExamScoringLike {
  title: string;
  totalMarks?: number;
  negativeMarking?: number;
  showExplanationsAfterSubmit?: boolean;
}

export function readSelected(attempt: AttemptDoc): Record<string, number> {
  const map = attempt.state?.selectedOptions;
  if (!map) return {};
  return typeof map.get === 'function' ? Object.fromEntries(map) : { ...(map as object) };
}

export function readMarked(attempt: AttemptDoc): Record<string, boolean> {
  const map = attempt.state?.markedForReview;
  if (!map) return {};
  return typeof map.get === 'function' ? Object.fromEntries(map) : { ...(map as object) };
}

/**
 * Scores a closed attempt authoritatively on the server.
 * Uses per-question marks/negativeMarks when present, otherwise distributes
 * `exam.totalMarks` evenly across questions and applies `exam.negativeMarking`
 * in exam mode (0 in practice mode).
 */
export function gradeAttempt(
  attempt: AttemptDoc,
  exam: ExamScoringLike,
  questions: QuestionLike[],
  timeTakenSeconds?: number
): GradeResult {
  const selected = readSelected(attempt);
  const marked = readMarked(attempt);
  const isPractice = attempt.mode === 'practice';
  const defaultNegative = isPractice ? 0 : (exam.negativeMarking || 0);
  const showExplanations = exam.showExplanationsAfterSubmit !== false;

  const hasExplicitPerQuestionMarks = questions.some((q) => typeof q.marks === 'number' && q.marks > 0);
  const defaultMarksPerQ =
    questions.length > 0 && exam.totalMarks && exam.totalMarks > 0
      ? exam.totalMarks / questions.length
      : 1;

  let attemptedCount = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let markedCount = 0;
  let rawScore = 0;
  let computedMaxScore = 0;

  const sectionMap = new Map<string, { total: number; attempted: number; correct: number }>();

  const graded = questions.map((q) => {
    const userAnswer = selected[q.id] ?? null;
    const isCorrect = userAnswer !== null && userAnswer === q.correctOption;
    const qMarks = hasExplicitPerQuestionMarks ? (q.marks ?? 1) : defaultMarksPerQ;
    const qNeg = isPractice ? 0 : (q.negativeMarks ?? defaultNegative);

    computedMaxScore += qMarks;

    if (userAnswer !== null) {
      attemptedCount++;
      if (isCorrect) {
        correctCount++;
        rawScore += qMarks;
      } else {
        incorrectCount++;
        rawScore -= qNeg;
      }
    }
    if (marked[q.id]) markedCount++;

    const bucket = sectionMap.get(q.section) ?? { total: 0, attempted: 0, correct: 0 };
    bucket.total++;
    if (userAnswer !== null) {
      bucket.attempted++;
      if (isCorrect) bucket.correct++;
    }
    sectionMap.set(q.section, bucket);

    return toGradedQuestion(q, userAnswer, attempt.mode as 'exam' | 'practice', showExplanations);
  });

  const totalQuestions = questions.length;
  const unattemptedCount = Math.max(0, totalQuestions - attemptedCount);
  const maxScore = hasExplicitPerQuestionMarks
    ? Number(computedMaxScore.toFixed(2))
    : Number((exam.totalMarks && exam.totalMarks > 0 ? exam.totalMarks : totalQuestions).toFixed(2));
  const totalScore = Number(rawScore.toFixed(2));
  const accuracy = attemptedCount > 0 ? Math.round((correctCount / attemptedCount) * 100) : 0;
  const scorePercentage =
    maxScore > 0 ? Math.max(0, Math.round((totalScore / maxScore) * 100)) : 0;

  const sectionDiagnostics: SectionDiagnostic[] = [...sectionMap.entries()].map(
    ([section, s]) => ({
      section,
      total: s.total,
      attempted: s.attempted,
      correct: s.correct,
      accuracy: s.attempted > 0 ? Math.round((s.correct / s.attempted) * 100) : 0,
    })
  );

  const weakAreas: string[] = [];
  const strongAreas: string[] = [];
  for (const s of sectionDiagnostics) {
    (s.attempted === 0 || s.accuracy < 60 ? weakAreas : strongAreas).push(
      `${s.section} (Accuracy: ${s.accuracy}%)`
    );
  }

  const verbalSummary: string[] = [
    `Overall Score: ${totalScore.toFixed(2)} out of ${maxScore} maximum marks (${scorePercentage}%).`,
    `Attempted: ${attemptedCount} of ${totalQuestions} questions (${correctCount} correct, ${incorrectCount} incorrect, accuracy ${accuracy}%).`,
    `Unattempted: ${unattemptedCount} questions.`,
    `Marked for review during exam: ${markedCount} questions.`,
    weakAreas.length > 0
      ? `Focus areas recommended for practice: ${weakAreas.join(', ')}.`
      : 'Excellent performance across all sections.',
  ];

  return {
    attemptId: String(attempt._id),
    examTitle: exam.title,
    status: attempt.status as GradeResult['status'],
    totalQuestions,
    attemptedCount,
    correctCount,
    incorrectCount,
    unattemptedCount,
    markedCount,
    scorePercentage,
    accuracy,
    totalScore,
    maxScore,
    timeTakenSeconds,
    showExplanations,
    sectionDiagnostics,
    verbalSummary,
    weakAreas,
    strongAreas,
    questions: graded,
  };
}
