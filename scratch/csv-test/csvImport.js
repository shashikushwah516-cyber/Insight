/**
 * Pure validated CSV question-bank parser for Admin authoring studio.
 * Supports RFC-4180 quoted fields and validates prompt, options (4), correct option (1-4),
 * section, explanation, marks, negativeMarks, difficulty, language, and duplicate prompts.
 */
function parseCsvRows(text) {
    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        const next = text[i + 1];
        if (inQuotes) {
            if (ch === '"' && next === '"') {
                cell += '"';
                i++;
            }
            else if (ch === '"') {
                inQuotes = false;
            }
            else {
                cell += ch;
            }
            continue;
        }
        if (ch === '"') {
            inQuotes = true;
        }
        else if (ch === ',') {
            row.push(cell.trim());
            cell = '';
        }
        else if (ch === '\r' && next === '\n') {
            row.push(cell.trim());
            if (row.some((c) => c.length > 0))
                rows.push(row);
            row = [];
            cell = '';
            i++;
        }
        else if (ch === '\n' || ch === '\r') {
            row.push(cell.trim());
            if (row.some((c) => c.length > 0))
                rows.push(row);
            row = [];
            cell = '';
        }
        else {
            cell += ch;
        }
    }
    row.push(cell.trim());
    if (row.some((c) => c.length > 0))
        rows.push(row);
    return rows;
}
function parseCorrectOption(raw) {
    const clean = raw.trim().toUpperCase();
    if (clean === '1' || clean === 'A')
        return 1;
    if (clean === '2' || clean === 'B')
        return 2;
    if (clean === '3' || clean === 'C')
        return 3;
    if (clean === '4' || clean === 'D')
        return 4;
    return 0;
}
export function parseAndValidateCsvQuestions(csvText) {
    const errors = [];
    const warnings = [];
    const rows = parseCsvRows(csvText.replace(/^\uFEFF/, ''));
    if (rows.length < 2) {
        return {
            questions: [],
            errors: ['CSV file must contain a header row and at least one question row.'],
            warnings,
        };
    }
    const headers = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
    const col = (...names) => headers.findIndex((h) => names.includes(h));
    const qCol = col('question', 'questiontext', 'prompt', 'stem');
    const o1Col = col('option1', 'optiona', 'a', 'opt1');
    const o2Col = col('option2', 'optionb', 'b', 'opt2');
    const o3Col = col('option3', 'optionc', 'c', 'opt3');
    const o4Col = col('option4', 'optiond', 'd', 'opt4');
    const ansCol = col('correctoption', 'correct', 'answer', 'ans');
    const secCol = col('section', 'subject', 'category');
    const expCol = col('explanation', 'solution', 'rationale');
    const hintCol = col('hint', 'clue');
    const marksCol = col('marks', 'positive', 'positivemarks');
    const negCol = col('negativemarks', 'negative');
    const topicCol = col('topic');
    const diffCol = col('difficulty');
    const descCol = col('diagramdescription', 'alttext', 'chartsummary');
    if (qCol < 0 || o1Col < 0 || o2Col < 0 || o3Col < 0 || o4Col < 0 || ansCol < 0) {
        return {
            questions: [],
            errors: [
                'Missing required CSV columns. Expected headers: question, option1, option2, option3, option4, correctOption (and optional section, explanation, hint).',
            ],
            warnings,
        };
    }
    const seenPrompts = new Set();
    const questions = [];
    for (let r = 1; r < rows.length; r++) {
        const row = rows[r];
        const rowNum = r + 1;
        const prompt = (row[qCol] || '').trim();
        const opts = [o1Col, o2Col, o3Col, o4Col].map((idx) => (row[idx] || '').trim());
        const correctOption = parseCorrectOption(row[ansCol] || '');
        if (prompt.length < 5) {
            errors.push(`Row ${rowNum}: question text is empty or shorter than 5 characters.`);
            continue;
        }
        if (opts.some((o) => o.length === 0)) {
            errors.push(`Row ${rowNum}: all 4 options must be non-empty.`);
            continue;
        }
        const distinctOpts = new Set(opts.map((o) => o.toLowerCase()));
        if (distinctOpts.size !== 4) {
            errors.push(`Row ${rowNum}: duplicate answer options detected.`);
            continue;
        }
        if (correctOption < 1 || correctOption > 4) {
            errors.push(`Row ${rowNum}: invalid correctOption "${row[ansCol] || ''}" (use 1-4 or A-D).`);
            continue;
        }
        const normPrompt = prompt.toLowerCase().replace(/\s+/g, ' ');
        if (seenPrompts.has(normPrompt)) {
            errors.push(`Row ${rowNum}: duplicate question prompt "${prompt.slice(0, 50)}...".`);
            continue;
        }
        seenPrompts.add(normPrompt);
        const explanation = expCol >= 0 ? (row[expCol] || '').trim() : '';
        if (!explanation) {
            warnings.push(`Row ${rowNum}: missing explanation; please add one before publishing.`);
        }
        const diffRaw = diffCol >= 0 ? (row[diffCol] || '').trim() : '';
        const difficulty = diffRaw === 'Easy' || diffRaw === 'Moderate' || diffRaw === 'Challenging'
            ? diffRaw
            : undefined;
        const marksNum = marksCol >= 0 ? Number(row[marksCol]) : NaN;
        const negNum = negCol >= 0 ? Number(row[negCol]) : NaN;
        questions.push({
            section: secCol >= 0 && row[secCol] ? row[secCol].trim() : 'General',
            questionText: prompt,
            options: opts,
            correctOption,
            explanation,
            hint: hintCol >= 0 ? (row[hintCol] || '').trim() : '',
            marks: Number.isFinite(marksNum) && marksNum > 0 ? marksNum : undefined,
            negativeMarks: Number.isFinite(negNum) && negNum >= 0 ? negNum : undefined,
            topic: topicCol >= 0 && row[topicCol] ? row[topicCol].trim() : undefined,
            difficulty,
            diagramDescription: descCol >= 0 && row[descCol] ? row[descCol].trim() : undefined,
        });
    }
    return { questions, errors, warnings };
}
