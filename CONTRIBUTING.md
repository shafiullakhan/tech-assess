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
- **Clean Architecture Boundaries**:
  - Keep `domain/` modules pure TypeScript with zero React, Zustand, Monaco, Sandpack, or browser storage imports.
  - Keep starter code for scored Part 2 assessment questions strictly minimal skeletons (no pre-solved business logic).
- **Naming**:
  - `PascalCase` for React components, interfaces, and types.
  - `camelCase` for functions, hooks, variables, and React state setters (`[value, setValue]`).
  - Feature folders follow `domain/`, `application/`, `infrastructure/`, `presentation/`.
- **JSDoc & Comments**: Document exported interfaces, policy rules, use cases, and non-obvious timer or editor invariants.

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
