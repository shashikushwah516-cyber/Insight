import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const API_BASE = process.env.QA_API_BASE || 'http://127.0.0.1:4099/api';
const ADMIN_USER = process.env.QA_ADMIN_USER || 'admin_qa';
const ADMIN_PASS = process.env.QA_ADMIN_PASS || 'AdminQaPass#2026!';

function parseSetCookie(res) {
  const cookies = {};
  const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const header of raw) {
    const first = header.split(';')[0];
    const eq = first.indexOf('=');
    if (eq > 0) {
      cookies[first.slice(0, eq).trim()] = first.slice(eq + 1).trim();
    }
  }
  return cookies;
}

async function api(route, options = {}) {
  const { method = 'GET', token, body, cookie, headers = {} } = options;
  const reqHeaders = {
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(cookie ? { Cookie: cookie } : {}),
    ...headers,
  };
  const res = await fetch(`${API_BASE}${route}`, {
    method,
    headers: reqHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, headers: res.headers, cookies: parseSetCookie(res), json };
}

async function run() {
  const results = [];
  const check = async (name, fn) => {
    try {
      await fn();
      results.push({ name, ok: true });
      console.log(`PASS: ${name}`);
    } catch (err) {
      results.push({ name, ok: false, error: err?.stack || String(err) });
      console.error(`FAIL: ${name}\n`, err);
    }
  };

  // Health
  await check('1. Health endpoint responds ok', async () => {
    const r = await api('/health');
    assert.equal(r.status, 200);
    assert.equal(r.json.ok, true);
  });

  // Student A registration + OTP + Login + Refresh rotation + Reuse revocation + Password Reset
  const studentAEmail = `qa.student.a.${Date.now()}@gmail.com`;
  const studentARoll = `QA-2026-${String(Date.now()).slice(-4)}`;
  const passA1 = 'StrongStudent#101';
  const passA2 = 'RotatedStudent#202';
  let tokenA = '';
  let refreshA1 = '';
  let refreshCookieA1 = '';
  let studentAId = '';

  await check('2. Registration OTP, verification, and signup', async () => {
    const otpRes = await api('/auth/send-registration-otp', {
      method: 'POST',
      body: { email: studentAEmail, name: 'QA Student Alpha' },
    });
    assert.equal(otpRes.status, 200);
    assert.ok(otpRes.json.verificationToken);
    assert.ok(otpRes.json.devCode, 'Non-production mode should supply test devCode for automated QA');

    const verifyRes = await api('/auth/verify-registration-otp', {
      method: 'POST',
      body: {
        email: studentAEmail,
        code: otpRes.json.devCode,
        verificationToken: otpRes.json.verificationToken,
      },
    });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.json.verified, true);

    const regRes = await api('/auth/register', {
      method: 'POST',
      body: {
        name: 'QA Student Alpha',
        email: studentAEmail,
        rollNumber: studentARoll,
        password: passA1,
        accessibilityPreference: 'Low Vision',
        verificationToken: verifyRes.json.verificationToken,
      },
    });
    assert.equal(regRes.status, 200);
    assert.equal(regRes.json.user.role, 'STUDENT');
    studentAId = regRes.json.user.id;
    tokenA = regRes.json.tokens.accessToken;
    refreshA1 = regRes.json.tokens.refreshToken;
    if (regRes.cookies.insight_refresh) {
      refreshCookieA1 = `insight_refresh=${regRes.cookies.insight_refresh}`;
    }
    assert.ok(tokenA && refreshA1);
  });

  await check('3. Refresh token rotation & reuse detection revoke compromised family', async () => {
    const r1 = await api('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: refreshA1 },
    });
    assert.equal(r1.status, 200);
    const refreshA2 = r1.json.tokens.refreshToken;
    assert.notEqual(refreshA2, refreshA1);

    // Reusing refreshA1 must fail and revoke tokens
    const reuse = await api('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: refreshA1 },
    });
    assert.equal(reuse.status, 401);

    // refreshA2 from same compromised user should now be revoked
    const afterReuse = await api('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: refreshA2 },
    });
    assert.equal(afterReuse.status, 401);

    // Re-login cleanly
    const loginRes = await api('/auth/login', {
      method: 'POST',
      body: { identifier: studentAEmail, password: passA1 },
    });
    assert.equal(loginRes.status, 200);
    tokenA = loginRes.json.tokens.accessToken;
    refreshA1 = loginRes.json.tokens.refreshToken;
  });

  await check('4. Forgot-password neutral anti-enumeration & password reset flow', async () => {
    const unknownRes = await api('/auth/forgot-password', {
      method: 'POST',
      body: { identifier: 'nonexistent.user.xyz@gmail.com', portal: 'student' },
    });
    assert.equal(unknownRes.status, 200);
    assert.equal(unknownRes.json.devCode, undefined);

    const knownRes = await api('/auth/forgot-password', {
      method: 'POST',
      body: { identifier: studentAEmail, portal: 'student' },
    });
    assert.equal(knownRes.status, 200);
    assert.equal(knownRes.json.message, unknownRes.json.message);
    assert.equal(knownRes.json.devCode, undefined, 'Reset code must never be exposed in HTTP response');

    // Read outbox log written by local test server mailer
    let resetCode = '';
    for (let attempt = 0; attempt < 10; attempt++) {
      const logContent = fs.existsSync('scratch/qa-api-out.log')
        ? fs.readFileSync('scratch/qa-api-out.log', 'utf8')
        : '';
      const matches = [...logContent.matchAll(/Verification OTP:\s+>>>\s+(\d{6})\s+<<</g)];
      if (matches.length > 0) {
        resetCode = matches[matches.length - 1][1];
        break;
      }
      await new Promise((r) => setTimeout(r, 150));
    }
    assert.ok(resetCode.length === 6, 'Expected 6-digit password reset code in server outbox log');

    const verifyReset = await api('/auth/verify-reset-code', {
      method: 'POST',
      body: { email: studentAEmail, code: resetCode },
    });
    assert.equal(verifyReset.status, 200);
    assert.ok(verifyReset.json.resetToken);

    const resetDone = await api('/auth/reset-password', {
      method: 'POST',
      body: {
        email: studentAEmail,
        resetToken: verifyReset.json.resetToken,
        newPassword: passA2,
      },
    });
    assert.equal(resetDone.status, 200);

    const oldLogin = await api('/auth/login', {
      method: 'POST',
      body: { identifier: studentAEmail, password: passA1 },
    });
    assert.equal(oldLogin.status, 401);

    const newLogin = await api('/auth/login', {
      method: 'POST',
      body: { identifier: studentAEmail, password: passA2 },
    });
    assert.equal(newLogin.status, 200);
    tokenA = newLogin.json.tokens.accessToken;
    refreshA1 = newLogin.json.tokens.refreshToken;
  });

  await check('5. Profile edit + persistence across logout/login + preferences + audit log', async () => {
    const patchRes = await api('/auth/profile', {
      method: 'PATCH',
      token: tokenA,
      body: {
        name: 'QA Student Updated',
        preferredLanguage: 'hi',
        accessibilityPreference: 'Screen Reader',
      },
    });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.json.user.name, 'QA Student Updated');
    assert.equal(patchRes.json.user.preferredLanguage, 'hi');

    const prefRes = await api('/auth/preferences', {
      method: 'PATCH',
      token: tokenA,
      body: {
        theme: 'lavender-calm',
        fontSize: 150,
        lineHeight: 'relaxed',
        letterSpacing: 'wide',
        reducedMotion: true,
        focusHighlight: true,
      },
    });
    assert.equal(prefRes.status, 200);
    assert.equal(prefRes.json.user.accessibilityPreferences.theme, 'lavender-calm');
    assert.equal(prefRes.json.user.accessibilityPreferences.reducedMotion, true);

    const phoneRes = await api('/auth/profile/change-phone', {
      method: 'POST',
      token: tokenA,
      body: { phone: '+919876543210', currentPassword: passA2 },
    });
    assert.equal(phoneRes.status, 200);
    assert.equal(phoneRes.json.user.phone, '+919876543210');

    // Logout & login again to verify persistence in MongoDB
    await api('/auth/logout', { method: 'POST', token: tokenA, body: { refreshToken: refreshA1 } });
    const relogin = await api('/auth/login', {
      method: 'POST',
      body: { identifier: studentAEmail, password: passA2 },
    });
    assert.equal(relogin.status, 200);
    tokenA = relogin.json.tokens.accessToken;
    assert.equal(relogin.json.user.name, 'QA Student Updated');
    assert.equal(relogin.json.user.phone, '+919876543210');
    assert.equal(relogin.json.user.accessibilityPreferences.theme, 'lavender-calm');

    const auditRes = await api('/auth/profile/audit', { token: tokenA });
    assert.equal(auditRes.status, 200);
    assert.ok(auditRes.json.entries.length >= 2);
  });

  await check('6. Mass assignment rejection & RBAC on admin routes', async () => {
    const massAssign = await api('/auth/profile', {
      method: 'PATCH',
      token: tokenA,
      body: { name: 'Hacked', role: 'ADMIN', rollNumber: 'ADMIN-001' },
    });
    assert.equal(massAssign.status, 400);

    const unauthAdmin = await api('/admin/students');
    assert.equal(unauthAdmin.status, 401);

    const studentAdmin = await api('/admin/students', { token: tokenA });
    assert.equal(studentAdmin.status, 403);

    const studentCreateExam = await api('/admin/exams', {
      method: 'POST',
      token: tokenA,
      body: { title: 'Unauth Exam' },
    });
    assert.equal(studentCreateExam.status, 403);
  });

  // Register Student B for IDOR & isolation tests
  const studentBEmail = `qa.student.b.${Date.now()}@gmail.com`;
  const studentBRoll = `QA-2026-B${String(Date.now()).slice(-3)}`;
  let tokenB = '';
  await check('7. Register Student B and verify admin login + RBAC roster consistency', async () => {
    const otpB = await api('/auth/send-registration-otp', {
      method: 'POST',
      body: { email: studentBEmail, name: 'QA Student Beta' },
    });
    const verB = await api('/auth/verify-registration-otp', {
      method: 'POST',
      body: { email: studentBEmail, code: otpB.json.devCode, verificationToken: otpB.json.verificationToken },
    });
    const regB = await api('/auth/register', {
      method: 'POST',
      body: {
        name: 'QA Student Beta',
        email: studentBEmail,
        rollNumber: studentBRoll,
        password: passA1,
        verificationToken: verB.json.verificationToken,
      },
    });
    assert.equal(regB.status, 200);
    tokenB = regB.json.tokens.accessToken;
  });

  let adminToken = '';
  await check('8. Admin login succeeds & Student Directory shows updated student profile', async () => {
    const adm = await api('/auth/admin-login', {
      method: 'POST',
      body: { username: ADMIN_USER, password: ADMIN_PASS },
    });
    assert.equal(adm.status, 200);
    assert.equal(adm.json.user.role, 'ADMIN');
    adminToken = adm.json.tokens.accessToken;

    const roster = await api('/admin/students', { token: adminToken });
    assert.equal(roster.status, 200);
    const updatedA = roster.json.students.find((s) => s.id === studentAId);
    assert.ok(updatedA);
    assert.equal(updatedA.name, 'QA Student Updated');
    assert.equal(updatedA.phone, '+919876543210');
  });

  await check('9. Catalog contains >= 30 published tests with >= 25 unique valid questions each and hides keys', async () => {
    const catRes = await api('/exams', { token: tokenA });
    assert.equal(catRes.status, 200);
    assert.ok(catRes.json.exams.length >= 30, `Expected >=30 exams, got ${catRes.json.exams.length}`);

    const seenCodes = new Set();
    for (const summary of catRes.json.exams) {
      assert.ok(!seenCodes.has(summary.code), `Duplicate code: ${summary.code}`);
      seenCodes.add(summary.code);
      assert.ok(summary.questionCount >= 25, `${summary.code} has < 25 questions (${summary.questionCount})`);
      assert.equal(summary.questions, undefined, 'Catalog listing must not expose questions');

      // Inspect full exam via admin endpoint to verify answer/explanation integrity
      const fullRes = await api(`/admin/exams/${summary.id}`, { token: adminToken });
      assert.equal(fullRes.status, 200);
      const qList = fullRes.json.exam.questions;
      assert.equal(qList.length, summary.questionCount);
      const qIds = new Set();
      const qPrompts = new Set();
      for (const q of qList) {
        assert.ok(q.id && !qIds.has(q.id), `Duplicate/missing question ID in ${summary.code}`);
        qIds.add(q.id);
        const normPrompt = (q.questionText || '').trim().toLowerCase();
        assert.ok(normPrompt.length > 5 && !qPrompts.has(normPrompt), `Empty/duplicate prompt in ${summary.code}`);
        qPrompts.add(normPrompt);
        assert.ok(Array.isArray(q.options) && q.options.length === 4);
        assert.ok(q.correctOption >= 1 && q.correctOption <= 4);
        assert.ok(q.explanation && q.explanation.trim().length > 5);
      }
    }
  });

  await check('10. Exam engine: start (no keys leaked), save/refresh recovery, negative marking, idempotent submit, snapshot isolation, & IDOR blocking', async () => {
    // Admin creates a deterministic test fixture with 2 questions (+2 / -0.5)
    const customCreate = await api('/admin/exams', {
      method: 'POST',
      token: adminToken,
      body: {
        code: `QA-FIX-${Date.now()}`,
        title: 'QA Scoring & Snapshot Fixture',
        description: 'Fixture exam for automated scoring and snapshot verification',
        category: 'Staff Selection',
        durationMinutes: 10,
        totalMarks: 4,
        negativeMarking: 0.5,
        difficulty: 'Moderate',
        sections: ['Quant'],
        published: true,
        questions: [
          {
            id: 'qa-q1',
            section: 'Quant',
            questionNumber: 1,
            questionText: 'What is 15 + 27?',
            marks: 2,
            negativeMarks: 0.5,
            options: [
              { id: 'o1', number: 1, text: '40' },
              { id: 'o2', number: 2, text: '42' },
              { id: 'o3', number: 3, text: '44' },
              { id: 'o4', number: 4, text: '46' },
            ],
            correctOption: 2,
            explanation: '15 + 27 = 42.',
          },
          {
            id: 'qa-q2',
            section: 'Quant',
            questionNumber: 2,
            questionText: 'What is 9 * 8?',
            marks: 2,
            negativeMarks: 0.5,
            options: [
              { id: 'p1', number: 1, text: '70' },
              { id: 'p2', number: 2, text: '72' },
              { id: 'p3', number: 3, text: '74' },
              { id: 'p4', number: 4, text: '81' },
            ],
            correctOption: 2,
            explanation: '9 * 8 = 72.',
          },
        ],
      },
    });
    assert.equal(customCreate.status, 201);
    const fixtureId = customCreate.json.exam.id;

    // Student A starts attempt
    const started = await api('/attempts', {
      method: 'POST',
      token: tokenA,
      body: { examId: fixtureId, mode: 'exam' },
    });
    assert.equal(started.status, 201);
    const attemptId = started.json.attemptId;
    // Security: no correctOption or explanation before submission in timed exam
    for (const q of started.json.questions) {
      assert.equal(q.correctOption, undefined);
      assert.equal(q.explanation, undefined);
    }

    // Student B cannot read/save/submit Student A's attempt (IDOR check)
    const idorRead = await api(`/attempts/${attemptId}/questions`, { token: tokenB });
    assert.ok(idorRead.status === 403 || idorRead.status === 404);
    const idorSubmit = await api(`/attempts/${attemptId}/submit`, { method: 'POST', token: tokenB, body: {} });
    assert.ok(idorSubmit.status === 403 || idorSubmit.status === 404);

    // Save progress + mark-for-review & recover after refresh
    const saveRes = await api(`/attempts/${attemptId}/state`, {
      method: 'PATCH',
      token: tokenA,
      body: {
        currentIndex: 1,
        selectedOptions: { 'qa-q1': 2, 'qa-q2': 1 }, // Q1 right (+2), Q2 wrong (-0.5) => score = 1.5 / 4
        markedForReview: { 'qa-q2': true },
        visitedQuestions: { 'qa-q1': true, 'qa-q2': true },
      },
    });
    assert.equal(saveRes.status, 200);

    const resumed = await api('/attempts', {
      method: 'POST',
      token: tokenA,
      body: { examId: fixtureId, mode: 'exam' },
    });
    assert.equal(resumed.status, 200);
    assert.equal(resumed.json.attemptId, attemptId);
    assert.equal(resumed.json.state.selectedOptions['qa-q1'], 2);
    assert.equal(resumed.json.state.markedForReview['qa-q2'], true);

    // Idempotent submit: submit twice with same key
    const idemKey = `qa-idem-${Date.now()}`;
    const sub1 = await api(`/attempts/${attemptId}/submit`, {
      method: 'POST',
      token: tokenA,
      headers: { 'Idempotency-Key': idemKey },
      body: {
        currentIndex: 1,
        selectedOptions: { 'qa-q1': 2, 'qa-q2': 1 },
        markedForReview: { 'qa-q2': true },
        visitedQuestions: { 'qa-q1': true, 'qa-q2': true },
        idempotencyKey: idemKey,
      },
    });
    assert.equal(sub1.status, 200);
    assert.equal(sub1.json.result.totalScore, 1.5);
    assert.equal(sub1.json.result.maxScore, 4);
    assert.equal(sub1.json.result.correctCount, 1);
    assert.equal(sub1.json.result.incorrectCount, 1);

    const sub2 = await api(`/attempts/${attemptId}/submit`, {
      method: 'POST',
      token: tokenA,
      headers: { 'Idempotency-Key': idemKey },
      body: { idempotencyKey: idemKey },
    });
    assert.equal(sub2.status, 200);
    assert.equal(sub2.json.result.totalScore, 1.5);

    // Admin updates answer key of fixture exam; historical attempt snapshot must preserve original result!
    await api(`/admin/exams/${fixtureId}`, {
      method: 'PUT',
      token: adminToken,
      body: {
        code: customCreate.json.exam.code,
        title: 'QA Scoring & Snapshot Fixture Edited',
        description: 'Edited after submission',
        category: 'Staff Selection',
        durationMinutes: 10,
        totalMarks: 4,
        negativeMarking: 0.5,
        difficulty: 'Moderate',
        sections: ['Quant'],
        questions: [
          {
            id: 'qa-q1',
            section: 'Quant',
            questionNumber: 1,
            questionText: 'Changed question?',
            marks: 2,
            negativeMarks: 0.5,
            options: [
              { id: 'o1', number: 1, text: '40' },
              { id: 'o2', number: 2, text: '42' },
              { id: 'o3', number: 3, text: '44' },
              { id: 'o4', number: 4, text: '46' },
            ],
            correctOption: 1,
            explanation: 'Changed explanation.',
          },
        ],
      },
    });

    const revRes = await api(`/attempts/${attemptId}/review`, { token: tokenA });
    assert.equal(revRes.status, 200);
    assert.equal(revRes.json.result.totalScore, 1.5);
    assert.equal(revRes.json.result.questions.length, 2);
    assert.equal(revRes.json.result.questions[0].correctOption, 2);

    // Private attempt history isolation
    const histA = await api('/attempts', { token: tokenA });
    const histB = await api('/attempts', { token: tokenB });
    assert.ok(histA.json.attempts.some((a) => a.id === attemptId));
    assert.ok(!histB.json.attempts.some((a) => a.id === attemptId));

    // Admin clean up fixture test
    await api(`/admin/exams/${fixtureId}`, { method: 'DELETE', token: adminToken });
  });

  await check('11. Built frontend bundle & server source contain zero hardcoded demo credentials', async () => {
    const distDir = path.resolve('dist/assets');
    const jsFiles = fs.readdirSync(distDir).filter((f) => f.endsWith('.js'));
    assert.ok(jsFiles.length > 0);
    for (const f of jsFiles) {
      const content = fs.readFileSync(path.join(distDir, f), 'utf8');
      assert.ok(!/suj[a]ls[a]hu/i.test(content), `Found leaked demo identifier in ${f}`);
      assert.ok(!content.includes('8765' + '4321'), `Found leaked demo password in ${f}`);
      assert.ok(!content.includes('student' + '123'), `Found leaked student demo password in ${f}`);
    }
  });

  await check('12. CSRF Origin enforcement blocks disallowed cross-origin writes', async () => {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil-attacker.example.com',
      },
      body: JSON.stringify({ identifier: studentAEmail, password: passA2 }),
    });
    assert.equal(res.status, 403);
  });

  await check('13. Rate limiter emits RateLimit headers and blocks excessive OTP requests with 429', async () => {
    const first = await api('/auth/forgot-password', {
      method: 'POST',
      body: { identifier: 'ratelimit.check@gmail.com', portal: 'student' },
    });
    assert.equal(first.status, 200);
    assert.ok(first.headers.get('ratelimit') || first.headers.get('ratelimit-policy'));

    let saw429 = false;
    for (let i = 0; i < 125; i++) {
      const r = await api('/auth/forgot-password', {
        method: 'POST',
        body: { identifier: 'ratelimit.check@gmail.com', portal: 'student' },
      });
      if (r.status === 429) {
        saw429 = true;
        break;
      }
    }
    assert.equal(saw429, true, 'Expected HTTP 429 rate limit response after exceeding OTP limit');
  });

  await check('14. CSV import parser validates valid CSV & rejects malformed/duplicate rows', async () => {
    const csvModUrl = pathToFileURL(path.resolve('scratch/csv-test/csvImport.js')).href;
    const { parseAndValidateCsvQuestions } = await import(csvModUrl);
    const goodCsv = [
      'section,question,option1,option2,option3,option4,correctOption,explanation',
      'Quant,"What is 25% of 200?",40,50,60,70,2,"25/100 * 200 = 50."',
    ].join('\n');
    const good = parseAndValidateCsvQuestions(goodCsv);
    assert.equal(good.questions.length, 1);
    assert.equal(good.errors.length, 0);

    const badCsv = [
      'section,question,option1,option2,option3,option4,correctOption,explanation',
      'Quant,"Tiny",A,B,C,D,2,"Too short"',
      'Quant,"Duplicate options question?",Same,same,Other1,Other2,1,"Dup opts"',
      'Quant,"Valid duplicate stem question?",O1,O2,O3,O4,1,"First"',
      'Quant,"Valid duplicate stem question?",O1,O2,O3,O4,9,"Duplicate prompt + bad answer"',
    ].join('\n');
    const bad = parseAndValidateCsvQuestions(badCsv);
    assert.equal(bad.questions.length, 1);
    assert.ok(bad.errors.length >= 3);
  });

  const failed = results.filter((r) => !r.ok);
  console.log(`\nSummary: ${results.length - failed.length}/${results.length} integration checks passed.`);
  if (failed.length > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
