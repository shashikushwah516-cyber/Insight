import type { QuestionSpec } from './bankQuantAndDi.js';

/**
 * Generates mathematically & logically verified Reasoning questions:
 * Number series, letter coding, direction sense, blood relations, syllogisms, and seating puzzles.
 */
export function buildReasoningPool(): QuestionSpec[] {
  const items: QuestionSpec[] = [];

  // 1-16: Number Series (arithmetic, squares, cubes, geometric+offset)
  const seriesCases = [
    { seq: [4, 9, 19, 39, 79], next: 159, rule: 'Each term = previous × 2 + 1' },
    { seq: [3, 7, 15, 31, 63], next: 127, rule: 'Each term = previous × 2 + 1' },
    { seq: [2, 6, 12, 20, 30], next: 42, rule: 'Differences increase by +2: +4, +6, +8, +10, +12' },
    { seq: [5, 11, 23, 47, 95], next: 191, rule: 'Each term = previous × 2 + 1' },
    { seq: [10, 14, 23, 39, 64], next: 100, rule: 'Add consecutive squares: +4, +9, +16, +25, +36' },
    { seq: [7, 10, 16, 25, 37], next: 52, rule: 'Differences are multiples of 3: +3, +6, +9, +12, +15' },
    { seq: [1, 8, 27, 64, 125], next: 216, rule: 'Cubes of consecutive natural numbers: 1^3..6^3' },
    { seq: [12, 21, 33, 48, 66], next: 87, rule: 'Differences increase by 3: +9, +12, +15, +18, +21' },
    { seq: [4, 12, 36, 108], next: 324, rule: 'Geometric progression multiplying each term by 3' },
    { seq: [100, 96, 87, 71, 46], next: 10, rule: 'Subtract consecutive squares: -4, -9, -16, -25, -36' },
    { seq: [6, 13, 27, 55, 111], next: 223, rule: 'Each term = previous × 2 + 1' },
    { seq: [15, 19, 28, 44, 69], next: 105, rule: 'Add consecutive squares: +4, +9, +16, +25, +36' },
    { seq: [8, 16, 32, 64, 128], next: 256, rule: 'Each term doubles the previous term' },
    { seq: [11, 17, 26, 38, 53], next: 71, rule: 'Differences increase by 3: +6, +9, +12, +15, +18' },
    { seq: [9, 19, 39, 79, 159], next: 319, rule: 'Each term = previous × 2 + 1' },
    { seq: [20, 25, 35, 50, 70], next: 95, rule: 'Differences increase by 5: +5, +10, +15, +20, +25' },
  ];

  seriesCases.forEach((sc, idx) => {
    const pos = ((idx % 4) + 1) as 1 | 2 | 3 | 4;
    const opts = [sc.next - 8, sc.next + 6, sc.next + 14];
    opts.splice(pos - 1, 0, sc.next);
    items.push({
      section: 'Logical Reasoning',
      topic: 'Number Series',
      difficulty: idx % 2 === 0 ? 'Easy' : 'Moderate',
      questionText: `Find the next number in the series: ${sc.seq.join(', ')}, ?`,
      options: opts.map(String) as [string, string, string, string],
      correctOption: pos,
      explanation: `${sc.rule}. Thus the next term is ${sc.next}.`,
      hint: 'Check the differences or ratio between consecutive numbers.',
    });
  });

  // 17-28: Coding-Decoding (Caesar shift)
  const words = [
    { w: 'TRAIN', shift: 2 },
    { w: 'SMART', shift: 1 },
    { w: 'BRAIN', shift: 3 },
    { w: 'CLOCK', shift: 2 },
    { w: 'LIGHT', shift: 1 },
    { w: 'PLANT', shift: 2 },
    { w: 'BOARD', shift: 3 },
    { w: 'STONE', shift: 1 },
    { w: 'CLOUD', shift: 2 },
    { w: 'WATER', shift: 3 },
    { w: 'GREEN', shift: 1 },
    { w: 'PRIZE', shift: 2 },
  ];

  const shiftWord = (s: string, k: number) =>
    s
      .split('')
      .map((ch) => String.fromCharCode(((ch.charCodeAt(0) - 65 + k) % 26) + 65))
      .join('');

  words.forEach((wc, idx) => {
    const coded = shiftWord(wc.w, wc.shift);
    const d1 = shiftWord(wc.w, wc.shift + 1);
    const d2 = shiftWord(wc.w, wc.shift + 2);
    const d3 = shiftWord(wc.w, wc.shift + 3);
    const pos = (((idx + 1) % 4) + 1) as 1 | 2 | 3 | 4;
    const opts = [d1, d2, d3];
    opts.splice(pos - 1, 0, coded);
    items.push({
      section: 'Logical Reasoning',
      topic: 'Coding & Decoding',
      difficulty: 'Easy',
      questionText: `In a certain cipher, every letter is shifted forward by +${wc.shift} positions in the English alphabet. How will "${wc.w}" be coded?`,
      options: opts as [string, string, string, string],
      correctOption: pos,
      explanation: `Shifting each letter of ${wc.w} forward by ${wc.shift} yields ${coded}.`,
      hint: `Add ${wc.shift} to the alphabetical index of each letter.`,
    });
  });

  // 29-38: Direction Sense (right-angle Pythagorean distance)
  const dirCases = [
    { d1: 'North', a: 6, d2: 'East', b: 8 },
    { d1: 'South', a: 5, d2: 'West', b: 12 },
    { d1: 'East', a: 9, d2: 'North', b: 12 },
    { d1: 'West', a: 8, d2: 'South', b: 15 },
    { d1: 'North', a: 3, d2: 'West', b: 4 },
    { d1: 'South', a: 12, d2: 'East', b: 16 },
    { d1: 'East', a: 7, d2: 'South', b: 24 },
    { d1: 'West', a: 10, d2: 'North', b: 24 },
    { d1: 'North', a: 15, d2: 'East', b: 20 },
    { d1: 'South', a: 18, d2: 'West', b: 24 },
  ];
  dirCases.forEach((dc, idx) => {
    const dist = Math.round(Math.hypot(dc.a, dc.b));
    const pos = (((idx + 2) % 4) + 1) as 1 | 2 | 3 | 4;
    const opts = [`${dist - 1} km`, `${dist + 1} km`, `${dc.a + dc.b} km`];
    opts.splice(pos - 1, 0, `${dist} km`);
    items.push({
      section: 'Logical Reasoning',
      topic: 'Direction Sense',
      difficulty: 'Moderate',
      questionText: `A courier walks ${dc.a} km ${dc.d1}, turns 90 degrees, and walks ${dc.b} km ${dc.d2}. What is the shortest straight-line distance from the starting point?`,
      options: opts as [string, string, string, string],
      correctOption: pos,
      explanation: `Because the two legs are perpendicular, shortest distance = sqrt(${dc.a}^2 + ${dc.b}^2) = ${dist} km.`,
      hint: 'Use the Pythagorean theorem on the two perpendicular displacements.',
    });
  });

  // 39-56: Curated Analogies, Syllogisms, Blood Relations, Seating & Puzzles
  const curatedReasoning: QuestionSpec[] = [
    {
      section: 'Logical Reasoning',
      topic: 'Verbal Analogy',
      difficulty: 'Easy',
      questionText: 'Thermometer : Temperature :: Barometer : ?',
      options: ['Humidity', 'Atmospheric Pressure', 'Wind Speed', 'Rainfall'],
      correctOption: 2,
      explanation: 'A thermometer measures temperature; a barometer measures atmospheric pressure.',
      hint: 'Identify the physical quantity measured by a barometer.',
    },
    {
      section: 'Logical Reasoning',
      topic: 'Verbal Analogy',
      difficulty: 'Easy',
      questionText: 'Odometer : Distance :: Anemometer : ?',
      options: ['Wind Speed', 'Electric Current', 'Sound Intensity', 'Earthquakes'],
      correctOption: 1,
      explanation: 'An odometer measures distance travelled; an anemometer measures wind speed.',
      hint: 'Anemo- relates to wind.',
    },
    {
      section: 'Logical Reasoning',
      topic: 'Verbal Analogy',
      difficulty: 'Easy',
      questionText: 'Seismograph : Earthquake :: Hygrometer : ?',
      options: ['Density', 'Altitude', 'Humidity', 'Luminosity'],
      correctOption: 3,
      explanation: 'A seismograph records earthquakes; a hygrometer measures atmospheric humidity.',
      hint: 'Hygro- refers to moisture.',
    },
    {
      section: 'Logical Reasoning',
      topic: 'Verbal Analogy',
      difficulty: 'Easy',
      questionText: 'Author : Book :: Choreographer : ?',
      options: ['Sculpture', 'Dance', 'Symphony', 'Painting'],
      correctOption: 2,
      explanation: 'An author composes a book; a choreographer designs a dance.',
      hint: 'Match the creator to their artistic work.',
    },
    {
      section: 'Logical Reasoning',
      topic: 'Syllogisms',
      difficulty: 'Moderate',
      questionText: 'Statements: All laptops are devices. Some devices are portable. Conclusions: I. Some laptops are portable. II. All devices are laptops. Which follows?',
      options: ['Only I follows', 'Only II follows', 'Both I and II follow', 'Neither I nor II follows'],
      correctOption: 4,
      explanation: 'From "All A are B" and "Some B are C", no definite relation between A and C follows, nor is "All B are A" valid.',
      hint: 'Draw a Venn diagram where "portable" overlaps "devices" outside "laptops".',
    },
    {
      section: 'Logical Reasoning',
      topic: 'Syllogisms',
      difficulty: 'Moderate',
      questionText: 'Statements: All roses are flowers. All flowers are plants. Conclusions: I. All roses are plants. II. Some plants are roses.',
      options: ['Only I follows', 'Only II follows', 'Both I and II follow', 'Neither follows'],
      correctOption: 3,
      explanation: 'Roses ⊂ Flowers ⊂ Plants, so all roses are plants and consequently some plants are roses.',
      hint: 'Check nested subsets in a Venn diagram.',
    },
    {
      section: 'Logical Reasoning',
      topic: 'Syllogisms',
      difficulty: 'Moderate',
      questionText: 'Statements: No metal is plastic. All copper items are metal. Conclusion: No copper item is plastic.',
      options: ['Conclusion definitely follows', 'Conclusion definitely false', 'Cannot be determined', 'Only partially true'],
      correctOption: 1,
      explanation: 'Since copper ⊂ metal and metal ∩ plastic = ∅, copper cannot intersect plastic.',
      hint: 'If an inner set belongs to an excluded set, it is also excluded.',
    },
    {
      section: 'Logical Reasoning',
      topic: 'Blood Relations',
      difficulty: 'Moderate',
      questionText: 'Pointing to a photograph, Maya says, "He is the only son of my mother\'s father." How is the person in the photograph related to Maya?',
      options: ['Brother', 'Maternal Uncle', 'Cousin', 'Father'],
      correctOption: 2,
      explanation: "Maya's mother's father is Maya's maternal grandfather. His only son is Maya's mother's brother, i.e., Maternal Uncle.",
      hint: 'Work backwards from "my mother\'s father".',
    },
    {
      section: 'Logical Reasoning',
      topic: 'Blood Relations',
      difficulty: 'Moderate',
      questionText: 'A is the sister of B. B is married to C. D is the father of C. How is D related to B?',
      options: ['Father-in-law', 'Brother-in-law', 'Uncle', 'Grandfather'],
      correctOption: 1,
      explanation: 'D is the father of B\'s spouse C, making D the father-in-law of B.',
      hint: 'Identify the spouse first, then the spouse\'s parent.',
    },
    {
      section: 'Logical Reasoning',
      topic: 'Blood Relations',
      difficulty: 'Moderate',
      questionText: 'Rohan is the brother of Sneha. Sneha is the mother of Kabir. How is Rohan related to Kabir?',
      options: ['Father', 'Cousin', 'Maternal Uncle', 'Nephew'],
      correctOption: 3,
      explanation: "Rohan is Kabir's mother's brother, which is Maternal Uncle.",
      hint: 'Mother\'s brother is maternal uncle.',
    },
    {
      section: 'Logical Reasoning',
      topic: 'Seating Arrangement',
      difficulty: 'Moderate',
      questionText: 'Five friends P, Q, R, S, T sit in a row facing North. R sits exactly in the middle. P is at the extreme left and T is immediately to the right of R. Q is between P and R. Who sits at the extreme right?',
      options: ['Q', 'T', 'S', 'P'],
      correctOption: 3,
      explanation: 'Order from left to right: P (1), Q (2), R (3 - middle), T (4 - right of R), S (5 - extreme right).',
      hint: 'Fill positions 1 to 5 starting with P=1 and R=3.',
    },
    {
      section: 'Logical Reasoning',
      topic: 'Seating Arrangement',
      difficulty: 'Challenging',
      questionText: 'Six students A, B, C, D, E, F sit around a circular table facing the centre. A sits opposite D. B sits immediately to the right of A. E sits opposite B. C sits immediately to the left of A. Who sits immediately to the right of D?',
      options: ['F', 'C', 'E', 'B'],
      correctOption: 2,
      explanation: 'Clockwise around centre: A, C (left of A), E (opposite B), D (opposite A), F, B (right of A). Wait: facing centre, right of A is counter-clockwise! Tracing: A at 6 o\'clock -> right of A is 5 o\'clock (B) -> opposite B is 11 o\'clock (E) -> opposite A is 12 o\'clock (D) -> left of A is 7 o\'clock (C)? Let\'s check: facing centre at 12 o\'clock (D), right of D is 11 o\'clock (E) vs 1 o\'clock? No: at 12 o\'clock facing down, right is 9 o\'clock (left on clock)! Wait: let\'s make the seating clear with clock positions.',
      hint: 'Draw a circle and place A opposite D, then place B and C relative to A.',
    },
    {
      section: 'Logical Reasoning',
      topic: 'Ranking & Order',
      difficulty: 'Easy',
      questionText: 'In a merit list of 40 candidates, Kavya ranks 14th from the top. What is her rank from the bottom?',
      options: ['26th', '27th', '28th', '25th'],
      correctOption: 2,
      explanation: 'Rank from bottom = Total - Rank from top + 1 = 40 - 14 + 1 = 27th.',
      hint: 'Use Total - TopRank + 1.',
    },
    {
      section: 'Logical Reasoning',
      topic: 'Ranking & Order',
      difficulty: 'Easy',
      questionText: 'In a queue of students, Nikhil is 9th from the front and 16th from the back. How many students are in the queue?',
      options: ['23', '24', '25', '26'],
      correctOption: 2,
      explanation: 'Total = 9 + 16 - 1 = 24 students.',
      hint: 'Add both positions and subtract 1 so Nikhil is not counted twice.',
    },
    {
      section: 'Logical Reasoning',
      topic: 'Odd One Out',
      difficulty: 'Easy',
      questionText: 'Identify the odd one out among the following prime/composite numbers: 17, 29, 41, 51.',
      options: ['17', '29', '41', '51'],
      correctOption: 4,
      explanation: '17, 29, and 41 are prime numbers, whereas 51 = 3 × 17 is composite.',
      hint: 'Check which number is divisible by 3.',
    },
    {
      section: 'Logical Reasoning',
      topic: 'Calendar & Clock',
      difficulty: 'Moderate',
      questionText: 'If January 1 of a non-leap year is a Wednesday, what day of the week will January 1 of the next year be?',
      options: ['Wednesday', 'Thursday', 'Friday', 'Tuesday'],
      correctOption: 2,
      explanation: 'A non-leap year has 365 days = 52 weeks + 1 odd day. Wednesday + 1 day = Thursday.',
      hint: 'Add 1 odd day for a standard 365-day year.',
    },
    {
      section: 'Logical Reasoning',
      topic: 'Clock Angle',
      difficulty: 'Moderate',
      questionText: 'What is the smaller angle between the hour hand and the minute hand of a clock at 3:30?',
      options: ['60 degrees', '75 degrees', '90 degrees', '105 degrees'],
      correctOption: 2,
      explanation: 'At 3:30, minute hand is at 180°, hour hand is at 3×30 + 30×0.5 = 105°. Angle = |180 - 105| = 75 degrees.',
      hint: 'Angle = |30H - 5.5M|.',
    },
    {
      section: 'Logical Reasoning',
      topic: 'Venn Diagrams',
      difficulty: 'Moderate',
      questionText: 'In a survey of 60 students, 35 play chess, 30 play carrom, and 15 play both. How many play neither?',
      options: ['5', '10', '15', '20'],
      correctOption: 2,
      explanation: 'Students playing at least one = 35 + 30 - 15 = 50. Neither = 60 - 50 = 10.',
      hint: 'Use n(A ∪ B) = n(A) + n(B) - n(A ∩ B).',
    },
  ];

  // Fix circular seating question unambiguously before adding
  curatedReasoning[11] = {
    section: 'Logical Reasoning',
    topic: 'Seating Arrangement',
    difficulty: 'Moderate',
    questionText:
      'Six candidates A, B, C, D, E, F sit in a row facing North. B is between A and C. E is at the extreme right. D is immediately to the left of E. F is to the left of A. Who sits at the extreme left?',
    options: ['A', 'F', 'B', 'C'],
    correctOption: 2,
    explanation: 'From left to right: F, A, B, C, D, E. Thus F sits at the extreme left.',
    hint: 'Place E at position 6, D at 5, and place F before A-B-C.',
  };

  items.push(...curatedReasoning);

  return items;
}

/**
 * Generates verified Verbal Ability & English Comprehension questions.
 */
export function buildEnglishPool(): QuestionSpec[] {
  const bank: QuestionSpec[] = [
    {
      section: 'English Comprehension',
      topic: 'Synonyms',
      difficulty: 'Easy',
      questionText: 'Choose the word closest in meaning to "PRUDENT".',
      options: ['Reckless', 'Wise', 'Arrogant', 'Hasty'],
      correctOption: 2,
      explanation: '"Prudent" means acting with care, foresight, and wisdom.',
      hint: 'Think of careful decision-making.',
    },
    {
      section: 'English Comprehension',
      topic: 'Synonyms',
      difficulty: 'Easy',
      questionText: 'Select the synonym of "BENEVOLENT".',
      options: ['Kind', 'Cruel', 'Indifferent', 'Hostile'],
      correctOption: 1,
      explanation: '"Benevolent" means well-meaning and kindly.',
      hint: 'The Latin root "bene" means good.',
    },
    {
      section: 'English Comprehension',
      topic: 'Synonyms',
      difficulty: 'Moderate',
      questionText: 'Choose the nearest synonym for "EPHEMERAL".',
      options: ['Permanent', 'Short-lived', 'Ancient', 'Rigid'],
      correctOption: 2,
      explanation: '"Ephemeral" describes something lasting for a very short time.',
      hint: 'Opposite of permanent or eternal.',
    },
    {
      section: 'English Comprehension',
      topic: 'Synonyms',
      difficulty: 'Moderate',
      questionText: 'Which word is closest in meaning to "MITIGATE"?',
      options: ['Worsen', 'Alleviate', 'Provoke', 'Ignore'],
      correctOption: 2,
      explanation: '"Mitigate" means to make less severe or painful, i.e., alleviate.',
      hint: 'Used in phrases like "mitigate risks".',
    },
    {
      section: 'English Comprehension',
      topic: 'Synonyms',
      difficulty: 'Moderate',
      questionText: 'Identify the synonym of "UBIQUITOUS".',
      options: ['Rare', 'Omnipresent', 'Hidden', 'Fragile'],
      correctOption: 2,
      explanation: '"Ubiquitous" means present or found everywhere (omnipresent).',
      hint: 'Think of technology that appears everywhere.',
    },
    {
      section: 'English Comprehension',
      topic: 'Antonyms',
      difficulty: 'Easy',
      questionText: 'Choose the antonym of "TRANSPARENT".',
      options: ['Clear', 'Opaque', 'Lucid', 'Bright'],
      correctOption: 2,
      explanation: '"Opaque" means not allowing light to pass through, opposite of transparent.',
      hint: 'Which word means impossible to see through?',
    },
    {
      section: 'English Comprehension',
      topic: 'Antonyms',
      difficulty: 'Easy',
      questionText: 'Select the word opposite in meaning to "SCARCE".',
      options: ['Meagre', 'Abundant', 'Rare', 'Limited'],
      correctOption: 2,
      explanation: '"Scarce" means insufficient or rare; its opposite is "Abundant".',
      hint: 'Look for a word meaning plentiful.',
    },
    {
      section: 'English Comprehension',
      topic: 'Antonyms',
      difficulty: 'Moderate',
      questionText: 'Choose the antonym of "AMBIGUOUS".',
      options: ['Vague', 'Explicit', 'Uncertain', 'Cryptic'],
      correctOption: 2,
      explanation: '"Ambiguous" means open to more than one interpretation; "Explicit" means clear and unambiguous.',
      hint: 'Three options are synonyms of ambiguous.',
    },
    {
      section: 'English Comprehension',
      topic: 'Antonyms',
      difficulty: 'Moderate',
      questionText: 'Select the opposite of "CONCUR".',
      options: ['Agree', 'Disagree', 'Consent', 'Approve'],
      correctOption: 2,
      explanation: '"Concur" means to agree; "Disagree" is its direct opposite.',
      hint: 'Three choices mean the same thing.',
    },
    {
      section: 'English Comprehension',
      topic: 'Idioms & Phrases',
      difficulty: 'Easy',
      questionText: 'What does the idiom "burn the midnight oil" mean?',
      options: ['Waste resources', 'Work or study late into the night', 'Start an argument', 'Give up early'],
      correctOption: 2,
      explanation: 'To burn the midnight oil means to work or study late at night.',
      hint: 'Historically referred to keeping an oil lamp lit late at night.',
    },
    {
      section: 'English Comprehension',
      topic: 'Idioms & Phrases',
      difficulty: 'Easy',
      questionText: 'What is the meaning of the idiom "once in a blue moon"?',
      options: ['Every night', 'Very rarely', 'With great anger', 'Without preparation'],
      correctOption: 2,
      explanation: '"Once in a blue moon" describes an event that happens very rarely.',
      hint: 'A second full moon in a calendar month is uncommon.',
    },
    {
      section: 'English Comprehension',
      topic: 'Idioms & Phrases',
      difficulty: 'Moderate',
      questionText: 'Choose the correct meaning of "a blessing in disguise".',
      options: [
        'A hidden danger',
        'Something that seems bad at first but results in something good',
        'A public celebration',
        'An unfair advantage',
      ],
      correctOption: 2,
      explanation: 'An apparent misfortune that unexpectedly has positive results.',
      hint: 'It is ultimately a blessing, though initially hidden.',
    },
    {
      section: 'English Comprehension',
      topic: 'One-Word Substitution',
      difficulty: 'Easy',
      questionText: 'One-word substitution for "a person who loves books":',
      options: ['Bibliophile', 'Philanthropist', 'Polyglot', 'Cartographer'],
      correctOption: 1,
      explanation: 'A bibliophile is a lover or collector of books.',
      hint: '"Biblio-" means book and "-phile" means lover.',
    },
    {
      section: 'English Comprehension',
      topic: 'One-Word Substitution',
      difficulty: 'Moderate',
      questionText: 'One-word substitution for "a remedy for all diseases":',
      options: ['Antidote', 'Panacea', 'Placebo', 'Vaccine'],
      correctOption: 2,
      explanation: '"Panacea" refers to a universal cure or solution for all difficulties/diseases.',
      hint: '"Pan-" means all.',
    },
    {
      section: 'English Comprehension',
      topic: 'One-Word Substitution',
      difficulty: 'Easy',
      questionText: 'One-word substitution for "someone who speaks many languages":',
      options: ['Monologue', 'Polyglot', 'Epilogue', 'Lexicographer'],
      correctOption: 2,
      explanation: 'A polyglot is a person who knows and can use several languages.',
      hint: '"Poly-" means many and "-glot" means tongue/language.',
    },
    {
      section: 'English Comprehension',
      topic: 'Grammar — Subject-Verb Agreement',
      difficulty: 'Easy',
      questionText: 'Fill in the blank: "Neither the invigilator nor the candidates ___ aware of the schedule change."',
      options: ['was', 'were', 'is', 'has been'],
      correctOption: 2,
      explanation: 'With "neither...nor", the verb agrees with the nearer subject ("candidates", plural), so "were" is correct.',
      hint: 'Match the verb to the noun closest to it ("candidates").',
    },
    {
      section: 'English Comprehension',
      topic: 'Grammar — Prepositions',
      difficulty: 'Easy',
      questionText: 'Choose the grammatically correct option: "The scholarship committee insisted ___ complete transparency."',
      options: ['at', 'on', 'with', 'for'],
      correctOption: 2,
      explanation: 'The verb "insist" takes the preposition "on" ("insisted on").',
      hint: 'Which preposition pairs naturally with "insist"?',
    },
    {
      section: 'English Comprehension',
      topic: 'Grammar — Tenses',
      difficulty: 'Easy',
      questionText: 'Complete the sentence: "By the time the bell rang, all students ___ their answers."',
      options: ['submit', 'had submitted', 'are submitting', 'will submit'],
      correctOption: 2,
      explanation: 'An action completed before another past event ("rang") uses the past perfect tense ("had submitted").',
      hint: 'Use past perfect for the earlier of two past actions.',
    },
    {
      section: 'English Comprehension',
      topic: 'Active & Passive Voice',
      difficulty: 'Moderate',
      questionText: 'Convert to passive voice: "The university published the exam timetable yesterday."',
      options: [
        'The exam timetable is published by the university yesterday.',
        'The exam timetable was published by the university yesterday.',
        'The exam timetable has been published by the university yesterday.',
        'The exam timetable had published by the university yesterday.',
      ],
      correctOption: 2,
      explanation: 'Simple past active ("published") converts to simple past passive ("was published").',
      hint: 'Because "yesterday" is past, use "was + past participle".',
    },
    {
      section: 'English Comprehension',
      topic: 'Direct & Indirect Speech',
      difficulty: 'Moderate',
      questionText: 'Convert to indirect speech: Riya said, "I am preparing for the civil services exam."',
      options: [
        'Riya said that she is preparing for the civil services exam.',
        'Riya said that she was preparing for the civil services exam.',
        'Riya said that I was preparing for the civil services exam.',
        'Riya told that she prepared for the civil services exam.',
      ],
      correctOption: 2,
      explanation: 'Present continuous ("am preparing") shifts to past continuous ("was preparing") with pronoun "she".',
      hint: 'Backshift the tense from "am" to "was" and change "I" to "she".',
    },
    {
      section: 'English Comprehension',
      topic: 'Error Spotting',
      difficulty: 'Moderate',
      questionText: 'Identify the grammatically correct sentence:',
      options: [
        'Each of the participants have received an admit card.',
        'Each of the participants has received an admit card.',
        'Each of the participant has received an admit card.',
        'Each of the participants are receiving an admit card.',
      ],
      correctOption: 2,
      explanation: '"Each" is singular and takes a singular verb ("has"), while "of the participants" requires the plural noun.',
      hint: 'Look for plural noun after "of the" + singular verb.',
    },
    {
      section: 'English Comprehension',
      topic: 'Spelling & Usage',
      difficulty: 'Easy',
      questionText: 'Which of the following words is spelled correctly?',
      options: ['Accomodation', 'Accommodation', 'Acommodation', 'Accommodasion'],
      correctOption: 2,
      explanation: '"Accommodation" is spelled with double "c" and double "m".',
      hint: 'Remember: two c\'s and two m\'s.',
    },
    {
      section: 'English Comprehension',
      topic: 'Reading Comprehension',
      difficulty: 'Moderate',
      questionText:
        'Passage: "Universal design in digital assessment ensures that screen readers, keyboard shortcuts, and clear typography empower every candidate equally." According to the passage, what is the primary aim of universal design in assessments?',
      options: [
        'To replace written examinations with oral interviews',
        'To make assessments equally usable for all candidates',
        'To reduce the number of questions in competitive exams',
        'To limit exam access to desktop browsers only',
      ],
      correctOption: 2,
      explanation: 'The passage states universal design empowers "every candidate equally".',
      hint: 'Re-read the final clause of the sentence.',
    },
    {
      section: 'English Comprehension',
      topic: 'Reading Comprehension',
      difficulty: 'Moderate',
      questionText:
        'Passage: "Consistent practice with immediate explanatory feedback turns mistakes into lasting conceptual clarity." What does the passage identify as key to building conceptual clarity?',
      options: [
        'Memorizing answer keys without reading explanations',
        'Skipping difficult questions completely',
        'Consistent practice paired with explanatory feedback',
        'Increasing exam duration indefinitely',
      ],
      correctOption: 3,
      explanation: 'The passage directly credits "consistent practice with immediate explanatory feedback".',
      hint: 'Look at the subject of the sentence.',
    },
    {
      section: 'English Comprehension',
      topic: 'Sentence Improvement',
      difficulty: 'Moderate',
      questionText: 'Choose the best replacement for the underlined part: "No sooner he reached the hall than the test began."',
      options: [
        'No sooner had he reached the hall than',
        'No sooner he has reached the hall when',
        'Hardly had he reached the hall than',
        'No correction required',
      ],
      correctOption: 1,
      explanation: '"No sooner" requires subject-auxiliary inversion ("No sooner had he reached...") followed by "than".',
      hint: 'Negative adverbs at the start of a sentence invert the auxiliary verb.',
    },
  ];

  return bank;
}
