# CodeBench Browser Integrity & Boundaries

CodeBench implements client-side workflow discipline and portal isolation locally inside the browser.

## 1. Monitoring & Pre-Assessment Disclosure

- **Explicit Disclosure (`/tech-assess/assessment` via `PreAssessmentFlow.tsx`)**: Candidates must review and acknowledge what browser events are observed before the timer starts.
- **Fullscreen Gate (`useAssessmentMonitor.ts`)**: Strict assessments verify `requestFullscreen()` via direct user gesture (`fullscreenVerifiedAt`).
- **Observed Browser Signals (`monitoringPolicy.ts`)**:
  - `fullscreen-exit` (`fullscreenchange`)
  - `tab-switch` / `page-hidden` (`visibilitychange`)
  - `window-blur` beyond configurable `blurGraceMs` (`blur` / `focus`)
  - `navigation-attempt` / `page-close` / `page-reload` (`beforeunload`, `popstate`, `pagehide`)
- **Strict Policy Behavior**: Under `DEFAULT_STRICT_MONITORING_POLICY`, critical exits immediately mark the local session `invalidated`, transition to `SessionTerminatedScreen`, and block submission.

## 2. Question-Scoped Clipboard Controls

- **Internal Clipboard Isolation (`clipboardGuard.ts`, `MonacoCodeEditor.tsx`)**:
  - Under `strict-question-scoped`, capture-phase `copy`, `cut`, `paste`, and `drop` handlers keep copied code inside an in-memory buffer scoped to the active `questionId`.
  - Switching questions calls `QuestionClipboardManager.onQuestionSwitch()`, clearing the active buffer and blocking cross-question pastes.
- **Practice Mode Exemption**: `/tech-assess/practice` (`PracticePortal`) leaves editing and clipboard usage completely unrestricted and never emits monitoring records.

## 3. Honest Scope & Local-Only Boundaries

1. **No Server Authentication or Remote Enforcement**: All routes, candidate submissions, monitoring logs, and recruiter evaluations run in browser memory, IndexedDB, and `localStorage` on the local machine. Navigating manually to `/tech-assess/recruiter` is separated in UI navigation from candidate routes, not protected by server-side RBAC.
2. **Browser vs. OS Capabilities**: Browser APIs cannot prevent external monitors, secondary devices, OS-wide screen capture, or browser developer tools.
3. **Browser-Only Execution**: Code execution runs in-browser via Sandpack and a TypeScript-transpiled test runner rather than isolated server containers.
