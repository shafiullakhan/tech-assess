# CodeBench — Recruiter-Authored Coding Assessment & Practice Platform

CodeBench is a **100% browser-local** React and React Native coding assessment and practice platform built around **recruiter-authored assessments** and **candidate-code-driven evaluation**. Zero predefined assessment packages or sample question collections are shipped.

## Product Portals

1. **Practice Portal (`PracticePortal`)**
   - Short ~3–5 minute guided environment walkthrough covering code editing, output preview, inline error indicators, step navigation, timer awareness, and completion.
   - Unrestricted editing and clipboard usage; never monitored, scored, or persisted to recruiter records.
   - Displays a clear notice that real assessments enforce stricter controls.
2. **Candidate Assessment Portal (`PreAssessmentFlow` + `AssessmentWorkspace`)**
   - Pre-assessment flow: Published Assessment selection -> Monitoring Rules & Privacy Disclosure acknowledgement -> Browser Check -> user-gesture Fullscreen gate before timer start. Displays a clean empty state when no published assessments exist yet.
   - Independent per-question files/diagnostics/tests, deadline timer (`deadlineAt`), IndexedDB autosave & session recovery, visible monitoring badge, question-scoped internal clipboard isolation, and score-free submission confirmation (`CandidateConfirmationScreen`) storing an immutable submission snapshot.
3. **Recruiter Dashboard (`RecruiterDashboard` + `QuestionAuthoringPanel`)**
   - Starts completely empty for new accounts with clear **Create Question** and **Create Assessment** actions.
   - **Manual Question Bank**: Supports **Write from Scratch** and **Copy & Paste Existing Content** only (no preloaded libraries, templates, or auto-generation), custom weighted evaluation rubrics totaling `100%`, field-level + summary validation before publishing, candidate preview, and immutable question versions (`v1` -> `v2`).
   - **Manual Assessment Builder**: Recruiters explicitly pick, order, weight, and confirm questions to publish immutable assessment versions (`v1` -> `v2`), manage Draft/Published/Paused/Archived states, and create local candidate invitations.
   - **Candidate-Code-Driven Evaluation**: Preserves immutable candidate source snapshots, compiler diagnostics, and test results. Separates objective automated checks (never fabricated when tests were not executed) from human engineering judgement, requiring explicit evidence references per criterion score.

## Technology Stack

- **Frontend**: React 19, TypeScript (strict), Vite, Tailwind CSS, Zustand, IndexedDB (`idb`) + `localStorage`
- **Editor & Browser Runtime**: Monaco Editor (`monaco-editor`, `@monaco-editor/react`), Sandpack (`@codesandbox/sandpack-react`), Prettier, ESLint (`eslint-linter-browserify`)
- **Testing & Deployment**: Vitest, React Testing Library, GitHub Actions, GitHub Pages

## Documentation Index

- [Architecture Overview](docs/ARCHITECTURE.md)
- [Assessment & Portal Flows](docs/ASSESSMENT_FLOW.md)
- [Technical Decisions](docs/DECISIONS.md)
- [Browser Integrity & Boundaries](docs/SECURITY.md)
- [Question Authoring & Versioning](docs/QUESTION_AUTHORING.md)
- [Static Deployment Guide](docs/DEPLOYMENT.md)
- [Contributing Guide](CONTRIBUTING.md)

## Quick Start

```bash
npm install
npm run dev
```

## Testing & Quality Gates

```bash
npm run check:hygiene # Tracked-file hygiene scan
npm run check:docs    # Required documentation check
npm run lint          # TypeScript strict check (src/, tests/)
npm run lint:eslint   # ESLint static verification
npm run format:check  # Prettier formatting check
npm test              # Vitest + React Testing Library test suite
npm run build         # Production static build (tsc -b && vite build)
```

## Known Scope & Limitations

- **Local-only runtime**: CodeBench currently runs completely inside the browser (`IndexedDB` + `localStorage`) with no remote backend server, authentication, remote database storage, or server-side container execution.
- **Browser-only React Native preview**: Native hardware/OS modules (`Camera`, `Biometrics`, `Bluetooth`, native `SQLite`) cannot execute inside Sandpack (`react-native-web`).
- **Browser monitoring boundaries**: Fullscreen, tab visibility, and clipboard capture controls enforce workflow discipline in the browser tab but cannot block OS-level shortcuts, external monitors, or external devices.
