# CodeBench Architecture

CodeBench is a **feature-first Clean Architecture browser application** running locally via Vite/React, IndexedDB, and `localStorage` with zero predefined assessment packages and zero external backend dependencies.

## 1. Repository Structure

```text
src/
  app/
    App.tsx                  # Root portal router (Home, Practice, Pre-Assessment, Workspace, Recruiter)
    config/assessmentConfigs.ts # Empty by policy; assessments are authored by recruiters
  core/
    api/platformContracts.ts # Assessment, Question, EvaluationCriterion, Submission & Evidence contracts
    types/common.ts
    utils/id.ts
  features/
    practice/                # ~3-5 min unrestricted PracticePortal & scenarios
    assessment/              # PreAssessmentFlow, AssessmentWorkspace, useAssessmentStore, IndexedDB repository
    monitoring/              # MonitoringPolicy, useAssessmentMonitor, MonitoringStatusBadge, SessionTerminatedScreen
    code-editor/             # EditorSessionManager, QuestionClipboardManager, MonacoCodeEditor
    question-authoring/      # validateAuthoringQuestion (field + summary checks) & QuestionAuthoringPanel
    recruiter-dashboard/     # Local RecruiterDashboard, manual Assessment Builder, evaluationService
    questions/               # Empty QUESTION_REGISTRY, QuestionNavigator, QuestionPromptPanel
    timer/                   # Authoritative deadline calculation & warning rules
    diagnostics/             # AST import analysis, TypeScript diagnostics, ESLint, Prettier
    code-execution/          # Sandpack adapter (react-native -> react-native-web)
    unit-testing/            # In-browser TypeScript-transpiled unit test runner
    submissions/             # CandidateConfirmationScreen (score-free)
  infrastructure/
    api/platformClient.ts    # Empty-initial local browser store (immutable versions, snapshots & evaluations)
```

## 2. Dependency Direction & Data Ownership

1. **Domain (`features/*/domain/`)**: Pure business rules (`evaluateMonitoringPolicy`, `QuestionClipboardManager`, `validateAuthoringQuestion`, `evaluationService`, `timerRules`, lifecycle services) free of React, Zustand, Monaco, Sandpack, or storage imports.
2. **Application (`features/*/application/`)**: Coordinates domain logic, persistence repositories, and browser monitoring hooks (`useAssessmentStore`, `useAssessmentMonitor`).
3. **Infrastructure (`infrastructure/`, `features/*/infrastructure/`)**: Browser adapters implementing persistence (`IndexedDbAssessmentRepository`, `PlatformClient` over `localStorage`), Monaco language services, AST import analysis, browser ESLint, Prettier, Sandpack preview, and the in-browser test runner.
4. **Presentation (`features/*/presentation/`)**: Accessible React components dispatching user intents.
