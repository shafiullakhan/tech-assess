# CodeBench Question Authoring & Versioning Guide

Recruiters manage coding and attention-to-detail questions locally inside **Question Bank** (`/tech-assess/recruiter/questions`) and **Create Question** (`/tech-assess/recruiter/questions/new`). No default questions, question templates, or automatic generation workflows are shipped.

## 1. Supported Question Creation Methods

- **Method A — Write from Scratch**: Enter title, description, instructions, expected behavior, technical constraints, explicit question type (`react-component`, `hooks-state`, `api-integration`, `pagination-infinite-scroll`, `list-performance`, `form-validation`, `typescript-modelling`, `component-architecture`, `react-native-web`, `attention-detail`), compatible framework/language, minimal starter code, test specifications, and weighted evaluation rubric criteria totaling `100%`.
- **Method B — Copy & Paste Existing Question**: Paste existing description, instructions, starter code, input/output examples, acceptance criteria, and test specifications into the modal, validate that pasted input contains mappable content (rejecting empty or unmappable input cleanly instead of silently discarding sections), load mapped fields + preserved notes/criteria into the editable draft, and refine before saving.

## 2. Field-Level & Summary Validation

`validateAuthoringQuestion` validates every draft without silently mutating recruiter-authored text and surfaces errors directly beside each field plus in a consolidated Validation Summary before publishing:

- Non-empty unique ID, title (>= 5 chars), description (>= 15 chars), and instructions
- Explicit `questionType` selection (never auto-selected unless chosen)
- Compatible framework/language paired with matching entry file extension (`.ts/.tsx` vs `.js/.jsx`)
- Documented `expectedBehavior`
- Weighted `rubricCriteria` whose weights are positive and sum strictly to `100%` (or summary `evaluationCriteria`)
- Valid positive duration (`suggestedDurationMinutes`) and score weight (`points`)
- Valid starter/test paths, AST syntax verification via TypeScript `createSourceFile`, and browser-supported dependencies

## 3. Immutable Question & Assessment Versioning

Publishing marks a question or assessment version `isImmutable = true` (with assessments additionally requiring confirmation in `ConfirmationDialog` before publishing). Subsequent edits create `v2`, `v3`, etc. inside `PlatformClient` while preserving earlier snapshots so published or active assessments remain unaffected.
