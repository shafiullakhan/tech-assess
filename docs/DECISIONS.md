# Technical & Architectural Decisions

## 1. Route-Based Portals & GitHub Pages Subpath Routing

- **Decision**: Use a single `BrowserRouter` (`basename="/tech-assess"`) in `src/app/App.tsx` with clean nested routes (`/`, `/practice`, `/assessment`, `/recruiter/*`) and pair it with `public/404.html` + `index.html` history restoration for GitHub Pages subpath hosting.
- **Rationale**: Preserves clean URLs, browser back/forward navigation, and direct route reloads on static GitHub Pages without introducing hash URLs (`/#/`) or a secondary router.

## 2. Local-Only Browser Execution & Persistence

- **Decision**: Run all assessment workflows, practice onboarding, authoring, monitoring state, and code execution locally inside the browser using IndexedDB (`idb`), `localStorage` (`PlatformClient`), Sandpack (`react-native-web`), and the in-browser TypeScript unit test runner.
- **Rationale**: Keeps the application zero-setup and deployable directly on static GitHub Pages without external backend hosting, auth infrastructure, databases, or server-side execution containers.

## 3. Absolute `deadlineAt` Timestamp Timer

- **Decision**: Compute remaining assessment time dynamically from `deadlineAt - Date.now()`.
- **Rationale**: Avoids counter drift when tabs sleep or throttle and preserves deadline continuity across question switches and browser reloads.

## 4. Browser ESLint via Line-Preserving TypeScript Syntax Erasure & Virtual Test Shims

- **Decision**: Pair `eslint-linter-browserify` with AST-guided TypeScript type erasure (`stripTypeScriptSyntaxPreservingLines`) instead of bundling Node-targeted `@typescript-eslint/parser`, and provide lightweight virtual CommonJS shims for `react`, `react/jsx-runtime`, and `react-native` inside `browserTestRunner.ts`.
- **Rationale**: Eliminates Node built-in polyfill failures in Vite browser bundles, preserves exact diagnostic line and column coordinates, and allows component unit tests (such as Practice `App.test.tsx`) to inspect JSX trees directly in the browser.

## 5. Transparent `'react-native'` -> `'react-native-web'` Mapping

- **Decision**: Keep authentic `'react-native'` imports in Monaco editor documents and rewrite imports to `'react-native-web'` strictly inside `prepareSandpackFiles`.
- **Rationale**: Candidates write idiomatic React Native TypeScript code with `.d.ts` IntelliSense while enjoying live browser previews for supported primitives.

## 6. Immutable Question & Assessment Versioning & Minimal Starter Policy

- **Decision**: Published questions and assessments set `isImmutable = true`; subsequent edits increment the version (`v2`, `v3`) rather than overwriting published state, while Part 2 coding tasks ship minimal function skeletons only.
- **Rationale**: Preserves historical integrity across authored versions and ensures candidates implement business logic themselves.
