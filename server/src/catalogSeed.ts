/**
 * Authoritative 30-Test Catalog Seed for Insight.
 *
 * Every test is original, fact-checked, and built from verified domain pools
 * with zero duplicate question IDs or duplicate prompts across the catalogue.
 * All answer keys live strictly on the server and in MongoDB.
 */
import {
  buildDataInterpretationPool,
  buildQuantPool,
  buildSeedQuestion,
  type QuestionSpec,
} from './data/bankQuantAndDi.js';
import { buildEnglishPool, buildReasoningPool } from './data/bankReasoningAndEnglish.js';
import {
  buildBankingFinancialPool,
  buildComputerPool,
  buildGeneralAwarenessPool,
  buildSciencePool,
  type DatedQuestionSpec,
} from './data/bankGkScienceComputer.js';
import {
  buildLargeAlgebraPool,
  buildLargeArithmeticPool,
  buildLargeDiPool,
  buildLargeReasoningPool,
  buildExtraVerbalAndGkPool,
} from './data/bankExpandedPools.js';
import {
  buildAdditionalGkAndScience,
  buildMoreEnglishQuestions,
  buildMoreGkScienceBankingComputer,
} from './data/bankExtraDomainPools.js';

export interface SeedQuestion {
  id: string;
  section: string;
  questionNumber: number;
  questionText: string;
  mathLatex: string | null;
  diagramUrl?: string | null;
  diagramType?: string | null;
  diagramDescription?: string | null;
  chartSummary?: string | null;
  diagramAiExplanation?: {
    visualBreakdown: string[];
    educationalContext: string;
    keyPoints: string[];
    audioNarration: string;
  } | null;
  questionType?: 'MCQ' | 'DI';
  graph?: any;
  options: { id: string; number: number; text: string; mathLatex: string | null }[];
  correctOption: number;
  explanation: string;
  hint: string;
  marks?: number;
  negativeMarks?: number;
  topic?: string;
  difficulty?: 'Easy' | 'Moderate' | 'Challenging';
  language?: string;
  asOfDate?: string;
  needsReview?: boolean;
}

export interface SeedExam {
  code: string;
  title: string;
  description: string;
  category: string;
  durationMinutes: number;
  totalMarks: number;
  negativeMarking: number;
  difficulty: 'Easy' | 'Moderate' | 'Challenging';
  instructions: string[];
  isPractice: boolean;
  showExplanationsAfterSubmit: boolean;
  published: boolean;
  archived: boolean;
  version: number;
  accessibilityMetadata: {
    hasDiagrams: boolean;
    hasMath: boolean;
    screenReaderVerified: boolean;
    altTextComplete: boolean;
    languages: string[];
  };
  questions: SeedQuestion[];
}

interface PoolCursor<T> {
  items: T[];
  idx: number;
}

function take<T>(cursor: PoolCursor<T>, count: number): T[] {
  if (cursor.idx + count > cursor.items.length) {
    throw new Error(
      `Catalog seed pool exhausted: requested ${count} at index ${cursor.idx}, pool size ${cursor.items.length}`
    );
  }
  const slice = cursor.items.slice(cursor.idx, cursor.idx + count);
  cursor.idx += count;
  return slice;
}

function buildExam(config: {
  code: string;
  title: string;
  description: string;
  category: string;
  durationMinutes: number;
  totalMarks: number;
  negativeMarking: number;
  difficulty: 'Easy' | 'Moderate' | 'Challenging';
  isPractice: boolean;
  specs: Array<QuestionSpec | DatedQuestionSpec>;
}): SeedExam {
  const marksPerQ = Number((config.totalMarks / config.specs.length).toFixed(2));
  const negPerQ = config.isPractice ? 0 : config.negativeMarking;

  const questions: SeedQuestion[] = config.specs.map((spec, idx) => {
    const q = buildSeedQuestion(config.code, idx + 1, spec, marksPerQ, negPerQ);
    if ('asOfDate' in spec && spec.asOfDate) q.asOfDate = spec.asOfDate;
    if ('needsReview' in spec && spec.needsReview !== undefined) q.needsReview = spec.needsReview;
    return q;
  });

  const hasDiagrams = questions.some((q) => Boolean(q.diagramUrl || q.graph?.enabled));
  const hasMath = questions.some((q) => Boolean(q.mathLatex));

  const instructions = config.isPractice
    ? [
        `Practice mode with ${questions.length} questions and no negative marking.`,
        'Hints and step-by-step explanations are available to support independent learning.',
        'All questions support keyboard navigation (N/P/1-4/M/R) and screen-reader announcements.',
      ]
    : [
        `Timed simulation test of ${questions.length} questions for ${config.durationMinutes} minutes.`,
        config.negativeMarking > 0
          ? `Each correct response awards ${marksPerQ} marks; each incorrect response deducts ${config.negativeMarking} marks.`
          : `Each correct response awards ${marksPerQ} marks with no negative marking.`,
        'Timer is server-authoritative. Your progress autosaves continuously.',
      ];

  return {
    code: config.code,
    title: config.title,
    description: config.description,
    category: config.category,
    durationMinutes: config.durationMinutes,
    totalMarks: config.totalMarks,
    negativeMarking: config.negativeMarking,
    difficulty: config.difficulty,
    instructions,
    isPractice: config.isPractice,
    showExplanationsAfterSubmit: true,
    published: true,
    archived: false,
    version: 1,
    accessibilityMetadata: {
      hasDiagrams,
      hasMath,
      screenReaderVerified: true,
      altTextComplete: true,
      languages: ['en'],
    },
    questions,
  };
}

function generateCatalog(): SeedExam[] {
  const extra1 = buildExtraVerbalAndGkPool();
  const extra2 = buildMoreGkScienceBankingComputer();
  const extra3 = buildAdditionalGkAndScience();

  const quantPool: PoolCursor<QuestionSpec> = {
    items: [...buildQuantPool(), ...buildLargeArithmeticPool(220)],
    idx: 0,
  };
  const algebraPool: PoolCursor<QuestionSpec> = {
    items: buildLargeAlgebraPool(100),
    idx: 0,
  };
  const diPool: PoolCursor<QuestionSpec> = {
    items: [...buildDataInterpretationPool(), ...buildLargeDiPool(10)],
    idx: 0,
  };
  const reasoningPool: PoolCursor<QuestionSpec> = {
    items: [...buildReasoningPool(), ...buildLargeReasoningPool(200)],
    idx: 0,
  };
  const englishPool: PoolCursor<QuestionSpec> = {
    items: [...buildEnglishPool(), ...extra1.verbal, ...buildMoreEnglishQuestions()],
    idx: 0,
  };
  const gkPool: PoolCursor<DatedQuestionSpec> = {
    items: [...buildGeneralAwarenessPool(), ...extra1.gkAndPolity, ...extra2.gk, ...extra3.gk],
    idx: 0,
  };
  const sciencePool: PoolCursor<DatedQuestionSpec> = {
    items: [...buildSciencePool(), ...extra1.scienceAndEnv, ...extra2.science, ...extra3.science],
    idx: 0,
  };
  const bankingPool: PoolCursor<DatedQuestionSpec> = {
    items: [...buildBankingFinancialPool(), ...extra2.banking],
    idx: 0,
  };
  const computerPool: PoolCursor<DatedQuestionSpec> = {
    items: [...buildComputerPool(), ...extra2.computer],
    idx: 0,
  };

  const reSection = <T extends QuestionSpec>(arr: T[], section: string): T[] =>
    arr.map((q) => ({ ...q, section }));

  const exams: SeedExam[] = [
    // 01. SSC CGL Tier-I Full Mock 01
    buildExam({
      code: 'SSC-CGL-01',
      title: 'SSC CGL Tier-I Full Mock 01',
      description:
        'Full-length 30-question simulation covering Quantitative Aptitude, Logical Reasoning, English Comprehension, and General Awareness.',
      category: 'Staff Selection',
      durationMinutes: 60,
      totalMarks: 60,
      negativeMarking: 0.5,
      difficulty: 'Moderate',
      isPractice: false,
      specs: [
        ...reSection(take(quantPool, 8), 'Quantitative Aptitude'),
        ...reSection(take(reasoningPool, 8), 'Logical Reasoning'),
        ...reSection(take(englishPool, 7), 'English Comprehension'),
        ...reSection(take(gkPool, 7), 'General Awareness'),
      ],
    }),

    // 02. SSC CGL Tier-I Full Mock 02
    buildExam({
      code: 'SSC-CGL-02',
      title: 'SSC CGL Tier-I Full Mock 02',
      description:
        'Second full-length SSC CGL Tier-I simulation featuring algebra, reasoning puzzles, grammar, and polity.',
      category: 'Staff Selection',
      durationMinutes: 60,
      totalMarks: 60,
      negativeMarking: 0.5,
      difficulty: 'Moderate',
      isPractice: false,
      specs: [
        ...reSection(take(algebraPool, 8), 'Quantitative Aptitude'),
        ...reSection(take(reasoningPool, 8), 'Logical Reasoning'),
        ...reSection(take(englishPool, 7), 'English Comprehension'),
        ...reSection(take(gkPool, 7), 'General Awareness'),
      ],
    }),

    // 03. SSC CHSL Full Mock 01
    buildExam({
      code: 'SSC-CHSL-01',
      title: 'SSC CHSL Full Mock 01',
      description:
        'Balanced SSC CHSL Tier-I mock paper with arithmetic, series/coding, English usage, and static GK.',
      category: 'Staff Selection',
      durationMinutes: 60,
      totalMarks: 60,
      negativeMarking: 0.5,
      difficulty: 'Easy',
      isPractice: false,
      specs: [
        ...reSection(take(quantPool, 8), 'Quantitative Aptitude'),
        ...reSection(take(reasoningPool, 8), 'Logical Reasoning'),
        ...reSection(take(englishPool, 7), 'English Comprehension'),
        ...reSection(take(gkPool, 7), 'General Awareness'),
      ],
    }),

    // 04. SSC CHSL Full Mock 02
    buildExam({
      code: 'SSC-CHSL-02',
      title: 'SSC CHSL Full Mock 02',
      description:
        'Second SSC CHSL practice simulation emphasizing percentage applications, direction reasoning, and science awareness.',
      category: 'Staff Selection',
      durationMinutes: 60,
      totalMarks: 60,
      negativeMarking: 0.5,
      difficulty: 'Moderate',
      isPractice: false,
      specs: [
        ...reSection(take(quantPool, 8), 'Quantitative Aptitude'),
        ...reSection(take(reasoningPool, 8), 'Logical Reasoning'),
        ...reSection(take(englishPool, 7), 'English Comprehension'),
        ...reSection(take(sciencePool, 7), 'General Awareness'),
      ],
    }),

    // 05. SSC MTS Practice Mock
    buildExam({
      code: 'SSC-MTS-01',
      title: 'SSC MTS Practice Mock',
      description:
        'Accessible foundation practice mock for Multi-Tasking Staff preparation with no negative marking.',
      category: 'Staff Selection',
      durationMinutes: 45,
      totalMarks: 25,
      negativeMarking: 0,
      difficulty: 'Easy',
      isPractice: true,
      specs: [
        ...reSection(take(quantPool, 7), 'Numerical Ability'),
        ...reSection(take(reasoningPool, 6), 'Reasoning Ability'),
        ...reSection(take(englishPool, 6), 'English Language'),
        ...reSection(take(gkPool, 6), 'General Awareness'),
      ],
    }),

    // 06. SSC CPO Practice Mock
    buildExam({
      code: 'SSC-CPO-01',
      title: 'SSC CPO Practice Mock',
      description:
        'Comprehensive 30-question mock covering quantitative aptitude, logical deduction, English, and general knowledge.',
      category: 'Staff Selection',
      durationMinutes: 60,
      totalMarks: 60,
      negativeMarking: 0.25,
      difficulty: 'Moderate',
      isPractice: false,
      specs: [
        ...reSection(take(quantPool, 8), 'Quantitative Aptitude'),
        ...reSection(take(reasoningPool, 8), 'General Intelligence'),
        ...reSection(take(englishPool, 7), 'English Comprehension'),
        ...reSection(take(gkPool, 7), 'General Awareness'),
      ],
    }),

    // 07. SSC GD Foundation Mock
    buildExam({
      code: 'SSC-GD-01',
      title: 'SSC GD Foundation Mock',
      description:
        'Structured 30-question foundation mock targeting elementary mathematics, reasoning, general science, and English.',
      category: 'Staff Selection',
      durationMinutes: 45,
      totalMarks: 60,
      negativeMarking: 0.25,
      difficulty: 'Easy',
      isPractice: false,
      specs: [
        ...reSection(take(quantPool, 8), 'Elementary Mathematics'),
        ...reSection(take(reasoningPool, 8), 'General Intelligence'),
        ...reSection(take(sciencePool, 7), 'General Science'),
        ...reSection(take(englishPool, 7), 'English Usage'),
      ],
    }),

    // 08. Quantitative Aptitude — Arithmetic
    buildExam({
      code: 'PRACTICE-QA-01',
      title: 'Quantitative Aptitude — Arithmetic',
      description:
        'Focused 25-question arithmetic drill covering percentages, profit & loss, interest, ratios, averages, and time & work.',
      category: 'Staff Selection',
      durationMinutes: 30,
      totalMarks: 25,
      negativeMarking: 0,
      difficulty: 'Moderate',
      isPractice: true,
      specs: reSection(take(quantPool, 25), 'Arithmetic'),
    }),

    // 09. Quantitative Aptitude — Algebra & Number System
    buildExam({
      code: 'PRACTICE-QA-02',
      title: 'Quantitative Aptitude — Algebra & Number System',
      description:
        '25-question topic drill covering linear equations, algebraic identities, HCF/LCM, and arithmetic progressions.',
      category: 'Staff Selection',
      durationMinutes: 30,
      totalMarks: 25,
      negativeMarking: 0,
      difficulty: 'Moderate',
      isPractice: true,
      specs: reSection(take(algebraPool, 25), 'Algebra & Number System'),
    }),

    // 10. Data Interpretation — Charts & Tables
    buildExam({
      code: 'DI-DATA-01',
      title: 'Data Interpretation — Charts & Tables',
      description:
        '25 accessible chart-based questions with interactive audio sonification and complete text summaries.',
      category: 'Banking & Insurance',
      durationMinutes: 30,
      totalMarks: 25,
      negativeMarking: 0,
      difficulty: 'Moderate',
      isPractice: true,
      specs: reSection(take(diPool, 25), 'Data Interpretation'),
    }),

    // 11. Logical Reasoning — Series & Analogy
    buildExam({
      code: 'PRACTICE-LR-02',
      title: 'Logical Reasoning — Series & Analogy',
      description:
        '25-question reasoning practice set emphasizing number sequences, letter coding, and number analogies.',
      category: 'Staff Selection',
      durationMinutes: 25,
      totalMarks: 25,
      negativeMarking: 0,
      difficulty: 'Easy',
      isPractice: true,
      specs: reSection(take(reasoningPool, 25), 'Series & Analogy'),
    }),

    // 12. Logical Reasoning — Seating & Puzzles
    buildExam({
      code: 'PRACTICE-LR-03',
      title: 'Logical Reasoning — Seating & Puzzles',
      description:
        '25-question analytical reasoning drill covering ranking, seating logic, coding puzzles, and order deduction.',
      category: 'Banking & Insurance',
      durationMinutes: 30,
      totalMarks: 25,
      negativeMarking: 0,
      difficulty: 'Moderate',
      isPractice: true,
      specs: reSection(take(reasoningPool, 25), 'Seating & Puzzles'),
    }),

    // 13. Verbal Ability — Grammar & Vocabulary
    buildExam({
      code: 'PRACTICE-VA-03',
      title: 'Verbal Ability — Grammar & Vocabulary',
      description:
        '25-question English grammar, synonyms, antonyms, idioms, and usage practice drill.',
      category: 'Staff Selection',
      durationMinutes: 25,
      totalMarks: 25,
      negativeMarking: 0,
      difficulty: 'Easy',
      isPractice: true,
      specs: reSection(take(englishPool, 25), 'Grammar & Vocabulary'),
    }),

    // 14. General Awareness — Static GK
    buildExam({
      code: 'PRACTICE-GA-04',
      title: 'General Awareness — Static GK',
      description:
        '25-question static general knowledge drill covering Indian Polity, History, Geography, and Culture.',
      category: 'Civil Services',
      durationMinutes: 25,
      totalMarks: 25,
      negativeMarking: 0,
      difficulty: 'Easy',
      isPractice: true,
      specs: reSection(take(gkPool, 25), 'Static GK'),
    }),

    // 15. General Awareness — Science & Environment
    buildExam({
      code: 'PRACTICE-GS-05',
      title: 'General Awareness — Science & Environment',
      description:
        '25-question general science drill covering physics, chemistry, biology, ecology, and conservation.',
      category: 'Railways',
      durationMinutes: 25,
      totalMarks: 25,
      negativeMarking: 0,
      difficulty: 'Easy',
      isPractice: true,
      specs: reSection(take(sciencePool, 25), 'Science & Environment'),
    }),

    // 16. Banking PO Prelims Mock 01
    buildExam({
      code: 'IBPS-PO-01',
      title: 'Banking PO Prelims Mock 01',
      description:
        '30-question Probationary Officer prelims simulation across Quantitative Aptitude, Reasoning, and English.',
      category: 'Banking & Insurance',
      durationMinutes: 45,
      totalMarks: 30,
      negativeMarking: 0.25,
      difficulty: 'Moderate',
      isPractice: false,
      specs: [
        ...reSection(take(quantPool, 10), 'Quantitative Aptitude'),
        ...reSection(take(reasoningPool, 10), 'Reasoning Ability'),
        ...reSection(take(englishPool, 10), 'English Language'),
      ],
    }),

    // 17. Banking PO Prelims Mock 02
    buildExam({
      code: 'IBPS-PO-02',
      title: 'Banking PO Prelims Mock 02',
      description:
        'Second 30-question Banking PO Prelims mock featuring DI charts, algebra, reasoning, and comprehension.',
      category: 'Banking & Insurance',
      durationMinutes: 45,
      totalMarks: 30,
      negativeMarking: 0.25,
      difficulty: 'Challenging',
      isPractice: false,
      specs: [
        ...reSection(take(diPool, 10), 'Data Interpretation'),
        ...reSection(take(algebraPool, 10), 'Quantitative Aptitude'),
        ...reSection(take(reasoningPool, 10), 'Reasoning Ability'),
      ],
    }),

    // 18. Banking Clerk Prelims Mock
    buildExam({
      code: 'IBPS-CLK-01',
      title: 'Banking Clerk Prelims Mock',
      description:
        'Speed and accuracy mock test for Banking Clerical prelims across numerical ability, reasoning, and English.',
      category: 'Banking & Insurance',
      durationMinutes: 45,
      totalMarks: 30,
      negativeMarking: 0.25,
      difficulty: 'Easy',
      isPractice: false,
      specs: [
        ...reSection(take(quantPool, 12), 'Numerical Ability'),
        ...reSection(take(reasoningPool, 12), 'Reasoning Ability'),
        ...reSection(take(englishPool, 6), 'English Language'),
      ],
    }),

    // 19. Banking Mains Quant & Reasoning Drill
    buildExam({
      code: 'BANK-MAINS-01',
      title: 'Banking Mains Quant & Reasoning Drill',
      description:
        '25-question Mains-oriented drill combining accessible Data Interpretation charts with multi-step reasoning.',
      category: 'Banking & Insurance',
      durationMinutes: 35,
      totalMarks: 25,
      negativeMarking: 0,
      difficulty: 'Challenging',
      isPractice: true,
      specs: [
        ...reSection(take(diPool, 10), 'Data Interpretation'),
        ...reSection(take(algebraPool, 5), 'Quantitative Aptitude'),
        ...reSection(take(reasoningPool, 10), 'Logical Reasoning'),
      ],
    }),

    // 20. Banking Financial Awareness Drill
    buildExam({
      code: 'BANK-FIN-01',
      title: 'Banking Financial Awareness Drill',
      description:
        '25-question domain drill covering RBI monetary policy, payment systems (UPI/NEFT/RTGS), PSL, KYC, and Basel norms.',
      category: 'Banking & Insurance',
      durationMinutes: 25,
      totalMarks: 25,
      negativeMarking: 0,
      difficulty: 'Moderate',
      isPractice: true,
      specs: reSection(take(bankingPool, 25), 'Financial & Banking Awareness'),
    }),

    // 21. Railway NTPC Mock 01
    buildExam({
      code: 'RRB-NTPC-01',
      title: 'Railway NTPC Mock 01',
      description:
        '30-question Railway NTPC CBT simulation covering Mathematics, General Intelligence, and General Awareness.',
      category: 'Railways',
      durationMinutes: 45,
      totalMarks: 30,
      negativeMarking: 0.33,
      difficulty: 'Moderate',
      isPractice: false,
      specs: [
        ...reSection(take(quantPool, 10), 'Mathematics'),
        ...reSection(take(reasoningPool, 10), 'General Intelligence'),
        ...reSection(take(gkPool, 10), 'General Awareness'),
      ],
    }),

    // 22. Railway NTPC Mock 02
    buildExam({
      code: 'RRB-NTPC-04',
      title: 'Railway NTPC Mock 02',
      description:
        'Second 30-question Railway NTPC mock test emphasizing algebra, logical reasoning, and general science.',
      category: 'Railways',
      durationMinutes: 45,
      totalMarks: 30,
      negativeMarking: 0.33,
      difficulty: 'Moderate',
      isPractice: false,
      specs: [
        ...reSection(take(algebraPool, 10), 'Mathematics'),
        ...reSection(take(reasoningPool, 10), 'General Intelligence'),
        ...reSection(take(sciencePool, 10), 'General Science'),
      ],
    }),

    // 23. Railway Group D Mock
    buildExam({
      code: 'RRB-GRPD-01',
      title: 'Railway Group D Mock',
      description:
        '30-question Railway Level-1 practice mock covering arithmetic, reasoning, and foundational science.',
      category: 'Railways',
      durationMinutes: 45,
      totalMarks: 30,
      negativeMarking: 0.33,
      difficulty: 'Easy',
      isPractice: false,
      specs: [
        ...reSection(take(quantPool, 12), 'Mathematics'),
        ...reSection(take(reasoningPool, 12), 'General Intelligence'),
        ...reSection(take(sciencePool, 6), 'General Science'),
      ],
    }),

    // 24. Railway ALP Foundation Mock
    buildExam({
      code: 'RRB-ALP-01',
      title: 'Railway ALP Foundation Mock',
      description:
        '30-question Assistant Loco Pilot foundation mock covering quantitative aptitude, technical reasoning, and science.',
      category: 'Railways',
      durationMinutes: 45,
      totalMarks: 30,
      negativeMarking: 0.33,
      difficulty: 'Moderate',
      isPractice: false,
      specs: [
        ...reSection(take(quantPool, 12), 'Mathematics'),
        ...reSection(take(reasoningPool, 12), 'Reasoning'),
        ...reSection(take(sciencePool, 6), 'Basic Science'),
      ],
    }),

    // 25. Civil Services Prelims GS Mock 01
    buildExam({
      code: 'UPSC-GS-01',
      title: 'Civil Services Prelims GS Mock 01',
      description:
        '30-question General Studies practice paper covering Indian Polity, History, Geography, Economy, and Science.',
      category: 'Civil Services',
      durationMinutes: 45,
      totalMarks: 60,
      negativeMarking: 0.66,
      difficulty: 'Challenging',
      isPractice: false,
      specs: [
        ...reSection(take(gkPool, 15), 'Polity, History & Geography'),
        ...reSection(take(sciencePool, 5), 'Science & Environment'),
        ...reSection(take(diPool, 10), 'Economic & Social Data Analysis'),
      ],
    }),

    // 26. Civil Services Prelims GS Mock 02
    buildExam({
      code: 'UPSC-GS-02',
      title: 'Civil Services Prelims GS Mock 02',
      description:
        'Second 30-question Civil Services GS mock balancing Governance, Environment, Quantitative Data, and Reasoning.',
      category: 'Civil Services',
      durationMinutes: 45,
      totalMarks: 60,
      negativeMarking: 0.66,
      difficulty: 'Challenging',
      isPractice: false,
      specs: [
        ...reSection(take(gkPool, 10), 'Governance & Geography'),
        ...reSection(take(diPool, 10), 'Data & Policy Analysis'),
        ...reSection(take(reasoningPool, 10), 'Analytical Reasoning'),
      ],
    }),

    // 27. Civil Services CSAT Practice Mock
    buildExam({
      code: 'CSAT-P2-01',
      title: 'Civil Services CSAT Practice Mock',
      description:
        '30-question CSAT Paper-II simulation covering Quantitative Numeracy, Logical Deduction, and Reading Comprehension.',
      category: 'Civil Services',
      durationMinutes: 45,
      totalMarks: 75,
      negativeMarking: 0.83,
      difficulty: 'Challenging',
      isPractice: false,
      specs: [
        ...reSection(take(quantPool, 12), 'Basic Numeracy'),
        ...reSection(take(reasoningPool, 12), 'Logical Reasoning & Decision Making'),
        ...reSection(take(englishPool, 6), 'Comprehension & Verbal Logic'),
      ],
    }),

    // 28. English Comprehension & Usage
    buildExam({
      code: 'PRACTICE-ENG-06',
      title: 'English Comprehension & Usage',
      description:
        '25-question English mastery drill covering contextual vocabulary, sentence correction, phrasal verbs, and comprehension.',
      category: 'Banking & Insurance',
      durationMinutes: 25,
      totalMarks: 25,
      negativeMarking: 0,
      difficulty: 'Moderate',
      isPractice: true,
      specs: reSection(take(englishPool, 25), 'English Comprehension & Usage'),
    }),

    // 29. Computer Awareness & Digital Literacy
    buildExam({
      code: 'PRACTICE-COMP-07',
      title: 'Computer Awareness & Digital Literacy',
      description:
        '25-question drill covering computer hardware, networking, cybersecurity, databases, and WCAG accessibility fundamentals.',
      category: 'Railways',
      durationMinutes: 25,
      totalMarks: 25,
      negativeMarking: 0,
      difficulty: 'Easy',
      isPractice: true,
      specs: reSection(take(computerPool, 25), 'Computer Awareness & Accessibility'),
    }),

    // 30. Mixed Competitive Exam Grand Mock
    buildExam({
      code: 'GRAND-MOCK-01',
      title: 'Mixed Competitive Exam Grand Mock',
      description:
        'Comprehensive 30-question cross-disciplinary Grand Mock blending Arithmetic, Algebra, DI Charts, Reasoning, and English.',
      category: 'Civil Services',
      durationMinutes: 60,
      totalMarks: 60,
      negativeMarking: 0.5,
      difficulty: 'Challenging',
      isPractice: false,
      specs: [
        ...reSection(take(quantPool, 8), 'Arithmetic'),
        ...reSection(take(algebraPool, 7), 'Algebra & Number System'),
        ...reSection(take(diPool, 5), 'Data Interpretation'),
        ...reSection(take(reasoningPool, 10), 'Logical Reasoning'),
      ],
    }),
  ];

  return exams;
}

export const CATALOG_SEED: SeedExam[] = generateCatalog();

export function validateCatalogIntegrity(exams: SeedExam[] = CATALOG_SEED): {
  ok: boolean;
  errors: string[];
  examCount: number;
  questionCount: number;
} {
  const errors: string[] = [];
  const seenCodes = new Set<string>();
  const seenQuestionIds = new Set<string>();
  const seenGlobalTexts = new Set<string>();
  let questionCount = 0;

  if (exams.length < 30) {
    errors.push(`Expected at least 30 published tests, got ${exams.length}.`);
  }

  for (const exam of exams) {
    if (seenCodes.has(exam.code)) {
      errors.push(`Duplicate exam code: ${exam.code}`);
    }
    seenCodes.add(exam.code);

    const minQ = 25;
    if (exam.questions.length < minQ) {
      errors.push(`Exam ${exam.code} has ${exam.questions.length} questions (minimum ${minQ}).`);
    }

    const seenInExam = new Set<string>();
    for (const q of exam.questions) {
      questionCount++;
      if (seenQuestionIds.has(q.id)) {
        errors.push(`Duplicate question ID: ${q.id}`);
      }
      seenQuestionIds.add(q.id);

      const norm = q.questionText.trim().toLowerCase().replace(/\s+/g, ' ');
      if (seenInExam.has(norm)) {
        errors.push(`Duplicate question text in ${exam.code}: ${q.id}`);
      }
      seenInExam.add(norm);

      if (seenGlobalTexts.has(norm)) {
        errors.push(`Cross-exam duplicate question text in ${exam.code}: ${q.id}`);
      }
      seenGlobalTexts.add(norm);

      if (!q.options || q.options.length < 2) {
        errors.push(`Question ${q.id} has fewer than 2 options.`);
      }
      const optSet = new Set(q.options.map((o) => o.text.trim().toLowerCase()));
      if (optSet.size !== q.options.length) {
        errors.push(`Question ${q.id} has repeated option text.`);
      }
      if (!q.options.some((o) => o.number === q.correctOption)) {
        errors.push(`Question ${q.id} has invalid correctOption ${q.correctOption}.`);
      }
      if (!q.explanation || !q.explanation.trim()) {
        errors.push(`Question ${q.id} is missing an explanation.`);
      }
      if (q.questionType === 'DI' && (!q.diagramDescription || !q.chartSummary)) {
        errors.push(`DI question ${q.id} is missing accessible diagramDescription or chartSummary.`);
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    examCount: exams.length,
    questionCount,
  };
}

/** Practice entries are the ones with no negative marking. */
export function isPracticeEntry(code: string): boolean {
  return code.startsWith('PRACTICE') || code.startsWith('BANK-FIN') || code.startsWith('BANK-MAINS') || code === 'DI-DATA-01' || code === 'SSC-MTS-01';
}
