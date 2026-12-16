import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

function hexToRgb(hex) {
  const clean = hex.replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function relLuminance({ r, g, b }) {
  const linear = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrastRatio(hex1, hex2) {
  const l1 = relLuminance(hexToRgb(hex1));
  const l2 = relLuminance(hexToRgb(hex2));
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const themeCss = fs.readFileSync(path.resolve('src/styles/theme.css'), 'utf8');

function extractBlockTokens(selectorFragment) {
  const idx = themeCss.indexOf(selectorFragment);
  assert.ok(idx >= 0, `Could not find selector ${selectorFragment} in theme.css`);
  const braceStart = themeCss.indexOf('{', idx);
  const braceEnd = themeCss.indexOf('}', braceStart);
  const block = themeCss.slice(braceStart + 1, braceEnd);
  const tokens = {};
  for (const match of block.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    tokens[match[1]] = match[2].trim();
  }
  return tokens;
}

const checks = [
  { name: 'arctic-blue', selector: '[data-theme="arctic-blue"]' },
  { name: 'sage-green', selector: '[data-theme="sage-green"]' },
  { name: 'lavender-calm', selector: '[data-theme="lavender-calm"]' },
  { name: 'midnight-navy', selector: '[data-theme="midnight-navy"]' },
  { name: 'insight-light (admin)', selector: '[data-theme="insight-light"]' },
  { name: 'dark (admin)', selector: '[data-theme="dark"]' },
];

for (const theme of checks) {
  const t = extractBlockTokens(theme.selector);
  const textOnBg = contrastRatio(t['--text-primary'], t['--bg-page']);
  const textOnSurface = contrastRatio(t['--text-primary'], t['--bg-surface']);
  const secOnSurface = contrastRatio(t['--text-secondary'], t['--bg-surface']);
  const btnTextOnPrimary = contrastRatio(t['--primary-text'], t['--primary']);

  console.log(
    `THEME [${theme.name}]: text/bg=${textOnBg.toFixed(2)}:1, text/surface=${textOnSurface.toFixed(2)}:1, secondary/surface=${secOnSurface.toFixed(2)}:1, btnText/primary=${btnTextOnPrimary.toFixed(2)}:1`
  );
  assert.ok(textOnBg >= 7.0, `${theme.name} --text-primary vs --bg-page below 7:1`);
  assert.ok(textOnSurface >= 7.0, `${theme.name} --text-primary vs --bg-surface below 7:1`);
  assert.ok(secOnSurface >= 4.5, `${theme.name} --text-secondary vs --bg-surface below WCAG AA 4.5:1`);
  assert.ok(btnTextOnPrimary >= 4.5, `${theme.name} --primary-text vs --primary below WCAG AA 4.5:1`);
}

// Verify typography / motion / focus CSS hooks exist in theme.css
for (const hook of [
  'data-line-height="relaxed"',
  'data-line-height="loose"',
  'data-letter-spacing="wide"',
  'data-letter-spacing="wider"',
  'data-reduced-motion="true"',
  'data-focus-highlight="true"',
]) {
  assert.ok(themeCss.includes(hook), `Missing accessibility CSS hook: ${hook}`);
}

// Verify semantic HTML / ARIA / live region hooks across core student UI views
const requiredPatterns = [
  ['src/components/exam/ExamScreen.tsx', /<main\b/],
  ['src/components/exam/ExamScreen.tsx', /aria-live="polite"/],
  ['src/components/profile/StudentProfileView.tsx', /htmlFor="profile-language"/],
  ['src/components/profile/StudentProfileView.tsx', /role="status"|aria-live="polite"/],
  ['src/components/a11y/A11ySettingsModal.tsx', /aria-labelledby="a11y-settings-title"/],
  ['src/components/a11y/A11ySettingsModal.tsx', /a11y-line-height/],
  ['src/components/a11y/A11ySettingsModal.tsx', /a11y-letter-spacing/],
  ['src/components/layout/Header.tsx', /role="banner"/],
];

for (const [relPath, regex] of requiredPatterns) {
  const content = fs.readFileSync(path.resolve(relPath), 'utf8');
  assert.ok(regex.test(content), `Expected pattern ${regex} in ${relPath}`);
}

console.log('PASS: All theme WCAG contrast ratios (>=4.5:1 / >=7:1), CSS preference hooks, and semantic UI checks passed.');
