import type { QuestionSpec } from './bankQuantAndDi.js';
import type { DatedQuestionSpec } from './bankGkScienceComputer.js';

/**
 * Generates deterministic, non-overlapping Arithmetic, Algebra, DI, and Reasoning
 * problem pools with distinct contexts, numbers, and verified formulas so that
 * all 30 tests in the catalog have 100% unique, non-duplicated questions.
 */
export function buildLargeArithmeticPool(count: number): QuestionSpec[] {
  const items: QuestionSpec[] = [];
  const scenarios = [
    'percent',
    'ratio',
    'work',
    'speed',
    'profit',
    'si',
    'avg',
    'mixture',
  ] as const;

  const people = [
    'Aarav', 'Bhavna', 'Chirag', 'Deepa', 'Eshan', 'Farah', 'Gaurav', 'Hina',
    'Ishaan', 'Jaya', 'Karan', 'Lata', 'Manoj', 'Neha', 'Omkar', 'Priya',
  ];
  const products = [
    'a study lamp', 'an accessible e-reader', 'a graphing calculator', 'a mechanical keyboard',
    'a textbook bundle', 'a wireless mouse', 'an audio recorder', 'a laptop stand',
    'a desk organizer', 'a tablet cover', 'a Braille slate', 'a reading magnifier',
  ];

  for (let i = 0; i < count; i++) {
    const kind = scenarios[i % scenarios.length];
    const seed = i + 1;
    const pos = ((i % 4) + 1) as 1 | 2 | 3 | 4;

    if (kind === 'percent') {
      const base = 200 + seed * 25;
      const pct1 = 10 + (seed % 5) * 5;
      const pct2 = 10 + ((seed + 2) % 4) * 5;
      const after1 = base * (1 + pct1 / 100);
      const finalVal = Number((after1 * (1 - pct2 / 100)).toFixed(2));
      const opts = [
        Number((finalVal - 15).toFixed(2)),
        Number((finalVal + 12).toFixed(2)),
        Number((finalVal + 28).toFixed(2)),
      ];
      opts.splice(pos - 1, 0, finalVal);
      items.push({
        section: 'Quantitative Aptitude',
        topic: 'Successive Percentage Change',
        difficulty: 'Moderate',
        questionText: `A library's monthly budget of Rs. ${base} is first increased by ${pct1}% and later reduced by ${pct2}%. What is the resulting monthly budget?`,
        mathLatex: `B = ${base} \\times \\left(1 + \\frac{${pct1}}{100}\\right) \\times \\left(1 - \\frac{${pct2}}{100}\\right)`,
        options: opts.map((v) => `Rs. ${v}`) as [string, string, string, string],
        correctOption: pos,
        explanation: `After ${pct1}% increase: ${base} × ${(1 + pct1 / 100).toFixed(2)} = Rs. ${after1}. After ${pct2}% decrease: ${after1} × ${(1 - pct2 / 100).toFixed(2)} = Rs. ${finalVal}.`,
        hint: 'Apply the percentage changes sequentially rather than subtracting the percentages directly.',
      });
    } else if (kind === 'ratio') {
      const r1 = 2 + (seed % 5);
      const r2 = 3 + ((seed + 1) % 6);
      const unit = 40 + (seed % 12) * 15;
      const total = (r1 + r2) * unit;
      const share1 = r1 * unit;
      const p1 = people[i % people.length];
      const p2 = people[(i + 5) % people.length];
      const opts = [share1 - 30, share1 + 45, share1 + 90];
      opts.splice(pos - 1, 0, share1);
      items.push({
        section: 'Quantitative Aptitude',
        topic: 'Ratios & Partnerships',
        difficulty: 'Easy',
        questionText: `${p1} and ${p2} share a research stipend of Rs. ${total} in the ratio ${r1}:${r2}. How much does ${p1} receive?`,
        options: opts.map((v) => `Rs. ${v}`) as [string, string, string, string],
        correctOption: pos,
        explanation: `Total parts = ${r1} + ${r2} = ${r1 + r2}. Value of 1 part = ${total}/${r1 + r2} = ${unit}. ${p1}'s share = ${r1} × ${unit} = Rs. ${share1}.`,
        hint: 'Divide the total stipend by the sum of ratio parts and multiply by the first ratio term.',
      });
    } else if (kind === 'work') {
      const daysA = 8 + (seed % 10) * 2;
      const daysB = daysA * 2;
      const together = Number(((daysA * daysB) / (daysA + daysB)).toFixed(2));
      const p1 = people[(i + 2) % people.length];
      const p2 = people[(i + 7) % people.length];
      const opts = [
        Number((together - 1.5).toFixed(2)),
        Number((together + 2.5).toFixed(2)),
        Number((together + 4).toFixed(2)),
      ];
      opts.splice(pos - 1, 0, together);
      items.push({
        section: 'Quantitative Aptitude',
        topic: 'Time & Work',
        difficulty: 'Easy',
        questionText: `${p1} can catalog a batch of exam scripts in ${daysA} hours while ${p2} takes ${daysB} hours. Working together, how many hours will they need?`,
        options: opts.map((v) => `${v} hours`) as [string, string, string, string],
        correctOption: pos,
        explanation: `Combined time = (${daysA} × ${daysB}) / (${daysA} + ${daysB}) = ${together} hours.`,
        hint: 'Use combined time = (a × b) / (a + b).',
      });
    } else if (kind === 'speed') {
      const speed = 36 + (seed % 7) * 9;
      const mins = 15 + Math.floor(i / 7) * 6;
      const dist = Number(((speed * mins) / 60).toFixed(1));
      const opts = [
        Number((dist - 4).toFixed(1)),
        Number((dist + 5).toFixed(1)),
        Number((dist + 9).toFixed(1)),
      ];
      opts.splice(pos - 1, 0, dist);
      items.push({
        section: 'Quantitative Aptitude',
        topic: 'Time, Speed & Distance',
        difficulty: 'Easy',
        questionText: `An electric shuttle travels at a steady speed of ${speed} km/h for ${mins} minutes. What distance does it cover?`,
        options: opts.map((v) => `${v} km`) as [string, string, string, string],
        correctOption: pos,
        explanation: `Time in hours = ${mins}/60. Distance = ${speed} × (${mins}/60) = ${dist} km.`,
        hint: 'Convert minutes to hours by dividing by 60 before multiplying by speed.',
      });
    } else if (kind === 'profit') {
      const cp = 500 + seed * 40;
      const profitPct = 10 + (seed % 6) * 5;
      const sp = Number((cp * (1 + profitPct / 100)).toFixed(2));
      const prod = products[i % products.length];
      const opts = [
        Number((sp - 35).toFixed(2)),
        Number((sp + 45).toFixed(2)),
        Number((sp + 80).toFixed(2)),
      ];
      opts.splice(pos - 1, 0, sp);
      items.push({
        section: 'Quantitative Aptitude',
        topic: 'Profit & Loss',
        difficulty: 'Easy',
        questionText: `A campus store purchases ${prod} for Rs. ${cp} and sells it at a ${profitPct}% profit. Find its selling price.`,
        options: opts.map((v) => `Rs. ${v}`) as [string, string, string, string],
        correctOption: pos,
        explanation: `Selling Price = ${cp} × (1 + ${profitPct}/100) = Rs. ${sp}.`,
        hint: 'Add profit% of the cost price to the cost price.',
      });
    } else if (kind === 'si') {
      const p = 3000 + seed * 250;
      const r = 6 + (seed % 5) * 2;
      const t = 2 + (seed % 3);
      const totalAmt = p + (p * r * t) / 100;
      const opts = [totalAmt - 180, totalAmt + 150, totalAmt + 320];
      opts.splice(pos - 1, 0, totalAmt);
      items.push({
        section: 'Quantitative Aptitude',
        topic: 'Simple Interest',
        difficulty: 'Easy',
        questionText: `A sum of Rs. ${p} is deposited at ${r}% per annum simple interest for ${t} years. What is the total maturity amount?`,
        options: opts.map((v) => `Rs. ${v}`) as [string, string, string, string],
        correctOption: pos,
        explanation: `SI = (${p} × ${r} × ${t}) / 100 = Rs. ${(p * r * t) / 100}. Total amount = ${p} + ${(p * r * t) / 100} = Rs. ${totalAmt}.`,
        hint: 'Compute SI = (P × R × T)/100 and add it back to Principal P.',
      });
    } else if (kind === 'avg') {
      const a1 = 20 + seed;
      const a2 = a1 + 8;
      const a3 = a1 + 16;
      const a4 = a1 + 24;
      const mean = (a1 + a2 + a3 + a4) / 4;
      const opts = [mean - 3, mean + 3, mean + 7];
      opts.splice(pos - 1, 0, mean);
      items.push({
        section: 'Quantitative Aptitude',
        topic: 'Averages',
        difficulty: 'Easy',
        questionText: `Four mock test scores recorded by a candidate are ${a1}, ${a2}, ${a3}, and ${a4}. What is the arithmetic average?`,
        options: opts.map(String) as [string, string, string, string],
        correctOption: pos,
        explanation: `Sum = ${a1 + a2 + a3 + a4}. Average = ${a1 + a2 + a3 + a4} / 4 = ${mean}.`,
        hint: 'Add the four numbers and divide by 4.',
      });
    } else {
      const milk = 24 + (seed % 10) * 4;
      const water = 6 + (seed % 5) * 2;
      const addWater = 6;
      const newTotal = milk + water + addWater;
      const pctMilk = Number(((milk / newTotal) * 100).toFixed(1));
      const opts = [
        Number((pctMilk - 6).toFixed(1)),
        Number((pctMilk + 5).toFixed(1)),
        Number((pctMilk + 11).toFixed(1)),
      ];
      opts.splice(pos - 1, 0, pctMilk);
      items.push({
        section: 'Quantitative Aptitude',
        topic: 'Mixtures & Alligation',
        difficulty: 'Moderate',
        questionText: `A solution contains ${milk} litres of juice and ${water} litres of water. If ${addWater} more litres of water are added, what percentage of the final mixture is juice?`,
        options: opts.map((v) => `${v}%`) as [string, string, string, string],
        correctOption: pos,
        explanation: `Total final volume = ${milk} + ${water} + ${addWater} = ${newTotal} L. Juice % = (${milk}/${newTotal}) × 100 ≈ ${pctMilk}%.`,
        hint: 'Divide the unchanged juice volume by the new total volume.',
      });
    }
  }

  return items;
}

export function buildLargeAlgebraPool(count: number): QuestionSpec[] {
  const items: QuestionSpec[] = [];
  for (let i = 0; i < count; i++) {
    const mode = i % 4;
    const n = i + 2;
    const pos = ((i % 4) + 1) as 1 | 2 | 3 | 4;

    if (mode === 0) {
      // Linear equation: a*x + b = c
      const a = 3 + (n % 7);
      const x = 4 + Math.floor(n / 2);
      const b = 5 + (n % 11);
      const c = a * x + b;
      const opts = [x - 2, x + 2, x + 4];
      opts.splice(pos - 1, 0, x);
      items.push({
        section: 'Algebra & Number System',
        topic: 'Linear Equations',
        difficulty: 'Easy',
        questionText: `Solve for x in the linear equation: ${a}x + ${b} = ${c}`,
        mathLatex: `${a}x + ${b} = ${c}`,
        options: opts.map((v) => `x = ${v}`) as [string, string, string, string],
        correctOption: pos,
        explanation: `Subtract ${b} from both sides: ${a}x = ${c - b}, so x = ${c - b} / ${a} = ${x}.`,
        hint: `Isolate ${a}x by subtracting ${b} first.`,
      });
    } else if (mode === 1) {
      // Algebraic identity: x + 1/x = k => x^2 + 1/x^2 = k^2 - 2
      const k = 3 + i;
      const ans = k * k - 2;
      const opts = [k * k, k * k + 2, k * k - 4];
      opts.splice(pos - 1, 0, ans);
      items.push({
        section: 'Algebra & Number System',
        topic: 'Algebraic Identities',
        difficulty: 'Moderate',
        questionText: `If x + 1/x = ${k}, what is the value of x^2 + 1/x^2?`,
        mathLatex: `x + \\frac{1}{x} = ${k} \\implies x^2 + \\frac{1}{x^2} = ?`,
        options: opts.map(String) as [string, string, string, string],
        correctOption: pos,
        explanation: `Squaring both sides: x^2 + 2 + 1/x^2 = ${k * k}, so x^2 + 1/x^2 = ${k * k} - 2 = ${ans}.`,
        hint: 'Use (x + 1/x)^2 = x^2 + 1/x^2 + 2.',
      });
    } else if (mode === 2) {
      // GCD / HCF of two multiples
      const g = 6 + i;
      const p = 3 + (n % 5);
      const q = p + 1; // coprime
      const a = g * p;
      const b = g * q;
      const opts = [Math.max(1, g - 2), g + 3, g * 2];
      opts.splice(pos - 1, 0, g);
      items.push({
        section: 'Algebra & Number System',
        topic: 'HCF & Divisibility',
        difficulty: 'Easy',
        questionText: `Find the Highest Common Factor (HCF) of ${a} and ${b}.`,
        options: opts.map(String) as [string, string, string, string],
        correctOption: pos,
        explanation: `Since ${a} = ${g} × ${p} and ${b} = ${g} × ${q} where ${p} and ${q} are consecutive coprime integers, HCF = ${g}.`,
        hint: 'Find the greatest integer dividing both numbers evenly.',
      });
    } else {
      // Sum of first m natural numbers (distinct m via i)
      const m = 10 + i;
      const sum = (m * (m + 1)) / 2;
      const opts = [sum - m, sum + m, sum + 10];
      opts.splice(pos - 1, 0, sum);
      items.push({
        section: 'Algebra & Number System',
        topic: 'Arithmetic Progressions',
        difficulty: 'Easy',
        questionText: `What is the sum of the first ${m} positive integers (1 + 2 + ... + ${m})?`,
        mathLatex: `S_{${m}} = \\frac{${m}(${m} + 1)}{2}`,
        options: opts.map(String) as [string, string, string, string],
        correctOption: pos,
        explanation: `Using n(n+1)/2 = ${m} × ${m + 1} / 2 = ${sum}.`,
        hint: 'Apply the formula n(n + 1) / 2.',
      });
    }
  }
  return items;
}

export function buildLargeDiPool(chartCount: number): QuestionSpec[] {
  const items: QuestionSpec[] = [];
  const themes = [
    { prefix: 'Annual Enrollment in Coding Bootcamps', unit: 'Students', type: 'bar' as const },
    { prefix: 'Monthly Digital Library Downloads', unit: 'Files', type: 'line' as const },
    { prefix: 'Regional Exam Centre Capacity Utilization', unit: 'Seats', type: 'bar' as const },
    { prefix: 'Quarterly Renewable Power Generation', unit: 'GWh', type: 'line' as const },
    { prefix: 'Institutional Scholarship Disbursement', unit: 'Lakhs', type: 'pie' as const },
  ];

  for (let c = 0; c < chartCount; c++) {
    const t = themes[c % themes.length];
    const base = 100 + c * 35;
    const vals = [base, base + 40, base + 95, base + 130, base + 185];
    const labels = ['Slot A', 'Slot B', 'Slot C', 'Slot D', 'Slot E'];
    const data = labels.map((label, idx) => ({ id: `p${c}-${idx}`, label, value: vals[idx] }));
    const title = `${t.prefix} — Cohort ${c + 1}`;
    const summaryText = data.map((p) => `${p.label}: ${p.value} ${t.unit}`).join('; ');
    const total = vals.reduce((a, b) => a + b, 0);
    const avg = total / 5;
    const diff = vals[4] - vals[0];
    const pairSum = vals[0] + vals[4];
    const midSum = vals[1] + vals[2] + vals[3];

    const graph = {
      enabled: true,
      type: t.type,
      title,
      xAxisLabel: 'Category',
      yAxisLabel: t.unit,
      unit: t.unit,
      data,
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
    };

    const desc = `${t.type.toUpperCase()} chart "${title}". Values: ${summaryText}.`;

    items.push(
      {
        section: 'Data Interpretation',
        topic: 'Total Aggregation',
        difficulty: 'Easy',
        questionType: 'DI',
        diagramType: 'chart',
        diagramDescription: desc,
        chartSummary: summaryText,
        graph,
        questionText: `In "${title}", what is the sum of all five values (${labels.join(', ')})?`,
        options: [`${total - 30} ${t.unit}`, `${total} ${t.unit}`, `${total + 40} ${t.unit}`, `${total + 75} ${t.unit}`],
        correctOption: 2,
        explanation: `Sum = ${vals.join(' + ')} = ${total} ${t.unit}.`,
        hint: 'Add all 5 plotted values.',
      },
      {
        section: 'Data Interpretation',
        topic: 'Mean Value',
        difficulty: 'Easy',
        questionType: 'DI',
        diagramType: 'chart',
        diagramDescription: desc,
        chartSummary: summaryText,
        graph,
        questionText: `For "${title}", calculate the average value across the five slots.`,
        options: [`${avg} ${t.unit}`, `${avg + 12} ${t.unit}`, `${avg - 10} ${t.unit}`, `${avg + 24} ${t.unit}`],
        correctOption: 1,
        explanation: `Average = ${total} / 5 = ${avg} ${t.unit}.`,
        hint: 'Divide the total sum by 5.',
      },
      {
        section: 'Data Interpretation',
        topic: 'Spread / Range',
        difficulty: 'Easy',
        questionType: 'DI',
        diagramType: 'chart',
        diagramDescription: desc,
        chartSummary: summaryText,
        graph,
        questionText: `In "${title}", by how much does Slot E exceed Slot A?`,
        options: [`${diff - 15} ${t.unit}`, `${diff + 20} ${t.unit}`, `${diff} ${t.unit}`, `${diff + 45} ${t.unit}`],
        correctOption: 3,
        explanation: `Slot E (${vals[4]}) - Slot A (${vals[0]}) = ${diff} ${t.unit}.`,
        hint: 'Subtract the first slot value from the last slot value.',
      },
      {
        section: 'Data Interpretation',
        topic: 'Endpoint Sum',
        difficulty: 'Moderate',
        questionType: 'DI',
        diagramType: 'chart',
        diagramDescription: desc,
        chartSummary: summaryText,
        graph,
        questionText: `In "${title}", what is the combined total of Slot A and Slot E?`,
        options: [`${pairSum - 25} ${t.unit}`, `${pairSum + 15} ${t.unit}`, `${pairSum + 35} ${t.unit}`, `${pairSum} ${t.unit}`],
        correctOption: 4,
        explanation: `${vals[0]} + ${vals[4]} = ${pairSum} ${t.unit}.`,
        hint: 'Add the values of Slot A and Slot E.',
      },
      {
        section: 'Data Interpretation',
        topic: 'Interior Subset Comparison',
        difficulty: 'Moderate',
        questionType: 'DI',
        diagramType: 'chart',
        diagramDescription: desc,
        chartSummary: summaryText,
        graph,
        questionText: `In "${title}", what is the combined sum of the three middle slots (Slot B, Slot C, and Slot D)?`,
        options: [`${midSum} ${t.unit}`, `${midSum - 30} ${t.unit}`, `${midSum + 25} ${t.unit}`, `${midSum + 60} ${t.unit}`],
        correctOption: 1,
        explanation: `${vals[1]} + ${vals[2]} + ${vals[3]} = ${midSum} ${t.unit}.`,
        hint: 'Sum the middle three entries.',
      }
    );
  }
  return items;
}

export function buildLargeReasoningPool(count: number): QuestionSpec[] {
  const items: QuestionSpec[] = [];
  for (let i = 0; i < count; i++) {
    const mode = i % 4;
    const pos = ((i % 4) + 1) as 1 | 2 | 3 | 4;

    if (mode === 0) {
      // Arithmetic / linear-growth series: start, +d, +2d, +3d, +4d, next (+5d)
      const start = 3 + i * 2;
      const d = 2 + (i % 6);
      const s = [start, start + d, start + 3 * d, start + 6 * d, start + 10 * d];
      const next = start + 15 * d;
      const opts = [next - d, next + d, next + 2 * d];
      opts.splice(pos - 1, 0, next);
      items.push({
        section: 'Logical Reasoning',
        topic: 'Number Series',
        difficulty: 'Moderate',
        questionText: `Find the missing next term in the number sequence: ${s.join(', ')}, ?`,
        options: opts.map(String) as [string, string, string, string],
        correctOption: pos,
        explanation: `Consecutive differences are +${d}, +${2 * d}, +${3 * d}, +${4 * d}, so the next difference is +${5 * d}, giving ${next}.`,
        hint: 'Compute the difference between adjacent terms to spot an arithmetic progression of differences.',
      });
    } else if (mode === 1) {
      // Number analogy: n : n^2 + k :: m : ?
      const n = 4 + i;
      const m = n + 3;
      const k = 1 + (i % 5);
      const nVal = n * n + k;
      const mVal = m * m + k;
      const opts = [mVal - 4, mVal + 5, mVal + 10];
      opts.splice(pos - 1, 0, mVal);
      items.push({
        section: 'Logical Reasoning',
        topic: 'Number Analogy',
        difficulty: 'Moderate',
        questionText: `Complete the number analogy: ${n} : ${nVal} :: ${m} : ?`,
        options: opts.map(String) as [string, string, string, string],
        correctOption: pos,
        explanation: `Rule is x -> x^2 + ${k}. Checking ${n}^2 + ${k} = ${nVal}, so ${m}^2 + ${k} = ${mVal}.`,
        hint: `Compare ${nVal} to ${n}^2.`,
      });
    } else if (mode === 2) {
      // Letter-value coding: sum of A=1..Z=26 (unique 3-letter combinations)
      const c1 = String.fromCharCode(65 + (i % 13));
      const c2 = String.fromCharCode(65 + ((i * 3 + 5) % 26));
      const c3 = String.fromCharCode(65 + ((i * 7 + 11) % 26));
      const w = `${c1}${c2}${c3}`;
      const bonus = 1 + Math.floor(i / 26);
      const val = w.split('').reduce((s, ch) => s + (ch.charCodeAt(0) - 65 + bonus), 0);
      const opts = [val - 3, val + 4, val + 8];
      opts.splice(pos - 1, 0, val);
      const sampleA = bonus;
      const sampleB = bonus + 1;
      items.push({
        section: 'Logical Reasoning',
        topic: 'Alphanumeric Coding',
        difficulty: 'Easy',
        questionText: `If A = ${sampleA}, B = ${sampleB}, and each subsequent letter increases by 1 (Scheme #${i + 1}), what is the sum of letter values for "${w}"?`,
        options: opts.map(String) as [string, string, string, string],
        correctOption: pos,
        explanation: `Summing the letter values for ${w.split('').join(' + ')} gives ${val}.`,
        hint: 'Add the numeric code of each letter in the word.',
      });
    } else {
      // Ranking / Position puzzle
      const total = 30 + i;
      const fromTop = 6 + (i % 15);
      const fromBottom = total - fromTop + 1;
      const opts = [fromBottom - 2, fromBottom + 1, fromBottom + 3];
      opts.splice(pos - 1, 0, fromBottom);
      items.push({
        section: 'Logical Reasoning',
        topic: 'Order & Ranking',
        difficulty: 'Easy',
        questionText: `In a cohort of ${total} candidates, Candidate #${i + 1} ranks ${fromTop}th from the top. What is their rank from the bottom?`,
        options: opts.map((v) => `${v}th`) as [string, string, string, string],
        correctOption: pos,
        explanation: `Rank from bottom = ${total} - ${fromTop} + 1 = ${fromBottom}th.`,
        hint: 'Use Total - TopRank + 1.',
      });
    }
  }
  return items;
}

export function buildExtraVerbalAndGkPool(): {
  verbal: QuestionSpec[];
  gkAndPolity: DatedQuestionSpec[];
  scienceAndEnv: DatedQuestionSpec[];
} {
  // Varied vocabulary pairs for unique synonym/antonym/usage questions
  const vocabPairs: Array<[string, string, [string, string, string], string]> = [
    ['CANDID', 'Frank', ['Deceptive', 'Secretive', 'Shy'], 'open and honest in expression'],
    ['DILIGENT', 'Hardworking', ['Careless', 'Lazy', 'Indifferent'], 'steady, earnest, and energetic effort'],
    ['FRUGAL', 'Economical', ['Extravagant', 'Lavish', 'Wasteful'], 'careful in spending money or resources'],
    ['LUCID', 'Clear', ['Obscure', 'Confused', 'Muddy'], 'easy to understand and clearly expressed'],
    ['NOVICE', 'Beginner', ['Veteran', 'Expert', 'Master'], 'a person new to a field or skill'],
    ['OBSOLETE', 'Outdated', ['Modern', 'Current', 'Novel'], 'no longer in use'],
    ['RESILIENT', 'Adaptable', ['Fragile', 'Brittle', 'Rigid'], 'able to recover quickly from difficulties'],
    ['SERENE', 'Calm', ['Agitated', 'Turbulent', 'Furious'], 'peaceful and untroubled'],
    ['TERSE', 'Brief', ['Verbose', 'Rambling', 'Wordy'], 'sparing in the use of words'],
    ['VIGILANT', 'Watchful', ['Negligent', 'Drowsy', 'Heedless'], 'keeping careful watch for danger'],
    ['ABSTAIN', 'Refrain', ['Indulge', 'Participate', 'Overdo'], 'restrain oneself from doing something'],
    ['BENIGN', 'Harmless', ['Malignant', 'Hostile', 'Deadly'], 'gentle and not harmful'],
    ['COHERENT', 'Logical', ['Inconsistent', 'Disjointed', 'Chaotic'], 'unified and logically structured'],
    ['EMULATE', 'Imitate', ['Neglect', 'Disregard', 'Abandon'], 'match or surpass by imitation'],
    ['FORTITUDE', 'Courage', ['Cowardice', 'Timidity', 'Fear'], 'courage in pain or adversity'],
    ['GREGARIOUS', 'Sociable', ['Reclusive', 'Solitary', 'Aloof'], 'fond of company'],
    ['HUMANE', 'Compassionate', ['Cruel', 'Ruthless', 'Brutal'], 'showing compassion or benevolence'],
    ['IMPARTIAL', 'Unbiased', ['Prejudiced', 'Partisan', 'Partial'], 'treating all rivals equally'],
    ['METICULOUS', 'Thorough', ['Sloppy', 'Haphazard', 'Careless'], 'showing great attention to detail'],
    ['PLACID', 'Tranquil', ['Stormy', 'Frenzied', 'Restless'], 'not easily upset or excited'],
    ['PRAGMATIC', 'Practical', ['Impractical', 'Unrealistic', 'Fanciful'], 'dealing with things sensibly and realistically'],
    ['TENACIOUS', 'Persistent', ['Yielding', 'Hesitant', 'Weak'], 'holding firmly to a purpose'],
    ['VERACITY', 'Truthfulness', ['Falsehood', 'Deceit', 'Fabrication'], 'conformity to facts; accuracy'],
    ['ZEALOUS', 'Enthusiastic', ['Apathetic', 'Unconcerned', 'Indifferent'], 'showing great energy or enthusiasm'],
    ['ACUMEN', 'Shrewdness', ['Ignorance', 'Folly', 'Naivety'], 'ability to make good judgments quickly'],
  ];

  const verbal: QuestionSpec[] = vocabPairs.map(([word, syn, ants, meaning], idx) => {
    const pos = ((idx % 4) + 1) as 1 | 2 | 3 | 4;
    const opts = [...ants];
    opts.splice(pos - 1, 0, syn);
    return {
      section: 'English Comprehension',
      topic: 'Vocabulary — Synonyms',
      difficulty: idx % 2 === 0 ? 'Easy' : 'Moderate',
      questionText: `Choose the word closest in meaning to "${word}".`,
      options: opts as [string, string, string, string],
      correctOption: pos,
      explanation: `"${word}" means ${meaning}; therefore "${syn}" is the closest synonym.`,
      hint: `Look for the single positive match while the other three are antonyms.`,
    };
  });

  const grammarItems: QuestionSpec[] = [
    {
      section: 'English Comprehension',
      topic: 'Prepositions',
      difficulty: 'Easy',
      questionText: 'Fill in the blank: "She excels ___ mental arithmetic and logical puzzles."',
      options: ['at', 'in', 'with', 'on'],
      correctOption: 2,
      explanation: 'The standard idiom is "excel in" an activity or subject.',
      hint: 'Pair "excel" with the preposition denoting a domain.',
    },
    {
      section: 'English Comprehension',
      topic: 'Prepositions',
      difficulty: 'Easy',
      questionText: 'Complete the sentence: "The candidate was congratulated ___ securing the highest score."',
      options: ['for', 'on', 'with', 'at'],
      correctOption: 2,
      explanation: 'In formal English, "congratulate someone on" an achievement is standard.',
      hint: 'Which preposition follows "congratulated"?',
    },
    {
      section: 'English Comprehension',
      topic: 'Prepositions',
      difficulty: 'Moderate',
      questionText: 'Choose the right preposition: "This accessible portal complies ___ WCAG 2.2 AA standards."',
      options: ['to', 'with', 'for', 'by'],
      correctOption: 2,
      explanation: '"Comply" always pairs with "with".',
      hint: 'Standard collocation: comply ___.',
    },
    {
      section: 'English Comprehension',
      topic: 'Conditionals',
      difficulty: 'Moderate',
      questionText: 'Fill in the blank: "If you had revised the mock analysis, you ___ avoided that error."',
      options: ['will have', 'would have', 'had', 'shall'],
      correctOption: 2,
      explanation: 'Third conditional ("If + past perfect") requires "would have + past participle".',
      hint: 'Look at the "had revised" clause indicating an unreal past condition.',
    },
    {
      section: 'English Comprehension',
      topic: 'Subject-Verb Agreement',
      difficulty: 'Moderate',
      questionText: 'Select the correct verb: "Mathematics, along with statistics, ___ required for data interpretation."',
      options: ['are', 'is', 'were', 'have been'],
      correctOption: 2,
      explanation: '"Mathematics" is a singular noun, and phrases introduced by "along with" do not change the subject number.',
      hint: 'The head subject is "Mathematics".',
    },
    {
      section: 'English Comprehension',
      topic: 'Articles',
      difficulty: 'Easy',
      questionText: 'Choose the correct article: "He is ___ university graduate specializing in assistive technology."',
      options: ['an', 'a', 'the', 'no article'],
      correctOption: 2,
      explanation: '"University" begins with a consonant /j/ ("yoo") sound, so it takes "a".',
      hint: 'Listen to the initial phonetic sound of "university".',
    },
    {
      section: 'English Comprehension',
      topic: 'Modals',
      difficulty: 'Easy',
      questionText: 'Fill in the blank: "Candidates ___ carry a valid admit card to enter the examination hall."',
      options: ['must', 'might', 'could', 'used to'],
      correctOption: 1,
      explanation: '"Must" expresses mandatory obligation.',
      hint: 'Choose the modal indicating necessity/rule.',
    },
    {
      section: 'English Comprehension',
      topic: 'Conjunctions',
      difficulty: 'Moderate',
      questionText: 'Complete the sentence: "Scarcely had the timer started ___ the network reconnected smoothly."',
      options: ['than', 'when', 'while', 'unless'],
      correctOption: 2,
      explanation: '"Scarcely" and "Hardly" pair with "when" (whereas "No sooner" pairs with "than").',
      hint: 'Hardly/Scarcely ... ___.',
    },
    {
      section: 'English Comprehension',
      topic: 'One-Word Substitution',
      difficulty: 'Moderate',
      questionText: 'One-word substitution for "lasting for a very short time":',
      options: ['Perpetual', 'Transient', 'Immutable', 'Enduring'],
      correctOption: 2,
      explanation: '"Transient" means temporary or short-lived.',
      hint: 'The other three mean long-lasting.',
    },
    {
      section: 'English Comprehension',
      topic: 'One-Word Substitution',
      difficulty: 'Easy',
      questionText: 'One-word substitution for "one who is present everywhere at the same time":',
      options: ['Omniscient', 'Omnipotent', 'Omnipresent', 'Optimist'],
      correctOption: 3,
      explanation: '"Omnipresent" means present everywhere; omniscient means all-knowing; omnipotent means all-powerful.',
      hint: 'Omni- (all) + present.',
    },
    {
      section: 'English Comprehension',
      topic: 'Idioms',
      difficulty: 'Easy',
      questionText: 'What does "hit the nail on the head" mean?',
      options: [
        'Make a careless mistake',
        'Describe exactly what is causing a situation or problem',
        'Postpone a decision',
        'Argue unnecessarily',
      ],
      correctOption: 2,
      explanation: 'To hit the nail on the head means to be completely accurate about a point.',
      hint: 'Means getting something spot-on.',
    },
    {
      section: 'English Comprehension',
      topic: 'Idioms',
      difficulty: 'Moderate',
      questionText: 'What does "cut corners" mean?',
      options: [
        'Take a scenic route',
        'Do something poorly or cheaply to save time or money',
        'Solve geometry problems faster',
        'Celebrate an achievement',
      ],
      correctOption: 2,
      explanation: '"Cutting corners" means skipping essential steps to save effort or cost, lowering quality.',
      hint: 'Usually carries a negative connotation regarding thoroughness.',
    },
    {
      section: 'English Comprehension',
      topic: 'Spelling',
      difficulty: 'Easy',
      questionText: 'Identify the correctly spelled word:',
      options: ['Recieve', 'Receive', 'Receeve', 'Recive'],
      correctOption: 2,
      explanation: '"Receive" follows "i before e except after c".',
      hint: 'Apply "i before e except after c".',
    },
    {
      section: 'English Comprehension',
      topic: 'Spelling',
      difficulty: 'Moderate',
      questionText: 'Choose the correctly spelled word:',
      options: ['Questionnaire', 'Questionaire', 'Questionnair', 'Questioneire'],
      correctOption: 1,
      explanation: '"Questionnaire" has double "n" and ends in "-aire".',
      hint: 'Remember the double "n".',
    },
    {
      section: 'English Comprehension',
      topic: 'Cloze Usage',
      difficulty: 'Easy',
      questionText: 'Select the correct word: "The new screen reader update had a positive ___ on navigation speed."',
      options: ['affect', 'effect', 'effort', 'defect'],
      correctOption: 2,
      explanation: '"Effect" is the noun meaning result/impact; "affect" is typically the verb.',
      hint: 'Look for the noun after "a positive".',
    },
  ];

  verbal.push(...grammarItems);

  const gkAndPolity: DatedQuestionSpec[] = [
    {
      section: 'General Awareness',
      topic: 'Indian Polity',
      difficulty: 'Moderate',
      questionText: 'Which Constitutional body conducts elections to the Parliament and State Legislatures in India?',
      options: ['UPSC', 'Election Commission of India (Article 324)', 'Finance Commission', 'NITI Aayog'],
      correctOption: 2,
      explanation: 'Article 324 vests the superintendence, direction, and control of elections in the Election Commission of India.',
      hint: 'Constitutional authority under Article 324.',
    },
    {
      section: 'General Awareness',
      topic: 'Indian Polity',
      difficulty: 'Moderate',
      questionText: 'Which Amendment Act introduced Panchayati Raj Institutions into Part IX of the Indian Constitution?',
      options: ['42nd Amendment', '73rd Amendment', '86th Amendment', '101st Amendment'],
      correctOption: 2,
      explanation: 'The 73rd Constitutional Amendment Act, 1992 added Part IX and the Eleventh Schedule for Panchayats.',
      hint: 'Enacted in 1992 alongside the 74th Amendment for Municipalities.',
    },
    {
      section: 'General Awareness',
      topic: 'Indian Polity',
      difficulty: 'Easy',
      questionText: 'What is the minimum age required to become a member of the Lok Sabha in India?',
      options: ['21 years', '25 years', '30 years', '35 years'],
      correctOption: 2,
      explanation: 'Article 84 specifies 25 years for Lok Sabha and 30 years for Rajya Sabha.',
      hint: '30 is for Rajya Sabha; 35 is for President.',
    },
    {
      section: 'General Awareness',
      topic: 'Indian Polity',
      difficulty: 'Moderate',
      questionText: 'Under which Article can a Money Bill be introduced only in the Lok Sabha with the President\'s prior recommendation?',
      options: ['Article 108', 'Article 110 & 109', 'Article 123', 'Article 143'],
      correctOption: 2,
      explanation: 'Article 110 defines Money Bills, and Article 109 states they shall not be introduced in the Council of States (Rajya Sabha).',
      hint: 'Articles 109–110 govern Money Bills.',
    },
    {
      section: 'General Awareness',
      topic: 'Indian History',
      difficulty: 'Easy',
      questionText: 'Who authored the book "Discovery of India"?',
      options: ['Mahatma Gandhi', 'Jawaharlal Nehru', 'Subhas Chandra Bose', 'Sardar Patel'],
      correctOption: 2,
      explanation: 'Jawaharlal Nehru wrote "The Discovery of India" during his imprisonment at Ahmednagar Fort (1942–1946).',
      hint: 'Written by India\'s first Prime Minister.',
    },
    {
      section: 'General Awareness',
      topic: 'Indian History',
      difficulty: 'Moderate',
      questionText: 'The Battle of Plassey (1757) was fought between the British East India Company and which Nawab of Bengal?',
      options: ['Mir Qasim', 'Siraj-ud-Daulah', 'Shuja-ud-Daulah', 'Alivardi Khan'],
      correctOption: 2,
      explanation: 'Robert Clive led Company forces against Nawab Siraj-ud-Daulah at Plassey on 23 June 1757.',
      hint: 'Grandson and successor of Alivardi Khan.',
    },
    {
      section: 'General Awareness',
      topic: 'Indian Geography',
      difficulty: 'Easy',
      questionText: 'Which Indian state has the longest mainland coastline?',
      options: ['Maharashtra', 'Tamil Nadu', 'Gujarat', 'Andhra Pradesh'],
      correctOption: 3,
      explanation: 'Gujarat has India\'s longest coastline (~1,600 km) along the Arabian Sea.',
      hint: 'Located in western India with the Kathiawar peninsula.',
    },
    {
      section: 'General Awareness',
      topic: 'Indian Geography',
      difficulty: 'Moderate',
      questionText: 'Where does the Alaknanda river meet the Bhagirathi river to form the Ganga?',
      options: ['Rudraprayag', 'Devprayag', 'Karnaprayag', 'Vishnuprayag'],
      correctOption: 2,
      explanation: 'At Devprayag in Uttarakhand, the Bhagirathi and Alaknanda converge and flow downstream as the Ganga.',
      hint: 'One of the Panch Prayags in Uttarakhand.',
    },
    {
      section: 'General Awareness',
      topic: 'Indian Economy',
      difficulty: 'Moderate',
      questionText: 'Which Constitutional Amendment introduced the Goods and Services Tax (GST) in India?',
      options: ['99th Amendment', '101st Amendment', '102nd Amendment', '104th Amendment'],
      correctOption: 2,
      explanation: 'The 101st Constitutional Amendment Act, 2016 enabled the rollout of GST on 1 July 2017.',
      hint: 'Passed in 2016.',
    },
    {
      section: 'General Awareness',
      topic: 'Indian Railways & Infrastructure',
      difficulty: 'Easy',
      questionText: 'Which is the longest railway platform in India (and the world) as recognized by Guinness World Records?',
      options: [
        'Gorakhpur Junction',
        'Hubballi (Shree Siddharoodha Swamiji) Junction',
        'Kollam Junction',
        'Kharagpur Junction',
      ],
      correctOption: 2,
      explanation: 'Hubballi Junction in Karnataka features a 1,507-metre-long railway platform inaugurated in 2023.',
      hint: 'Located in Karnataka under South Western Railway.',
      asOfDate: '2026-12-01',
    },
    {
      section: 'General Awareness',
      topic: 'Indian Railways Zones',
      difficulty: 'Easy',
      questionText: 'Where is the headquarters of Northern Railway located?',
      options: ['Lucknow', 'New Delhi', 'Jaipur', 'Prayagraj'],
      correctOption: 2,
      explanation: 'Northern Railway is headquartered at Baroda House in New Delhi.',
      hint: 'Capital city of India.',
    },
    {
      section: 'General Awareness',
      topic: 'Civil Services & Governance',
      difficulty: 'Moderate',
      questionText: 'Which Constitutional Article provides for the Finance Commission of India every five years?',
      options: ['Article 263', 'Article 280', 'Article 315', 'Article 352'],
      correctOption: 2,
      explanation: 'Article 280 mandates the President to constitute a Finance Commission to recommend Centre-State tax devolution.',
      hint: 'Article 315 is UPSC; look just before 300.',
    },
    {
      section: 'General Awareness',
      topic: 'Global Geography',
      difficulty: 'Easy',
      questionText: 'Which strait separates India and Sri Lanka?',
      options: ['Malacca Strait', 'Palk Strait', 'Hormuz Strait', 'Bering Strait'],
      correctOption: 2,
      explanation: 'The Palk Strait connects the Bay of Bengal with Palk Bay between Tamil Nadu and northern Sri Lanka.',
      hint: 'Named after Robert Palk.',
    },
    {
      section: 'General Awareness',
      topic: 'Indian Culture',
      difficulty: 'Easy',
      questionText: 'The Sun Temple at Konark, a UNESCO World Heritage Site, is located in which state?',
      options: ['Gujarat', 'Odisha', 'Madhya Pradesh', 'Rajasthan'],
      correctOption: 2,
      explanation: 'Konark Sun Temple was built in the 13th century in Odisha by King Narasimhadeva I.',
      hint: 'On the eastern coast near Puri.',
    },
    {
      section: 'General Awareness',
      topic: 'Indian Science History',
      difficulty: 'Easy',
      questionText: 'National Science Day is celebrated in India every year on 28 February to commemorate whose discovery?',
      options: [
        'Homi J. Bhabha',
        'C.V. Raman (Raman Effect)',
        'Vikram Sarabhai',
        'Satyendra Nath Bose',
      ],
      correctOption: 2,
      explanation: 'Sir C.V. Raman announced the discovery of the Raman Effect on 28 February 1928, earning the 1930 Nobel Prize in Physics.',
      hint: 'Nobel Laureate in Physics in 1930.',
    },
  ];

  const scienceAndEnv: DatedQuestionSpec[] = [
    {
      section: 'General Science',
      topic: 'Physics — Light',
      difficulty: 'Easy',
      questionText: 'Why does the sky appear blue during a clear day?',
      options: [
        'Reflection from oceans',
        'Rayleigh scattering of shorter-wavelength blue light by air molecules',
        'Absorption of red light by ozone',
        'Refraction in clouds',
      ],
      correctOption: 2,
      explanation: 'Shorter blue wavelengths scatter much more strongly than longer red wavelengths when sunlight hits atmospheric molecules.',
      hint: 'Scattering depends inversely on the fourth power of wavelength.',
    },
    {
      section: 'General Science',
      topic: 'Physics — Electricity',
      difficulty: 'Easy',
      questionText: 'Which instrument is connected in series in a circuit to measure electric current?',
      options: ['Voltmeter', 'Ammeter', 'Galvanometer', 'Ohmmeter'],
      correctOption: 2,
      explanation: 'An ammeter has very low resistance and is placed in series to measure current in amperes.',
      hint: 'Measures Amperes.',
    },
    {
      section: 'General Science',
      topic: 'Chemistry — Periodic Table',
      difficulty: 'Easy',
      questionText: 'What is the chemical symbol for Gold?',
      options: ['Gd', 'Ag', 'Au', 'Go'],
      correctOption: 3,
      explanation: 'Au comes from the Latin name for gold, "aurum" (Ag is silver, "argentum").',
      hint: 'From Latin "aurum".',
    },
    {
      section: 'General Science',
      topic: 'Chemistry — Gases',
      difficulty: 'Easy',
      questionText: 'Which gas turns freshly prepared lime water milky when bubbled through it?',
      options: ['Oxygen', 'Carbon dioxide', 'Nitrogen', 'Hydrogen'],
      correctOption: 2,
      explanation: 'CO2 reacts with calcium hydroxide (lime water) to form insoluble white calcium carbonate precipitate.',
      hint: 'Standard laboratory test for CO2.',
    },
    {
      section: 'General Science',
      topic: 'Biology — Human Anatomy',
      difficulty: 'Easy',
      questionText: 'Which is the largest internal organ and gland in the human body?',
      options: ['Pancreas', 'Liver', 'Kidney', 'Spleen'],
      correctOption: 2,
      explanation: 'The liver is the largest gland and largest internal solid organ in the human body.',
      hint: 'Produces bile and detoxifies blood.',
    },
    {
      section: 'General Science',
      topic: 'Biology — Genetics',
      difficulty: 'Moderate',
      questionText: 'What is the full form of DNA?',
      options: [
        'Deoxyribonucleic Acid',
        'Dinitrogen Acid',
        'Dioxyribosomal Acid',
        'Dynamic Nuclear Acid',
      ],
      correctOption: 1,
      explanation: 'DNA stands for Deoxyribonucleic Acid, the hereditary molecule in almost all living organisms.',
      hint: 'Deoxyribo- + nucleic acid.',
    },
    {
      section: 'General Science',
      topic: 'Environment — Biodiversity',
      difficulty: 'Moderate',
      questionText: 'Which international treaty was adopted in 1987 to phase out ozone-depleting substances like CFCs?',
      options: ['Kyoto Protocol', 'Montreal Protocol', 'Paris Agreement', 'Ramsar Convention'],
      correctOption: 2,
      explanation: 'The Montreal Protocol (1987) successfully phased out CFCs and halons to protect the stratospheric ozone layer.',
      hint: 'Named after a Canadian city.',
    },
    {
      section: 'General Science',
      topic: 'Environment — Wetlands',
      difficulty: 'Moderate',
      questionText: 'The Ramsar Convention is an international treaty dedicated to the conservation and sustainable use of what?',
      options: ['Coral reefs only', 'Wetlands', 'Desert ecosystems', 'Polar glaciers'],
      correctOption: 2,
      explanation: 'Signed in Ramsar, Iran in 1971, the convention promotes the conservation of wetlands of international importance.',
      hint: 'Think of marshes, lakes, and mangroves.',
    },
    {
      section: 'General Science',
      topic: 'Physics — Magnetism',
      difficulty: 'Easy',
      questionText: 'What happens when a bar magnet is cut into two halves?',
      options: [
        'One half has only a North pole and the other only a South pole',
        'Both halves become complete magnets with their own North and South poles',
        'Magnetism disappears completely',
        'Only the larger piece stays magnetic',
      ],
      correctOption: 2,
      explanation: 'Magnetic monopoles do not exist; dividing a magnet creates two smaller magnetic dipoles.',
      hint: 'Poles always exist in pairs.',
    },
    {
      section: 'General Science',
      topic: 'Chemistry — Metals & Non-metals',
      difficulty: 'Easy',
      questionText: 'Which non-metal is a good conductor of electricity in its allotropic form as graphite?',
      options: ['Sulfur', 'Carbon', 'Phosphorus', 'Iodine'],
      correctOption: 2,
      explanation: 'Graphite is an allotrope of carbon with delocalized electrons that conduct electricity.',
      hint: 'Diamond and graphite are allotropes of this element.',
    },
  ];

  return { verbal, gkAndPolity, scienceAndEnv };
}
