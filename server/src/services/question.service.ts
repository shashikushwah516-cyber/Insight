import type {
  ExamDifficulty,
  GradedQuestion,
  PublicQuestion,
} from '../../../shared/types.js';

export interface QuestionOptionLike {
  id: string;
  number: number;
  text: string;
  mathLatex?: string | null;
}

export interface QuestionLike {
  id: string;
  section: string;
  questionNumber: number;
  questionType?: 'MCQ' | 'DI' | null;
  questionText: string;
  mathLatex?: string | null;
  diagramUrl?: string | null;
  diagramType?: 'image' | 'svg' | 'chart' | 'geometry' | null;
  diagramDescription?: string | null;
  chartSummary?: string | null;
  diagramAiExplanation?: {
    visualBreakdown?: string[];
    educationalContext?: string;
    keyPoints?: string[];
    audioNarration?: string;
  } | null;
  graph?: any;
  options: QuestionOptionLike[];
  marks?: number | null;
  negativeMarks?: number | null;
  topic?: string | null;
  difficulty?: ExamDifficulty | string | null;
  language?: string | null;
  asOfDate?: string | null;
  correctOption: number;
  explanation: string;
  hint: string;
}

export type QuestionDoc = QuestionLike;

/**
 * Strips the answer key. Safe to call at any time during an attempt.
 * `hint` is included ONLY in practice mode.
 */
export function toPublicQuestion(
  question: QuestionLike,
  mode: 'exam' | 'practice'
): PublicQuestion {
  const base: PublicQuestion = {
    id: question.id,
    section: question.section,
    questionNumber: question.questionNumber,
    questionText: question.questionText,
    options: (question.options ?? []).map((o) => ({
      id: o.id,
      number: o.number,
      text: o.text,
      ...(o.mathLatex ? { mathLatex: o.mathLatex } : {}),
    })),
  };

  if (question.questionType) base.questionType = question.questionType as any;
  if (question.mathLatex) base.mathLatex = question.mathLatex;
  if (question.diagramUrl) base.diagramUrl = question.diagramUrl;
  if (question.diagramType) base.diagramType = question.diagramType as any;
  if (question.diagramDescription) base.diagramDescription = question.diagramDescription;
  if (question.chartSummary) base.chartSummary = question.chartSummary;
  if (typeof question.marks === 'number') base.marks = question.marks;
  if (typeof question.negativeMarks === 'number') base.negativeMarks = question.negativeMarks;
  if (question.topic) base.topic = question.topic;
  if (question.difficulty) base.difficulty = question.difficulty as ExamDifficulty;
  if (question.language) base.language = question.language;
  if (question.asOfDate) base.asOfDate = question.asOfDate;

  if (
    question.diagramAiExplanation &&
    ((typeof question.diagramAiExplanation.audioNarration === 'string' &&
      question.diagramAiExplanation.audioNarration.trim().length > 0) ||
      (typeof question.diagramAiExplanation.educationalContext === 'string' &&
        question.diagramAiExplanation.educationalContext.trim().length > 0) ||
      (Array.isArray(question.diagramAiExplanation.visualBreakdown) &&
        question.diagramAiExplanation.visualBreakdown.length > 0))
  ) {
    base.diagramAiExplanation = {
      visualBreakdown: question.diagramAiExplanation.visualBreakdown ?? [],
      educationalContext: question.diagramAiExplanation.educationalContext ?? '',
      keyPoints: question.diagramAiExplanation.keyPoints ?? [],
      audioNarration: question.diagramAiExplanation.audioNarration ?? '',
    };
  }
  if (question.graph && question.graph.enabled) {
    base.graph = {
      enabled: question.graph.enabled,
      type: question.graph.type || 'bar',
      title: question.graph.title || '',
      xAxisLabel: question.graph.xAxisLabel || '',
      yAxisLabel: question.graph.yAxisLabel || '',
      unit: question.graph.unit || '',
      data: (question.graph.data || []).map((d: any) => ({
        id: String(d.id || d.label),
        label: String(d.label),
        value: Number(d.value) || 0,
      })),
      sonification: {
        enabled: question.graph.sonification?.enabled ?? true,
        spatialAudio: question.graph.sonification?.spatialAudio ?? true,
        trendDetection: question.graph.sonification?.trendDetection ?? true,
        peakDetection: question.graph.sonification?.peakDetection ?? true,
        haptic: question.graph.sonification?.haptic ?? true,
        voiceDetail: question.graph.sonification?.voiceDetail || 'standard',
        minFrequency: question.graph.sonification?.minFrequency ?? 250,
        maxFrequency: question.graph.sonification?.maxFrequency ?? 900,
      },
    };
  }

  if (mode === 'practice') base.hint = question.hint;

  return base;
}

export function toPublicQuestions(
  questions: QuestionLike[],
  mode: 'exam' | 'practice'
): PublicQuestion[] {
  return questions.map((q) => toPublicQuestion(q, mode));
}

/**
 * Includes the answer key. ONLY call this from the submit handler, after the
 * attempt is closed. Respects `showExplanations` configuration.
 */
export function toGradedQuestion(
  question: QuestionLike,
  selectedOption: number | null,
  mode: 'exam' | 'practice',
  showExplanations = true
): GradedQuestion {
  return {
    ...toPublicQuestion(question, mode),
    selectedOption,
    correctOption: question.correctOption,
    isCorrect: selectedOption !== null && selectedOption === question.correctOption,
    explanation: showExplanations ? question.explanation : '',
    unattempted: selectedOption === null,
  };
}
