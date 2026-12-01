# CodeBench Assessment & Portal Flows

## 1. Empty Initial State & Recruiter Authoring Workflow

CodeBench ships with zero predefined assessments and zero sample questions:

1. Recruiter opens **Recruiter Dashboard** (initially displaying empty-state Create actions).
2. Recruiter opens **Question Bank** and authors each question via **Write from Scratch** or **Copy & Paste Existing Content**, configures weighted `rubricCriteria` totaling `100%`, resolves inline validation issues, previews the candidate view, and publishes immutable `v1`.
3. Recruiter opens **Assessments** -> **Create Assessment**, configures metadata/duration/policies, manually adds/reorders/weights validated or published questions, previews candidate view, confirms selection, and publishes immutable assessment `v1`.
4. Recruiter optionally generates local candidate invitations.

## 2. Practice Portal vs. Candidate Assessment Portal

- **Practice Portal**: Immediate walkthrough (`PracticePortal.tsx`) with zero monitoring, unrestricted clipboard usage, a restart control, and explicit disclosure that real assessments enforce stricter controls.
- **Candidate Assessment Portal**: Setup (`PreAssessmentFlow.tsx` — shows clear empty state when no published assessments exist) -> Rules & Monitoring Privacy Disclosure -> Browser Check -> Mandatory Fullscreen Gate -> Timed `AssessmentWorkspace` -> Score-free `CandidateConfirmationScreen`.

## 3. Immutable Snapshots & Candidate-Code-Driven Evaluation

- Submitting calls `platformClient.submitSession`, writing an immutable `CandidateSubmissionSnapshot` preserving exact source files, pinned `questionVersion`, `assessmentVersion`, compiler diagnostics, and test results.
- Inside **Submissions & Reviews**, CodeBench displays objective automated checks (`buildAutomatedEvaluationSummary`) strictly from observed candidate code/test runs (never fabricating results) alongside human judgement inputs (`architecture`, `readability`, `maintainability`, `problemSolvingApproach`, `tradeoffsAndAlternativeApproaches`) and criterion-level scores requiring explicit `evidenceReference` and `justification`.
