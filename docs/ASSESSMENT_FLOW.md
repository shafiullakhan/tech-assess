# CodeBench Assessment & Portal Flows

## 1. Empty Initial State & Recruiter Authoring Workflow

CodeBench ships with zero predefined assessments and zero sample questions:

1. Recruiter opens **Recruiter Console** (`/tech-assess/recruiter`, initially displaying an empty-state welcome screen with direct links to **Create Question** and **Create Assessment**).
2. Recruiter opens **Question Bank** (`/tech-assess/recruiter/questions`) or **Create Question** (`/tech-assess/recruiter/questions/new`), authors each question via **Write from Scratch** or **Copy & Paste Existing Content**, configures weighted `rubricCriteria` totaling `100%`, resolves inline validation issues, previews the candidate view, and publishes immutable `v1`.
3. Recruiter opens **Assessments** (`/tech-assess/recruiter/assessments`) or **Create Assessment** (`/tech-assess/recruiter/assessments/new`), configures metadata/duration/policies, manually adds/reorders/weights validated or published questions (reviewing automatically derived total score), previews the candidate view, confirms details inside a pre-publish `ConfirmationDialog`, and publishes immutable assessment `v1`.
4. Recruiter manages local candidate invitations in `/tech-assess/recruiter/candidates` and evaluates submissions in `/tech-assess/recruiter/results`.

## 2. Guided Practice Portal vs. Candidate Assessment Portal

- **Practice Portal (`/tech-assess/practice`)**:
  - Immediate 5-step guided onboarding around **Create a Greeting Component** (`Greeting({ name }: GreetingProps)`): (1) Read the Problem, (2) Edit the Starter Code, (3) Run Code & Observe Output, (4) Run Unit Tests & Fix Mistakes, (5) Submit Practice Session.
  - Supports **Skip Tutorial**, **Run Code**, **Run Tests**, **Reset Code**, **Submit Practice**, **Restart Practice**, and **Exit Practice** with zero monitoring, unrestricted clipboard usage, and clear disclosure that live assessments enforce stricter rules.
- **Candidate Assessment Portal (`/tech-assess/assessment`)**:
  - Distraction-free portal with zero recruiter navigation: Published Assessment selection (clean empty state when none are published) -> Monitoring Rules & Privacy Disclosure -> Browser Check -> Mandatory Fullscreen Gate -> Timed `AssessmentWorkspace` (with persistent `SaveStatus`) -> Score-free `CandidateConfirmationScreen`.

## 3. Immutable Snapshots & Candidate-Code-Driven Evaluation

- Submitting calls `platformClient.submitSession`, writing an immutable `CandidateSubmissionSnapshot` preserving exact source files, pinned `questionVersion`, `assessmentVersion`, compiler diagnostics, and test results.
- Inside `/tech-assess/recruiter/results` (supporting `?session=<id>` deep-linking), CodeBench displays objective automated checks (`buildAutomatedEvaluationSummary`) strictly from observed candidate code/test runs (never fabricating results) alongside human judgement inputs (`architecture`, `readability`, `maintainability`, `problemSolvingApproach`, `tradeoffsAndAlternativeApproaches`) and criterion-level scores requiring explicit `evidenceReference` and `justification`.
