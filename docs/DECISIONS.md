# Technical & Architectural Decisions

## 1. Local-Only Browser Execution & Persistence

- **Decision**: Run all assessment workflows, practice onboarding, authoring, monitoring state, and code execution locally inside the browser using IndexedDB (`idb`), `localStorage` (`PlatformClient`), Sandpack (`react-native-web`), and the in-browser TypeScript unit test runner.
- **Rationale**: Keeps the application zero-setup and deployable directly on static GitHub Pages without external backend hosting, auth infrastructure, databases, or server-side execution containers.

## 2. Absolute `deadlineAt` Timestamp Timer

- **Decision**: Compute remaining assessment time dynamically from `deadlineAt - Date.now()`.
- **Rationale**: Avoids counter drift when tabs sleep or throttle and preserves deadline continuity across question switches and browser reloads.

## 3. Browser ESLint via Line-Preserving TypeScript Syntax Erasure

- **Decision**: Pair `eslint-linter-browserify` with AST-guided TypeScript type erasure (`stripTypeScriptSyntaxPreservingLines`) instead of bundling Node-targeted `@typescript-eslint/parser`.
- **Rationale**: Eliminates Node built-in polyfill failures in Vite browser bundles while preserving exact diagnostic line and column coordinates.

## 4. Transparent `'react-native'` -> `'react-native-web'` Mapping

- **Decision**: Keep authentic `'react-native'` imports in Monaco editor documents and rewrite imports to `'react-native-web'` strictly inside `prepareSandpackFiles`.
- **Rationale**: Candidates write idiomatic React Native TypeScript code with `.d.ts` IntelliSense while enjoying live browser previews for supported primitives.

## 5. Immutable Question Versioning & Minimal Starter Policy

- **Decision**: Published questions set `isImmutable = true`; subsequent edits increment the version (`v2`, `v3`) rather than overwriting published state, while Part 2 coding tasks ship minimal function skeletons only.
- **Rationale**: Preserves historical integrity across authored versions and ensures candidates implement business logic themselves.
