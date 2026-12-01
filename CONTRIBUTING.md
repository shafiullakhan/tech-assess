# Contributing to CodeBench

## Prerequisites

- Node.js 22+
- npm 10+

## Development Setup

```bash
npm install
npm run dev
```

## Coding & Naming Conventions

- **TypeScript**: Strict mode (`strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`). Avoid `any`.
- **Clean Architecture & Routing Boundaries**:
  - Keep `domain/` modules pure TypeScript with zero React, React Router, Zustand, Monaco, Sandpack, or browser storage imports.
  - Keep routing centralized in `src/app/router/AppRoutes.tsx` under a single `BrowserRouter` (`basename="/tech-assess"`).
  - Keep starter code for scored Part 2 assessment questions strictly minimal skeletons (no pre-solved business logic).
- **Reusable Shared UI (`src/shared/components/`)**:
  - Prefer `PageHeader`, `PortalCard`, `EmptyState`, `LoadingState`, `ErrorState`, `SaveStatus`, `ConfirmationDialog`, and `DashboardSidebar` instead of duplicating header, dialog, or state-card markup.
- **Naming**:
  - `PascalCase` for React components, interfaces, and types.
  - `camelCase` for functions, hooks, variables, and React state setters (`[value, setValue]`).
  - Feature folders follow `domain/`, `application/`, `infrastructure/`, `presentation/`.
- **JSDoc & Comments**: Document exported interfaces, policy rules, use cases, and non-obvious timer, router, or editor invariants.

## Quality Gates

Before opening a pull request targeting `main` or `develop`, verify every automated check passes cleanly:

```bash
npm run check:hygiene
npm run check:docs
npm run lint
npm run lint:eslint
npm run format:check
npm test
npm run build
```
