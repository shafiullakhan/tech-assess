# CodeBench — Recruiter-Authored Coding Assessment & Practice Platform

CodeBench is a **100% browser-local**, route-driven React and React Native coding assessment and practice platform built around **recruiter-authored assessments** and **candidate-code-driven evaluation**. Zero predefined assessment packages or sample question collections are shipped.

## Application Routes (`/tech-assess/`)

CodeBench uses React Router (`BrowserRouter` with `basename="/tech-assess"`) paired with a `404.html` GitHub Pages SPA fallback so clean URLs, bookmarks, and browser refreshes work across all routes:

| Route | Portal / View |
|---|---|
| `/tech-assess/` | Main portal landing page (`AssessmentStartScreen`) |
| `/tech-assess/practice` | Guided 5-step Practice Tutorial (`PracticePortal`) |
| `/tech-assess/assessment` | Candidate Pre-Assessment Gate & Workspace (`PreAssessmentFlow` / `AssessmentWorkspace`) |
| `/tech-assess/recruiter` | Recruiter Dashboard overview (`RecruiterLayout` + `RecruiterDashboard`) |
| `/tech-assess/recruiter/questions` | Question Bank (`QuestionAuthoringPanel`) |
| `/tech-assess/recruiter/questions/new` | Create Question (`QuestionAuthoringPanel` in new draft mode) |
| `/tech-assess/recruiter/assessments` | Assessment Management |
| `/tech-assess/recruiter/assessments/new` | Create Assessment builder |
| `/tech-assess/recruiter/candidates` | Candidate Session Management |
| `/tech-assess/recruiter/results` | Candidate Evaluation & Results (supports `?session=<id>` deep-linking) |

## Product Portals & Distinct Layouts

1. **Main Portal Landing Page (`/tech-assess/`)**
   - Role-separated `PortalCard` entry points for **Practice Portal**, **Candidate Assessment**, and **Recruiter Console**, plus quick access links (`Continue Assessment`, `Question Bank`, `Create Assessment`, `Evaluate Results`) and theme toggling.
2. **Guided Practice Portal (`/tech-assess/practice`)**
   - Short ~3–5 minute 5-step guided onboarding tutorial centered on **Create a Greeting Component** (`Greeting({ name }: GreetingProps)` in React Native + TypeScript):
     1. Read the Problem
     2. Edit the Starter Code
     3. Run Code & Observe Output
     4. Run Unit Tests & Fix Mistakes
     5. Submit Practice Session
   - Includes **Skip Tutorial**, **Run Code**, **Run Tests** (powered by the in-browser test runner with virtual React Native/JSX test shims), **Reset Code**, **Submit Practice**, **Restart Practice**, and **Exit Practice**.
   - Unrestricted editing and clipboard usage; never monitored, scored, or persisted to recruiter records, with explicit disclosure that real assessments enforce stricter rules.
3. **Candidate Assessment Portal (`/tech-assess/assessment`)**
   - Clean, distraction-free flow with **no recruiter navigation**: Published Assessment selection (or explicit empty state when none are published) -> Monitoring Rules & Privacy Disclosure -> Browser Check -> user-gesture Fullscreen gate before timer start.
   - Independent per-question files/diagnostics/tests, `deadlineAt`-backed timer, IndexedDB autosave & `SaveStatus`, visible monitoring badge, question-scoped internal clipboard isolation, and score-free submission confirmation (`CandidateConfirmationScreen`).
4. **Recruiter Console (`/tech-assess/recruiter/*`)**
   - Persistent `DashboardSidebar` navigation, responsive mobile drawer, breadcrumbs, `PageHeader`, `EmptyState` / `LoadingState` / `ErrorState` views, and explicit `ConfirmationDialog` before publishing immutable assessments.
   - **Manual Question Bank**: Supports **Write from Scratch** and **Copy & Paste Existing Content** only (with validation rejecting empty or unmappable paste content rather than silently discarding data), custom weighted evaluation rubrics totaling `100%`, field-level + summary validation before publishing, candidate preview, and immutable question versions (`v1` -> `v2`).
   - **Manual Assessment Builder**: Recruiters pick, order, weight, review derived total score, confirm in a pre-publish summary dialog, and publish immutable assessment versions (`v1` -> `v2`), manage Draft/Published/Paused/Archived states, and create local candidate invitations.
   - **Candidate-Code-Driven Evaluation**: Preserves immutable candidate source snapshots, compiler diagnostics, and test results. Separates objective automated checks (never fabricated when tests were not executed) from human engineering judgement requiring explicit evidence references per criterion score.

## Technology Stack

- **Frontend**: React 19, TypeScript (strict), React Router (`react-router-dom`), Vite, Tailwind CSS, Zustand, IndexedDB (`idb`) + `localStorage`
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
