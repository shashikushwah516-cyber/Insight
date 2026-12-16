/**
 * Seeds admin (when configured), optional demo students (when SEED_STUDENT_PASSWORD
 * is provided), and the Insight exam catalog.
 *
 * Run with: npm run db:seed
 *
 * Idempotent: re-running updates the seeded catalog records without duplicating
 * them, and never touches student attempts.
 */
import { connectDb, disconnectDb } from './db.js';
import { Exam, User } from './models/index.js';
import { hashPassword } from './services/auth.service.js';
import { CATALOG_SEED } from './catalogSeed.js';

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? 'admin@insight.edu';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD;
const ADMIN_USERNAME = process.env.SEED_ADMIN_USERNAME ?? 'Insight-Admin';
const STUDENT_PASSWORD = process.env.SEED_STUDENT_PASSWORD;

async function main(): Promise<void> {
  await connectDb();
  console.log('Seeding Insight database...\n');

  // ── Admin ──────────────────────────────────────────────────────────
  if (ADMIN_PASSWORD && ADMIN_PASSWORD.length >= 8) {
    const adminHash = await hashPassword(ADMIN_PASSWORD);
    await User.findOneAndUpdate(
      { username: ADMIN_USERNAME.toLowerCase() },
      {
        $set: {
          name: 'Insight Administrator',
          rollNumber: 'ADMIN-001',
          email: ADMIN_EMAIL,
          emailVerified: true,
          username: ADMIN_USERNAME.toLowerCase(),
          passwordHash: adminHash,
          role: 'ADMIN',
          status: 'active',
        },
      },
      { upsert: true, new: true }
    ).exec();
    console.log(`  admin      ${ADMIN_EMAIL} (username: ${ADMIN_USERNAME.toLowerCase()})`);
  } else {
    console.log('  admin      [Skipped - Set SEED_ADMIN_PASSWORD or ADMIN_PASSWORD (>= 8 chars) to seed admin]');
  }

  // ── Optional Demo Students ─────────────────────────────────────────
  if (STUDENT_PASSWORD && STUDENT_PASSWORD.length >= 8) {
    const students = [
      { name: 'Rohit Sharma', email: 'rohit.sharma.insight@gmail.com', rollNumber: 'IN-101', pref: 'Screen Reader' },
      { name: 'Ananya Verma', email: 'ananya.verma.insight@gmail.com', rollNumber: 'IN-102', pref: 'High Contrast' },
      { name: 'Vikram Singh', email: 'vikram.singh.insight@gmail.com', rollNumber: 'IN-103', pref: 'Low Vision' },
    ];

    const studentHash = await hashPassword(STUDENT_PASSWORD);
    for (const s of students) {
      await User.findOneAndUpdate(
        { email: s.email },
        {
          $set: {
            name: s.name,
            rollNumber: s.rollNumber,
            accessibilityPreference: s.pref,
            passwordHash: studentHash,
            emailVerified: true,
            isGoogleAuthenticated: true,
            role: 'STUDENT',
            status: 'active',
          },
        },
        { upsert: true }
      ).exec();
      console.log(`  student    ${s.email} (${s.rollNumber})`);
    }
  } else {
    console.log('  students   [Skipped - Set SEED_STUDENT_PASSWORD (>= 8 chars) to seed demo students]');
  }

  // ── Exam catalog ───────────────────────────────────────────────────
  let examCount = 0;
  let questionCount = 0;

  for (const exam of CATALOG_SEED) {
    await Exam.findOneAndUpdate(
      { code: exam.code },
      { $set: { ...exam } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).exec();
    examCount++;
    questionCount += exam.questions.length;
  }

  console.log(`\n  catalog    ${examCount} exams, ${questionCount} questions`);
  for (const exam of CATALOG_SEED) {
    console.log(
      `    ${exam.code.padEnd(20)} ${String(exam.questions.length).padStart(3)} questions  ${
        exam.negativeMarking > 0 ? `-${exam.negativeMarking} per wrong` : 'no negative marking'
      }`
    );
  }

  console.log('\nDone.\n');
  await disconnectDb();
}

main().catch(async (err) => {
  console.error('\nSeed failed:', err);
  await disconnectDb();
  process.exit(1);
});
