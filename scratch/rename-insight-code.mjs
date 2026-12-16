import fs from 'node:fs';
import path from 'node:path';

function walk(dir, results = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git' || entry.name === 'scratch') {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, results);
    } else if (/\.(ts|tsx|js|mjs|json|md|ps1)$/i.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

const files = [
  ...walk(path.resolve('src')),
  ...walk(path.resolve('server/src')),
  ...walk(path.resolve('docs')),
  ...walk(path.resolve('scripts')),
  ...walk(path.resolve('test-fixtures')),
  path.resolve('public/sw.js'),
  path.resolve('README.md'),
  path.resolve('server/README.md'),
  path.resolve('CHANGELOG.md'),
];

let changedCount = 0;

for (const filePath of files) {
  if (!fs.existsSync(filePath)) continue;
  let orig = fs.readFileSync(filePath, 'utf8');
  let next = orig;

  // Replace identifiers, storage keys, custom events, window globals, emails, logs, and brand names
  // Preserve deployed hostname dristix.onrender.com if present in fallback URLs.
  next = next
    .replace(/__DRISTIX_A11Y_DEBUG__/g, '__INSIGHT_A11Y_DEBUG__')
    .replace(/__dristix_exam_store/g, '__insight_exam_store')
    .replace(/_dristixActiveUtterance/g, '_insightActiveUtterance')
    .replace(/\[dristix\]/g, '[insight]')
    .replace(/dristix:/g, 'insight:')
    .replace(/dristix-/g, 'insight-')
    .replace(/dristix_/g, 'insight_')
    .replace(/@dristix\./g, '@insight.')
    .replace(/DristiX/g, 'Insight')
    .replace(/Dristix/g, 'Insight')
    .replace(/dristix\.vercel\.app/g, 'insight-platform.vercel.app');

  if (next !== orig) {
    fs.writeFileSync(filePath, next, 'utf8');
    changedCount++;
    console.log('Updated:', path.relative(process.cwd(), filePath));
  }
}

console.log(`Total files updated by script: ${changedCount}`);
