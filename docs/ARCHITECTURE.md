# CodeBench Architecture

CodeBench is a **route-driven, feature-first Clean Architecture browser application** running locally via Vite/React, React Router, IndexedDB, and `localStorage` with zero predefined assessment packages and zero external backend dependencies.

## 1. Repository Structure

```text
public/
  404.html                   # GitHub Pages SPA path restoration redirect (/tech-assess/ subpath)
src/
  app/
    App.tsx                  # Root BrowserRouter (basename="/tech-assess") & shared preference state
    router/AppRoutes.tsx     # Single centralized route tree (/, /practice, /assessment, /recruiter/*)
    layouts/RecruiterLayout.tsx # Recruiter shell: persistent DashboardSidebar, mobile drawer, breadcrumbs & Outlet
    config/assessmentConfigs.ts # Empty by policy; assessments are authored by recruiters
  core/
    api/platformContracts.ts # Assessment, Question, EvaluationCriterion, Submission & Evidence contracts
    types/common.ts
    utils/id.ts
  shared/
    components/              # Reusable UI primitives (PageHeader, PortalCard, DashboardSidebar, EmptyState, LoadingState, ErrorState, SaveStatus, ConfirmationDialog)
    services/preferencesStorage.ts
  features/
    practice/                # Guided 5-step "Create a Greeting Component" PracticePortal & scenarios
    assessment/              # PreAssessmentFlow, AssessmentStartScreen, AssessmentWorkspace, useAssessmentStore, IndexedDB repository
    monitoring/              # MonitoringPolicy, useAssessmentMonitor, MonitoringStatusBadge, SessionTerminatedScreen
    code-editor/             # EditorSessionManager, QuestionClipboardManager, MonacoCodeEditor (reused by Practice & Assessment)
    question-authoring/      # validateAuthoringQuestion (field + summary checks) & QuestionAuthoringPanel
    recruiter-dashboard/     # Route-aware RecruiterDashboard, manual Assessment Builder, evaluationService
    questions/               # Empty QUESTION_REGISTRY, QuestionNavigator, QuestionPromptPanel
    timer/                   # Authoritative deadline calculation & warning rules
    diagnostics/             # AST import analysis, TypeScript diagnostics, ESLint, Prettier
    code-execution/          # Sandpack adapter (react-native -> react-native-web)
    unit-testing/            # In-browser TypeScript-transpiled unit test runner (with React Native/JSX test shims)
    submissions/             # CandidateConfirmationScreen (score-free)
  infrastructure/
    api/platformClient.ts    # Empty-initial local browser store (immutable versions, snapshots & evaluations)
```

## 2. Routing & Portal Separation

- **Landing (`/tech-assess/`)**: Role-separated entry cards linking cleanly to Practice, Candidate Assessment, and Recruiter Console.
- **Practice (`/tech-assess/practice`)**: Self-contained Practice header + guided 5-step stepper + reused `MonacoCodeEditor`, `ExecutionOutputPanel`, and `TestRunnerPanel`.
- **Candidate Assessment (`/tech-assess/assessment`)**: Zero recruiter chrome or navigation; locked inside setup gates and distraction-free timed workspace.
- **Recruiter Console (`/tech-assess/recruiter/*`)**: Nested routes (`/recruiter`, `/recruiter/questions`, `/recruiter/questions/new`, `/recruiter/assessments`, `/recruiter/assessments/new`, `/recruiter/candidates`, `/recruiter/results`) rendered inside `RecruiterLayout`.

## 3. Dependency Direction & Data Ownership

1. **Domain (`features/*/domain/`)**: Pure business rules (`evaluateMonitoringPolicy`, `QuestionClipboardManager`, `validateAuthoringQuestion`, `evaluationService`, `timerRules`, lifecycle services) free of React, React Router, Zustand, Monaco, Sandpack, or storage imports.
2. **Application (`features/*/application/`)**: Coordinates domain logic, persistence repositories, and browser monitoring hooks (`useAssessmentStore`, `useAssessmentMonitor`).
3. **Infrastructure (`infrastructure/`, `features/*/infrastructure/`)**: Browser adapters implementing persistence (`IndexedDbAssessmentRepository`, `PlatformClient` over `localStorage`), Monaco language services, AST import analysis, browser ESLint, Prettier, Sandpack preview, and the in-browser test runner.
4. **Presentation (`features/*/presentation/`, `shared/components/`)**: Accessible React components dispatching user intents.
