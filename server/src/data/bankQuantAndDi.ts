import type { SeedQuestion } from '../catalogSeed.js';

type Difficulty = 'Easy' | 'Moderate' | 'Challenging';

export interface QuestionSpec {
  section: string;
  topic: string;
  difficulty: Difficulty;
  questionText: string;
  mathLatex?: string | null;
  options: [string, string, string, string];
  correctOption: 1 | 2 | 3 | 4;
  explanation: string;
  hint: string;
  questionType?: 'MCQ' | 'DI';
  diagramType?: 'chart' | 'geometry' | 'svg' | 'image';
  diagramDescription?: string;
  chartSummary?: string;
  graph?: any;
}

export function buildSeedQuestion(
  examCode: string,
  qNum: number,
  spec: QuestionSpec,
  marks: number,
  negativeMarks: number
): SeedQuestion {
  const id = `${examCode}-q${qNum}`;
  return {
    id,
    section: spec.section,
    questionNumber: qNum,
    questionType: spec.questionType ?? 'MCQ',
    questionText: spec.questionText,
    mathLatex: spec.mathLatex ?? null,
    diagramType: spec.diagramType ?? null,
    diagramDescription: spec.diagramDescription ?? null,
    chartSummary: spec.chartSummary ?? null,
    graph: spec.graph,
    options: spec.options.map((text, idx) => ({
      id: `${id}-o${idx + 1}`,
      number: idx + 1,
      text,
      mathLatex: null,
    })),
    correctOption: spec.correctOption,
    explanation: spec.explanation,
    hint: spec.hint,
    marks,
    negativeMarks,
    topic: spec.topic,
    difficulty: spec.difficulty,
    language: 'en',
  };
}

/**
 * Generates deterministic, mathematically verified Quantitative Aptitude & DI questions.
 * Each entry has unique wording and exact arithmetic verification.
 */
export function buildQuantPool(): QuestionSpec[] {
  const items: QuestionSpec[] = [];

  // 1-16: Speed, Time & Distance (train/car/boat variations with exact integers)
  const trainCases = [
    { speedKmh: 72, plat: 250, sec: 26 },
    { speedKmh: 54, plat: 180, sec: 22 },
    { speedKmh: 90, plat: 310, sec: 24 },
    { speedKmh: 108, plat: 350, sec: 20 },
    { speedKmh: 36, plat: 140, sec: 28 },
    { speedKmh: 63, plat: 215, sec: 24 },
    { speedKmh: 81, plat: 270, sec: 20 },
    { speedKmh: 45, plat: 175, sec: 26 },
    { speedKmh: 99, plat: 320, sec: 20 },
    { speedKmh: 60, plat: 200, sec: 27 },
    { speedKmh: 50, plat: 160, sec: 25.2 },
    { speedKmh: 84, plat: 290, sec: 24 },
    { speedKmh: 75, plat: 225, sec: 21.6 },
    { speedKmh: 96, plat: 340, sec: 22.5 },
    { speedKmh: 66, plat: 210, sec: 24 },
    { speedKmh: 114, plat: 360, sec: 20 },
  ];

  const trainVerbs = [
    'crosses a platform',
    'passes a railway bridge',
    'clears a station deck',
    'travels past an overpass',
  ];

  trainCases.forEach((tc, idx) => {
    const mps = (tc.speedKmh * 5) / 18;
    const totalDist = Math.round(mps * tc.sec);
    const len = totalDist - tc.plat;
    const verb = trainVerbs[idx % trainVerbs.length];
    const correctPos = ((idx % 4) + 1) as 1 | 2 | 3 | 4;
    const distractors = [len - 30, len + 25, len + 55];
    const opts = [...distractors];
    opts.splice(correctPos - 1, 0, len);
    items.push({
      section: 'Quantitative Aptitude',
      topic: 'Time, Speed & Distance',
      difficulty: idx % 3 === 0 ? 'Easy' : 'Moderate',
      questionText: `A train travelling at ${tc.speedKmh} km/h ${verb} of length ${tc.plat} m in ${tc.sec} seconds. Find the length of the train.`,
      mathLatex: `v = ${tc.speedKmh} \\times \\frac{5}{18} = ${Number(mps.toFixed(2))} \\text{ m/s}`,
      options: opts.map((v) => `${v} metres`) as [string, string, string, string],
      correctOption: correctPos,
      explanation: `Speed = ${tc.speedKmh} × (5/18) = ${Number(mps.toFixed(2))} m/s. Total distance = ${Number(mps.toFixed(2))} × ${tc.sec} = ${totalDist} m. Train length = ${totalDist} - ${tc.plat} = ${len} metres.`,
      hint: 'Convert km/h to m/s by multiplying by 5/18, multiply by time, and subtract the platform/bridge length.',
    });
  });

  // 17-32: Profit, Loss & Discount
  const profitCases = [
    { cp: 800, markPct: 25, discPct: 10 },
    { cp: 1200, markPct: 30, discPct: 15 },
    { cp: 1500, markPct: 40, discPct: 20 },
    { cp: 2000, markPct: 20, discPct: 10 },
    { cp: 2500, markPct: 32, discPct: 12.5 },
    { cp: 600, markPct: 50, discPct: 20 },
    { cp: 1000, markPct: 35, discPct: 20 },
    { cp: 1600, markPct: 25, discPct: 12 },
    { cp: 900, markPct: 40, discPct: 15 },
    { cp: 1400, markPct: 30, discPct: 10 },
    { cp: 1800, markPct: 25, discPct: 8 },
    { cp: 2400, markPct: 35, discPct: 10 },
    { cp: 750, markPct: 40, discPct: 10 },
    { cp: 1100, markPct: 20, discPct: 5 },
    { cp: 3000, markPct: 28, discPct: 12.5 },
    { cp: 2200, markPct: 45, discPct: 20 },
  ];

  const goods = [
    'an ergonomic keyboard',
    'a Braille display unit',
    'a study desk',
    'a noise-cancelling headset',
    'an academic tablet',
    'a smart magnifier',
    'a laser printer',
    'a wireless scanner',
  ];

  profitCases.forEach((pc, idx) => {
    const mp = pc.cp * (1 + pc.markPct / 100);
    const sp = Number((mp * (1 - pc.discPct / 100)).toFixed(2));
    const item = goods[idx % goods.length];
    const correctPos = (((idx + 1) % 4) + 1) as 1 | 2 | 3 | 4;
    const opts = [Number((sp - 40).toFixed(2)), Number((sp + 36).toFixed(2)), Number((sp + 72).toFixed(2))];
    opts.splice(correctPos - 1, 0, sp);
    items.push({
      section: 'Quantitative Aptitude',
      topic: 'Profit, Loss & Discount',
      difficulty: idx % 2 === 0 ? 'Easy' : 'Moderate',
      questionText: `A retailer buys ${item} for Rs. ${pc.cp}, marks it ${pc.markPct}% above cost price, and offers a ${pc.discPct}% discount. What is the selling price?`,
      mathLatex: `SP = ${pc.cp} \\times \\left(1 + \\frac{${pc.markPct}}{100}\\right) \\times \\left(1 - \\frac{${pc.discPct}}{100}\\right)`,
      options: opts.map((v) => `Rs. ${v}`) as [string, string, string, string],
      correctOption: correctPos,
      explanation: `Marked Price = ${pc.cp} × ${(1 + pc.markPct / 100).toFixed(2)} = Rs. ${mp}. Selling Price = ${mp} × ${(1 - pc.discPct / 100).toFixed(3)} = Rs. ${sp}.`,
      hint: 'First compute Marked Price = CP × (1 + markup%), then apply the discount on Marked Price.',
    });
  });

  // 33-48: Simple & Compound Interest
  const siCases = [
    { p: 5000, r: 8, t: 3 },
    { p: 6400, r: 10, t: 2 },
    { p: 8000, r: 12, t: 2 },
    { p: 10000, r: 9, t: 3 },
    { p: 12000, r: 7.5, t: 4 },
    { p: 7500, r: 6, t: 4 },
    { p: 9000, r: 11, t: 2 },
    { p: 15000, r: 8, t: 2 },
    { p: 4500, r: 10, t: 3 },
    { p: 16000, r: 5, t: 3 },
    { p: 12500, r: 8, t: 2 },
    { p: 20000, r: 6.5, t: 2 },
    { p: 14000, r: 7, t: 3 },
    { p: 18000, r: 9, t: 2 },
    { p: 25000, r: 8, t: 2 },
    { p: 30000, r: 10, t: 2 },
  ];

  siCases.forEach((sc, idx) => {
    const isCI = idx % 2 === 1;
    if (!isCI) {
      const si = (sc.p * sc.r * sc.t) / 100;
      const correctPos = (((idx + 2) % 4) + 1) as 1 | 2 | 3 | 4;
      const opts = [si - 120, si + 150, si + 280];
      opts.splice(correctPos - 1, 0, si);
      items.push({
        section: 'Quantitative Aptitude',
        topic: 'Simple Interest',
        difficulty: 'Easy',
        questionText: `Find the simple interest earned on a deposit of Rs. ${sc.p} at ${sc.r}% per annum for ${sc.t} years.`,
        mathLatex: `SI = \\frac{${sc.p} \\times ${sc.r} \\times ${sc.t}}{100}`,
        options: opts.map((v) => `Rs. ${v}`) as [string, string, string, string],
        correctOption: correctPos,
        explanation: `SI = (P × R × T) / 100 = (${sc.p} × ${sc.r} × ${sc.t}) / 100 = Rs. ${si}.`,
        hint: 'Use Simple Interest = (Principal × Rate × Time) / 100.',
      });
    } else {
      const amount = sc.p * Math.pow(1 + sc.r / 100, sc.t);
      const ci = Number((amount - sc.p).toFixed(2));
      const correctPos = ((idx % 4) + 1) as 1 | 2 | 3 | 4;
      const opts = [
        Number((ci - 85).toFixed(2)),
        Number((ci + 110).toFixed(2)),
        Number((ci + 215).toFixed(2)),
      ];
      opts.splice(correctPos - 1, 0, ci);
      items.push({
        section: 'Quantitative Aptitude',
        topic: 'Compound Interest',
        difficulty: 'Moderate',
        questionText: `Calculate the compound interest on Rs. ${sc.p} invested at ${sc.r}% per annum compounded annually for ${sc.t} years.`,
        mathLatex: `CI = ${sc.p}\\left(1 + \\frac{${sc.r}}{100}\\right)^{${sc.t}} - ${sc.p}`,
        options: opts.map((v) => `Rs. ${v}`) as [string, string, string, string],
        correctOption: correctPos,
        explanation: `Amount = ${sc.p} × (1 + ${sc.r}/100)^${sc.t} = Rs. ${amount.toFixed(2)}. CI = ${amount.toFixed(2)} - ${sc.p} = Rs. ${ci}.`,
        hint: 'Compute Amount = P(1 + R/100)^T and subtract the Principal.',
      });
    }
  });

  // 49-64: Time & Work (Pipe/worker combinations)
  const workPairs = [
    [10, 15],
    [12, 24],
    [15, 30],
    [20, 30],
    [12, 18],
    [16, 24],
    [18, 36],
    [24, 40],
    [14, 21],
    [9, 18],
    [21, 28],
    [30, 45],
    [20, 60],
    [15, 20],
    [24, 36],
    [10, 40],
  ];

  workPairs.forEach(([a, b], idx) => {
    const combined = Number(((a * b) / (a + b)).toFixed(2));
    const isPipe = idx % 2 === 1;
    const correctPos = (((idx + 3) % 4) + 1) as 1 | 2 | 3 | 4;
    const opts = [
      Number((combined - 1.5).toFixed(2)),
      Number((combined + 2).toFixed(2)),
      Number((combined + 4.5).toFixed(2)),
    ];
    opts.splice(correctPos - 1, 0, combined);
    items.push({
      section: 'Quantitative Aptitude',
      topic: isPipe ? 'Pipes & Cisterns' : 'Time & Work',
      difficulty: 'Easy',
      questionText: isPipe
        ? `Pipe X fills a reservoir in ${a} hours and Pipe Y fills it in ${b} hours. Working together, how many hours do both pipes take to fill the reservoir?`
        : `Arjun completes a project in ${a} days and Meera completes the same project in ${b} days. In how many days will they finish working together?`,
      mathLatex: `\\frac{1}{T} = \\frac{1}{${a}} + \\frac{1}{${b}}`,
      options: opts.map((v) => `${v} ${isPipe ? 'hours' : 'days'}`) as [string, string, string, string],
      correctOption: correctPos,
      explanation: `Combined rate = 1/${a} + 1/${b} = (${a + b})/${a * b}. Time = (${a * b})/(${a + b}) = ${combined} ${isPipe ? 'hours' : 'days'}.`,
      hint: 'Combined time equals (a × b) / (a + b).',
    });
  });

  // 65-80: Algebra & Number System
  const quadCases = [
    { a: 2, r1: 3, r2: 0.5 },
    { a: 1, r1: 5, r2: -2 },
    { a: 1, r1: 7, r2: -3 },
    { a: 2, r1: 4, r2: -1.5 },
    { a: 1, r1: 9, r2: -4 },
    { a: 3, r1: 2, r2: -1 },
    { a: 1, r1: 6, r2: -5 },
    { a: 2, r1: 5, r2: -0.5 },
  ];
  quadCases.forEach((qc, idx) => {
    const b = -qc.a * (qc.r1 + qc.r2);
    const c = qc.a * qc.r1 * qc.r2;
    const bSign = b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`;
    const cSign = c >= 0 ? `+ ${c}` : `- ${Math.abs(c)}`;
    const correctPos = ((idx % 4) + 1) as 1 | 2 | 3 | 4;
    const opts = [`x = ${qc.r1 + 1}`, `x = ${qc.r1 + 2}`, `x = ${qc.r1 + 3}`];
    opts.splice(correctPos - 1, 0, `x = ${qc.r1}`);
    const eqText = `${qc.a === 1 ? '' : qc.a}x^2 ${bSign}x ${cSign} = 0`;
    items.push({
      section: 'Quantitative Aptitude',
      topic: 'Algebra & Quadratic Equations',
      difficulty: 'Moderate',
      questionText: `Find the positive integer root of the quadratic equation ${eqText}.`,
      mathLatex: eqText,
      options: opts as [string, string, string, string],
      correctOption: correctPos,
      explanation: `Factoring gives (x - ${qc.r1})(${qc.a}x ${qc.a * -qc.r2 >= 0 ? '+ ' + qc.a * -qc.r2 : '- ' + Math.abs(qc.a * -qc.r2)}) = 0, so the positive integer root is x = ${qc.r1}.`,
      hint: 'Substitute the positive options or factorize the quadratic expression.',
    });
  });

  // 73-84: Percentages, Averages, Ratios & Mixtures
  const ratioCases = [
    { total: 560, r1: 3, r2: 5 },
    { total: 720, r1: 4, r2: 5 },
    { total: 840, r1: 5, r2: 7 },
    { total: 960, r1: 7, r2: 9 },
    { total: 1080, r1: 4, r2: 5 },
    { total: 1200, r1: 7, r2: 8 },
    { total: 630, r1: 2, r2: 7 },
    { total: 910, r1: 6, r2: 7 },
  ];
  ratioCases.forEach((rc, idx) => {
    const larger = Math.round((rc.total * Math.max(rc.r1, rc.r2)) / (rc.r1 + rc.r2));
    const correctPos = (((idx + 1) % 4) + 1) as 1 | 2 | 3 | 4;
    const opts = [larger - 40, larger + 35, larger + 70];
    opts.splice(correctPos - 1, 0, larger);
    items.push({
      section: 'Quantitative Aptitude',
      topic: 'Ratios & Proportions',
      difficulty: 'Easy',
      questionText: `A grant of Rs. ${rc.total} is divided between two scholarship funds in the ratio ${rc.r1}:${rc.r2}. What is the larger share?`,
      options: opts.map((v) => `Rs. ${v}`) as [string, string, string, string],
      correctOption: correctPos,
      explanation: `Total parts = ${rc.r1} + ${rc.r2} = ${rc.r1 + rc.r2}. Larger share = (${Math.max(rc.r1, rc.r2)}/${rc.r1 + rc.r2}) × ${rc.total} = Rs. ${larger}.`,
      hint: 'Divide the total by the sum of ratio terms and multiply by the larger ratio number.',
    });
  });

  // 81-92: Geometry & Mensuration
  const mensCases = [
    { l: 18, w: 12, kind: 'rect' as const },
    { l: 24, w: 15, kind: 'rect' as const },
    { l: 30, w: 18, kind: 'rect' as const },
    { r: 7, kind: 'circle' as const },
    { r: 14, kind: 'circle' as const },
    { r: 21, kind: 'circle' as const },
    { a: 12, b: 16, kind: 'tri' as const },
    { a: 15, b: 20, kind: 'tri' as const },
  ];
  mensCases.forEach((mc, idx) => {
    const correctPos = (((idx + 2) % 4) + 1) as 1 | 2 | 3 | 4;
    if (mc.kind === 'rect') {
      const area = mc.l * mc.w;
      const opts = [area - 24, area + 18, area + 36];
      opts.splice(correctPos - 1, 0, area);
      items.push({
        section: 'Quantitative Aptitude',
        topic: 'Mensuration',
        difficulty: 'Easy',
        questionText: `A rectangular examination hall measures ${mc.l} m in length and ${mc.w} m in width. What is its floor area?`,
        options: opts.map((v) => `${v} sq m`) as [string, string, string, string],
        correctOption: correctPos,
        explanation: `Area of rectangle = length × width = ${mc.l} × ${mc.w} = ${area} sq m.`,
        hint: 'Multiply length by width.',
      });
    } else if (mc.kind === 'circle') {
      const area = Math.round((22 / 7) * mc.r * mc.r);
      const opts = [area - 44, area + 38, area + 88];
      opts.splice(correctPos - 1, 0, area);
      items.push({
        section: 'Quantitative Aptitude',
        topic: 'Mensuration',
        difficulty: 'Moderate',
        questionText: `Using pi = 22/7, calculate the area of a circular garden whose radius is ${mc.r} metres.`,
        mathLatex: `A = \\pi r^2 = \\frac{22}{7} \\times ${mc.r}^2`,
        options: opts.map((v) => `${v} sq m`) as [string, string, string, string],
        correctOption: correctPos,
        explanation: `Area = (22/7) × ${mc.r} × ${mc.r} = ${area} sq m.`,
        hint: 'Use A = (22/7) × r × r.',
      });
    } else {
      const hyp = Math.round(Math.hypot(mc.a, mc.b));
      const opts = [hyp - 2, hyp + 3, hyp + 5];
      opts.splice(correctPos - 1, 0, hyp);
      items.push({
        section: 'Quantitative Aptitude',
        topic: 'Geometry',
        difficulty: 'Easy',
        questionText: `A right-angled triangle has perpendicular sides of ${mc.a} cm and ${mc.b} cm. What is the length of its hypotenuse?`,
        mathLatex: `c = \\sqrt{${mc.a}^2 + ${mc.b}^2}`,
        options: opts.map((v) => `${v} cm`) as [string, string, string, string],
        correctOption: correctPos,
        explanation: `By Pythagoras theorem, hypotenuse = sqrt(${mc.a}^2 + ${mc.b}^2) = sqrt(${mc.a * mc.a + mc.b * mc.b}) = ${hyp} cm.`,
        hint: 'Apply Pythagoras theorem: c = sqrt(a^2 + b^2).',
      });
    }
  });

  // 89-96: Average & Percentage drills
  const avgCases = [
    { n1: 5, avg1: 42, n2: 6, avg2: 45 },
    { n1: 4, avg1: 60, n2: 5, avg2: 64 },
    { n1: 7, avg1: 50, n2: 8, avg2: 53 },
    { n1: 9, avg1: 36, n2: 10, avg2: 39 },
    { n1: 6, avg1: 72, n2: 7, avg2: 74 },
    { n1: 8, avg1: 55, n2: 9, avg2: 57 },
    { n1: 10, avg1: 48, n2: 11, avg2: 50 },
    { n1: 3, avg1: 80, n2: 4, avg2: 83 },
  ];
  avgCases.forEach((ac, idx) => {
    const added = ac.n2 * ac.avg2 - ac.n1 * ac.avg1;
    const correctPos = ((idx % 4) + 1) as 1 | 2 | 3 | 4;
    const opts = [added - 6, added + 4, added + 9];
    opts.splice(correctPos - 1, 0, added);
    items.push({
      section: 'Quantitative Aptitude',
      topic: 'Averages',
      difficulty: 'Moderate',
      questionText: `The average score of ${ac.n1} candidates is ${ac.avg1}. When one more candidate joins, the average becomes ${ac.avg2}. What was the score of the newly joined candidate?`,
      options: opts.map(String) as [string, string, string, string],
      correctOption: correctPos,
      explanation: `New total = ${ac.n2} × ${ac.avg2} = ${ac.n2 * ac.avg2}. Old total = ${ac.n1} × ${ac.avg1} = ${ac.n1 * ac.avg1}. New score = ${ac.n2 * ac.avg2} - ${ac.n1 * ac.avg1} = ${added}.`,
      hint: 'Subtract the old sum (n × old average) from the new sum ((n+1) × new average).',
    });
  });

  // 97-108: Number System (LCM/HCF, Divisibility, Remainders)
  const nsCases = [
    { a: 12, b: 18, c: 24, lcm: 72 },
    { a: 15, b: 20, c: 30, lcm: 60 },
    { a: 16, b: 24, c: 36, lcm: 144 },
    { a: 14, b: 21, c: 28, lcm: 84 },
    { a: 18, b: 27, c: 36, lcm: 108 },
    { a: 20, b: 25, c: 40, lcm: 200 },
    { a: 9, b: 12, c: 15, lcm: 180 },
    { a: 24, b: 32, c: 48, lcm: 96 },
  ];
  nsCases.forEach((nc, idx) => {
    const correctPos = (((idx + 2) % 4) + 1) as 1 | 2 | 3 | 4;
    const opts = [nc.lcm / 2, nc.lcm + 12, nc.lcm * 2];
    opts.splice(correctPos - 1, 0, nc.lcm);
    items.push({
      section: 'Quantitative Aptitude',
      topic: 'Number System — LCM & HCF',
      difficulty: 'Easy',
      questionText: `What is the Least Common Multiple (LCM) of ${nc.a}, ${nc.b}, and ${nc.c}?`,
      options: opts.map(String) as [string, string, string, string],
      correctOption: correctPos,
      explanation: `The smallest positive integer divisible by ${nc.a}, ${nc.b}, and ${nc.c} is ${nc.lcm}.`,
      hint: 'Take the highest power of each prime factor appearing in the numbers.',
    });
  });

  return items;
}

/**
 * Generates accessible Data Interpretation questions with full `graph`, `diagramDescription`, and `chartSummary`.
 */
export function buildDataInterpretationPool(): QuestionSpec[] {
  const datasets = [
    {
      title: 'Regional Library Registrations (2021–2025)',
      type: 'bar' as const,
      unit: 'Candidates',
      xLabel: 'Year',
      yLabel: 'Registrations',
      data: [
        { id: 'y1', label: '2021', value: 420 },
        { id: 'y2', label: '2022', value: 560 },
        { id: 'y3', label: '2023', value: 640 },
        { id: 'y4', label: '2024', value: 780 },
        { id: 'y5', label: '2025', value: 920 },
      ],
    },
    {
      title: 'Monthly Solar Power Output (Jan–May)',
      type: 'line' as const,
      unit: 'MWh',
      xLabel: 'Month',
      yLabel: 'Energy Output (MWh)',
      data: [
        { id: 'm1', label: 'Jan', value: 180 },
        { id: 'm2', label: 'Feb', value: 220 },
        { id: 'm3', label: 'Mar', value: 290 },
        { id: 'm4', label: 'Apr', value: 340 },
        { id: 'm5', label: 'May', value: 410 },
      ],
    },
    {
      title: 'University Budget Allocation (Total Rs. 400 Crore)',
      type: 'pie' as const,
      unit: '%',
      xLabel: 'Department',
      yLabel: 'Share (%)',
      data: [
        { id: 'd1', label: 'Academic Research', value: 35 },
        { id: 'd2', label: 'Student Scholarships', value: 25 },
        { id: 'd3', label: 'Digital Accessibility', value: 20 },
        { id: 'd4', label: 'Campus Infrastructure', value: 12 },
        { id: 'd5', label: 'Administration', value: 8 },
      ],
    },
    {
      title: 'Quarterly Book Circulation Across Centres',
      type: 'bar' as const,
      unit: 'Books',
      xLabel: 'Centre',
      yLabel: 'Books Issued',
      data: [
        { id: 'c1', label: 'North', value: 310 },
        { id: 'c2', label: 'South', value: 450 },
        { id: 'c3', label: 'East', value: 280 },
        { id: 'c4', label: 'West', value: 520 },
        { id: 'c5', label: 'Central', value: 390 },
      ],
    },
    {
      title: 'Weekly Mock Test Completions',
      type: 'line' as const,
      unit: 'Attempts',
      xLabel: 'Week',
      yLabel: 'Completed Tests',
      data: [
        { id: 'w1', label: 'Week 1', value: 120 },
        { id: 'w2', label: 'Week 2', value: 165 },
        { id: 'w3', label: 'Week 3', value: 210 },
        { id: 'w4', label: 'Week 4', value: 255 },
        { id: 'w5', label: 'Week 5', value: 300 },
      ],
    },
  ];

  const diItems: QuestionSpec[] = [];

  datasets.forEach((ds) => {
    const summaryText = ds.data.map((p) => `${p.label}: ${p.value} ${ds.unit}`).join('; ');
    const total = ds.data.reduce((s, p) => s + p.value, 0);
    const avg = Number((total / ds.data.length).toFixed(1));
    const maxPt = ds.data.reduce((a, b) => (b.value > a.value ? b : a));
    const minPt = ds.data.reduce((a, b) => (b.value < a.value ? b : a));
    const diff = maxPt.value - minPt.value;
    const pctIncrease = Math.round(((ds.data[ds.data.length - 1].value - ds.data[0].value) / ds.data[0].value) * 100);
    const firstTwoSum = ds.data[0].value + ds.data[1].value;
    const lastTwoSum = ds.data[ds.data.length - 2].value + ds.data[ds.data.length - 1].value;

    const makeGraph = () => ({
      enabled: true,
      type: ds.type,
      title: ds.title,
      xAxisLabel: ds.xLabel,
      yAxisLabel: ds.yLabel,
      unit: ds.unit,
      data: ds.data,
      sonification: {
        enabled: true,
        spatialAudio: true,
        trendDetection: true,
        peakDetection: true,
        haptic: true,
        voiceDetail: 'standard',
        minFrequency: 250,
        maxFrequency: 900,
      },
    });

    // Q1: Total sum across series
    diItems.push({
      section: 'Data Interpretation',
      topic: 'Chart Aggregation',
      difficulty: 'Easy',
      questionType: 'DI',
      diagramType: 'chart',
      diagramDescription: `${ds.type.toUpperCase()} chart titled "${ds.title}". Values: ${summaryText}.`,
      chartSummary: summaryText,
      graph: makeGraph(),
      questionText: `Based on the chart "${ds.title}", what is the combined total across all five entries?`,
      options: [`${total - 20} ${ds.unit}`, `${total} ${ds.unit}`, `${total + 25} ${ds.unit}`, `${total + 50} ${ds.unit}`],
      correctOption: 2,
      explanation: `Summing all entries: ${ds.data.map((p) => p.value).join(' + ')} = ${total} ${ds.unit}.`,
      hint: 'Add each of the five values shown in the chart.',
    });

    // Q2: Average
    diItems.push({
      section: 'Data Interpretation',
      topic: 'Chart Averages',
      difficulty: 'Easy',
      questionType: 'DI',
      diagramType: 'chart',
      diagramDescription: `${ds.type.toUpperCase()} chart titled "${ds.title}". Values: ${summaryText}.`,
      chartSummary: summaryText,
      graph: makeGraph(),
      questionText: `In "${ds.title}", what is the arithmetic mean (average) per entry?`,
      options: [`${avg} ${ds.unit}`, `${Number((avg + 8).toFixed(1))} ${ds.unit}`, `${Number((avg - 6).toFixed(1))} ${ds.unit}`, `${Number((avg + 14).toFixed(1))} ${ds.unit}`],
      correctOption: 1,
      explanation: `Total = ${total}. Dividing by ${ds.data.length} entries gives ${avg} ${ds.unit}.`,
      hint: 'Divide the sum of all 5 entries by 5.',
    });

    // Q3: Range (Max - Min)
    diItems.push({
      section: 'Data Interpretation',
      topic: 'Range & Comparison',
      difficulty: 'Easy',
      questionType: 'DI',
      diagramType: 'chart',
      diagramDescription: `${ds.type.toUpperCase()} chart titled "${ds.title}". Values: ${summaryText}.`,
      chartSummary: summaryText,
      graph: makeGraph(),
      questionText: `Referring to "${ds.title}", what is the difference between the highest (${maxPt.label}) and lowest (${minPt.label}) values?`,
      options: [`${diff - 10} ${ds.unit}`, `${diff + 15} ${ds.unit}`, `${diff} ${ds.unit}`, `${diff + 30} ${ds.unit}`],
      correctOption: 3,
      explanation: `Highest (${maxPt.label}: ${maxPt.value}) - Lowest (${minPt.label}: ${minPt.value}) = ${diff} ${ds.unit}.`,
      hint: 'Subtract the smallest value from the largest value.',
    });

    // Q4: Percentage change first vs last
    diItems.push({
      section: 'Data Interpretation',
      topic: 'Percentage Comparison',
      difficulty: 'Moderate',
      questionType: 'DI',
      diagramType: 'chart',
      diagramDescription: `${ds.type.toUpperCase()} chart titled "${ds.title}". Values: ${summaryText}.`,
      chartSummary: summaryText,
      graph: makeGraph(),
      questionText: `In "${ds.title}", approximately by what percentage does ${ds.data[ds.data.length - 1].label} (${ds.data[ds.data.length - 1].value}) differ from ${ds.data[0].label} (${ds.data[0].value})?`,
      options: [
        `${Math.abs(pctIncrease) + 12}%`,
        `${Math.abs(pctIncrease) - 9}%`,
        `${Math.abs(pctIncrease) + 24}%`,
        `${Math.abs(pctIncrease)}%`,
      ],
      correctOption: 4,
      explanation: `Relative change = |${ds.data[ds.data.length - 1].value} - ${ds.data[0].value}| / ${ds.data[0].value} × 100 ≈ ${Math.abs(pctIncrease)}%.`,
      hint: 'Compute |Last - First| / First × 100.',
    });

    // Q5: Ratio/Difference of first two vs last two
    const pairDiff = Math.abs(lastTwoSum - firstTwoSum);
    diItems.push({
      section: 'Data Interpretation',
      topic: 'Grouped Comparison',
      difficulty: 'Moderate',
      questionType: 'DI',
      diagramType: 'chart',
      diagramDescription: `${ds.type.toUpperCase()} chart titled "${ds.title}". Values: ${summaryText}.`,
      chartSummary: summaryText,
      graph: makeGraph(),
      questionText: `In "${ds.title}", what is the absolute difference between the sum of the first two entries (${ds.data[0].label}, ${ds.data[1].label}) and the sum of the last two entries (${ds.data[ds.data.length - 2].label}, ${ds.data[ds.data.length - 1].label})?`,
      options: [
        `${pairDiff} ${ds.unit}`,
        `${pairDiff + 18} ${ds.unit}`,
        `${Math.max(1, pairDiff - 14)} ${ds.unit}`,
        `${pairDiff + 32} ${ds.unit}`,
      ],
      correctOption: 1,
      explanation: `First two sum = ${firstTwoSum}. Last two sum = ${lastTwoSum}. Absolute difference = |${lastTwoSum} - ${firstTwoSum}| = ${pairDiff} ${ds.unit}.`,
      hint: 'Sum the first two entries, sum the last two entries, and take the positive difference.',
    });

    // Q6: Share of max entry in total (for dIdx < 5 gives 30 DI questions total)
    const maxSharePct = Math.round((maxPt.value / total) * 100);
    diItems.push({
      section: 'Data Interpretation',
      topic: 'Share Analysis',
      difficulty: 'Challenging',
      questionType: 'DI',
      diagramType: 'chart',
      diagramDescription: `${ds.type.toUpperCase()} chart titled "${ds.title}". Values: ${summaryText}.`,
      chartSummary: summaryText,
      graph: makeGraph(),
      questionText: `In "${ds.title}", approximately what percentage of the total (${total}) is accounted for by ${maxPt.label} (${maxPt.value})?`,
      options: [
        `${Math.max(5, maxSharePct - 7)}%`,
        `${maxSharePct}%`,
        `${maxSharePct + 6}%`,
        `${maxSharePct + 11}%`,
      ],
      correctOption: 2,
      explanation: `Percentage share = (${maxPt.value} / ${total}) × 100 ≈ ${maxSharePct}%.`,
      hint: 'Divide the value of the highest category by the overall total and multiply by 100.',
    });
  });

  return diItems;
}
