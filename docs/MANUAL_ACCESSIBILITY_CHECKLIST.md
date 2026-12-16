# Accessibility & Assistive Technology Checklist (WCAG 2.2 AA Target)

> **Honest Scope Statement:** WCAG conformance is an engineering target verified through automated token/contrast checks, structural/semantic checks, and code-level controls. Formal third-party certification and live screen-reader sessions on physical NVDA/JAWS workstations are **not** claimed until executed by a human tester outside the restricted sandbox.

## 1. Automated Verification Completed in This Workspace

- **Theme Contrast Math (`node scripts/qa-a11y-static.mjs`):** Verified CSS variable pairs against WCAG 2.2 AA (`>= 4.5:1` text, `>= 3:1` UI/controls):
  - `insight-light`: Primary text on background `17.06:1`, primary text on surface `17.85:1`, secondary text `10.35:1`, primary button text `10.36:1`.
  - `low-glare`: Primary text on background `12.98:1`, primary text on surface `14.12:1`, secondary text `8.89:1`, primary button text `6.05:1`.
  - `dark`: Primary text on background `16.92:1`, primary text on surface `15.38:1`, secondary text `6.67:1`, primary button text `7.36:1`.
  - `high-contrast`: Primary text on background `17.48:1`, primary text on surface `16.48:1`, secondary text `14.49:1`, primary button text `17.48:1`.
- **Preference & Typography DOM Hooks (`theme.css` + `usePreferencesStore.ts` + `A11ySettingsModal.tsx`):**
  - `data-line-height` (`normal`, `relaxed`, `loose`), `data-letter-spacing` (`normal`, `wide`, `wider`), `font-accessible` dyslexia spacing, `--font-scale` up to `200%`, `data-reduced-motion`, and `data-focus-highlight`.
- **Voice Safety Guards (`voiceCommandProcessor.ts`, `geminiVoiceService.ts`):**
  - Option selection via voice now asks for explicit two-step confirmation (or explicit `"Confirm option X"`) before mutating `selectedOptions`, preventing misheard speech from silently recording an answer.
  - Voice submission never triggers `submitExam()` directly without opening `SubmitConfirmModal` first and receiving explicit confirmation.
- **Accessible Charts & Diagrams:**
  - All Data Interpretation questions in the 30 seeded exams include structured `diagramDescription` / `chartSummary` equivalents alongside visual rendering.

## 2. Manual QA Checklist (To Complete on Target Host / Browsers)

Run the live headless E2E & `axe-core` suite on a non-sandboxed workstation or CI runner (Edge/Chrome child processes time out inside the restricted Windows AppContainer sandbox):

```bash
# Terminal 1: MongoDB + API server on port 4099
# Terminal 2:
node --experimental-websocket scripts/qa-browser-a11y.mjs
```

Manual checks with NVDA (Windows) / VoiceOver (macOS) + keyboard-only:

- [ ] **Keyboard-Only Registration & Login:** Tab through Registration (`Name`, `Email`, `Send OTP`, `Verify`, `Roll Number`, `Password`, submit) and Profile Edit without trapping focus.
- [ ] **Keyboard-Only Exam Execution:** Start exam (`Enter`), move between options (`ArrowUp`/`ArrowDown` or `1`–`4`), toggle Mark for Review (`M`), open Question Palette (`P`), verify palette state labels are readable text (not color only), submit via `SubmitConfirmModal`, and dismiss with `Escape`.
- [ ] **Screen-Reader Announcements (NVDA):** Confirm `aria-live` announces question switches, autosave status changes (`Saving...`, `Saved`, `Save Failed` + Retry), timer warnings, and submission confirmation cleanly without overlapping chatter.
- [ ] **200% Browser Zoom & Reflow:** Inspect Landing, Catalog filters, My Profile, Exam Screen, and Diagnostic Report at 200% browser zoom and 375px mobile width for zero clipped controls or horizontal scroll.
- [ ] **Bilingual TTS Consistency:** Switch preferred language between English (`en`) and Hindi (`hi`) in My Profile / Voice controls and verify TTS voice output matches selected language cleanly.
