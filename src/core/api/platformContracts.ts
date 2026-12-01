import { Diagnostic, Framework, InstalledPackageMap, Language, TestResult } from '../types/common';
import { ExecutionStatus } from '../../features/code-execution/domain/executionTypes';
import {
  AssessmentPartConfig,
  AssessmentSession,
  QuestionCompletionStatus,
  SessionRecoveryPolicy,
} from '../../features/assessment/domain/entities';
import {
  AttentionDetailComparison,
  AssessmentPartId,
  PreviewConfiguration,
  QuestionType,
} from '../../features/questions/domain/entities';
import { ResultAvailabilityPolicy } from '../../features/recruiter-results/domain/entities';
import { TimerWarningThresholds } from '../../features/timer/domain/timerRules';

export type AppArea = 'practice' | 'candidate' | 'recruiter';

export type MonitoringEventType =
  | 'fullscreen-entered'
  | 'fullscreen-exit'
  | 'tab-switch'
  | 'page-hidden'
  | 'window-blur'
  | 'page-reload'
  | 'navigation-attempt'
  | 'page-close'
  | 'external-copy'
  | 'external-paste'
  | 'cross-question-paste'
  | 'external-drop'
  | 'rules-acknowledged';

export type MonitoringAction = 'log' | 'warn' | 'invalidate' | 'terminate';

export interface MonitoringPolicyConfig {
  strictFullscreen: boolean;
  reloadPolicy: 'invalidate' | 'recover';
  blurPolicy: MonitoringAction;
  blurGraceMs: number;
  maxWarnings: number;
  eventActions: Record<MonitoringEventType, MonitoringAction>;
}

export type ClipboardPolicy = 'strict-question-scoped' | 'unrestricted';

export type QuestionLifecycleStatus = 'draft' | 'validated' | 'published' | 'archived';
export type AssessmentLifecycleStatus = 'draft' | 'published' | 'paused' | 'archived';
export type QuestionDifficulty = 'junior' | 'mid' | 'senior' | 'lead';
export type QuestionVisibility = 'assessment' | 'practice' | 'hidden';
export type QuestionCreationMethod = 'scratch' | 'copy-paste';

/**
 * Recruiter-defined weighted evaluation criterion attached to an authored question.
 * Weights across all criteria of a single question must sum to 100%.
 */
export interface EvaluationCriterion {
  id: string;
  name: string;
  description: string;
  weight: number;
  expectedBehavior: string;
  requiredEdgeCases: string[];
  evaluationGuidance: string;
  criticalFailureCondition?: string;
  mode: 'automated' | 'human' | 'hybrid';
}

export interface AuthoringQuestionRecord {
  id: string;
  recruiterOwner?: string;
  creationMethod?: QuestionCreationMethod;
  version: number;
  status: QuestionLifecycleStatus;
  isImmutable: boolean;
  partId: AssessmentPartId;
  order: number;
  title: string;
  description: string;
  instructions: string[];
  questionType: QuestionType | '';
  difficulty: QuestionDifficulty;
  framework: Framework;
  language: Language;
  suggestedDurationMinutes: number;
  points: number;
  starterFiles: Record<string, string>;
  entryFile: string;
  dependencies: InstalledPackageMap;
  testFiles: Record<string, string>;
  expectedBehavior: string;
  technicalConstraints?: string[];
  inputOutputExamples?: string;
  acceptanceCriteria?: string[];
  rubricCriteria?: EvaluationCriterion[];
  evaluationCriteria: string[];
  visibility: QuestionVisibility;
  previewConfig?: PreviewConfiguration;
  attentionComparison?: AttentionDetailComparison;
  requiresApproachExplanation?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface SubmissionRulesConfig {
  allowEarlySubmission: boolean;
  requireConfirmation: boolean;
  autoSubmitOnExpiry: boolean;
  preventResubmitAfterInvalidation: boolean;
}

/**
 * Recruiter-configured membership of an authored question inside a specific assessment version.
 */
export interface AssessmentQuestionConfig {
  questionId: string;
  questionVersion: number;
  order: number;
  weight: number;
  suggestedDurationMinutes: number;
}

export interface AssessmentDefinitionRecord {
  id: string;
  recruiterOwner?: string;
  version: number;
  status: AssessmentLifecycleStatus;
  isImmutable?: boolean;
  title: string;
  roleLabel: string;
  description: string;
  framework: Framework;
  language: Language;
  durationMinutes: number;
  totalScore?: number;
  parts: AssessmentPartConfig[];
  questionIds: string[];
  assessmentQuestions?: AssessmentQuestionConfig[];
  monitoringPolicy: MonitoringPolicyConfig;
  clipboardPolicy: ClipboardPolicy;
  recoveryPolicy: SessionRecoveryPolicy;
  warningThresholds: TimerWarningThresholds;
  submissionRules: SubmissionRulesConfig;
  resultAvailability: ResultAvailabilityPolicy;
  retentionDays: number;
  publishedAt?: number;
  updatedAt: number;
}

export interface AssessmentInvitation {
  id: string;
  code: string;
  assessmentId: string;
  assessmentVersion: number;
  candidateName: string;
  candidateEmail: string;
  createdAt: number;
}

export interface MonitoringEventRecord {
  id: string;
  sessionId: string;
  questionId?: string;
  eventType: MonitoringEventType;
  actionApplied: MonitoringAction;
  details: string;
  occurredAt: number;
}

export interface ClipboardEventRecord {
  id: string;
  sessionId: string;
  questionId: string;
  sourceQuestionId?: string;
  actionType:
    | 'external-paste-blocked'
    | 'external-copy-blocked'
    | 'cross-question-paste-blocked'
    | 'internal-copy'
    | 'internal-paste'
    | 'drop-blocked';
  occurredAt: number;
}

export interface NavigationHistoryEntry {
  fromQuestionId?: string;
  toQuestionId: string;
  timestamp: number;
}

export interface AutosaveCheckpoint {
  questionId: string;
  savedAt: number;
  fileCount: number;
}

export interface StrictAssessmentSession extends AssessmentSession {
  assessmentVersion?: number;
  lockedQuestionVersions?: Record<string, number>;
  candidateReference: string;
  candidateName: string;
  candidateEmail?: string;
  rulesAcknowledgedAt: number;
  fullscreenVerifiedAt: number;
  lastHeartbeatAt: number;
  warningCount: number;
  invalidatedAt?: number;
  invalidationReason?: string;
  navigationHistory: NavigationHistoryEntry[];
  autosaveHistory: AutosaveCheckpoint[];
  timeSpentByQuestionMs: Record<string, number>;
}

/**
 * Immutable candidate submission record capturing exact submitted code and evidence.
 */
export interface CandidateSubmissionSnapshot {
  submissionId: string;
  sessionId: string;
  submissionReference: string;
  assessmentId: string;
  assessmentVersion: number;
  candidateName: string;
  candidateReference: string;
  submittedAt: number;
  isImmutable: true;
  questionSnapshots: Array<{
    questionId: string;
    questionVersion: number;
    title: string;
    files: Record<string, string>;
    selectedOptionId?: string;
    approachExplanation?: string;
    diagnostics: Diagnostic[];
    testResults: TestResult[];
    executionStatus: ExecutionStatus;
    executionLogs: string[];
    runtimeErrors: string[];
  }>;
}

/**
 * Objective automated observations extracted strictly from candidate code compilation and test runs.
 */
export interface AutomatedEvaluationSummary {
  compiledWithoutErrors: boolean;
  compilerErrorCount: number;
  syntaxErrorCount: number;
  testsExecuted: boolean;
  testsExecutedCount: number;
  testsPassedCount: number;
  testsFailedCount: number;
  failingTests: Array<{
    name: string;
    filePath: string;
    error: string;
  }>;
  runtimeErrors: string[];
  executionLogs: string[];
  timedOut: boolean;
}

/**
 * Evidence-backed criterion score inside a recruiter evaluation.
 */
export interface CriterionScoreRecord {
  questionId: string;
  criterionId: string;
  criterionName: string;
  weight: number;
  scorePercent: number;
  weightedContribution: number;
  evaluationSource: 'automated' | 'human' | 'hybrid';
  evidenceType:
    | 'source-code'
    | 'test-result'
    | 'compiler-diagnostic'
    | 'runtime-behavior'
    | 'reviewer-observation';
  evidenceReference: string;
  justification: string;
}

export interface HumanJudgementNotes {
  architecture: string;
  readability: string;
  maintainability: string;
  problemSolvingApproach: string;
  tradeoffsAndAlternativeApproaches: string;
}

export interface ReviewerNoteRecord {
  id: string;
  author: string;
  note: string;
  createdAt: number;
}

export interface CandidateEvaluationRecord {
  submissionId: string;
  sessionId: string;
  assessmentId: string;
  assessmentVersion: number;
  automatedByQuestion: Record<string, AutomatedEvaluationSummary>;
  criterionScores: CriterionScoreRecord[];
  humanJudgement: HumanJudgementNotes;
  totalWeightedScore: number;
  recommendation: 'Strong Hire' | 'Hire' | 'Needs Review' | 'No Hire';
  reviewerNotes: ReviewerNoteRecord[];
  updatedAt: number;
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  resourceType: 'question' | 'assessment' | 'invitation' | 'evaluation' | 'session';
  resourceId: string;
  details: string;
  createdAt: number;
}

export type ReviewStatus = 'pending' | 'in-review' | 'completed';

export interface CandidateSessionSummary {
  sessionId: string;
  candidateName: string;
  candidateReference: string;
  assessmentId: string;
  assessmentVersion: number;
  assessmentTitle: string;
  status: 'in-progress' | 'submitted' | 'expired' | 'invalidated' | 'terminated';
  startedAt: number;
  submittedAt?: number;
  timeConsumedMinutes: number;
  monitoringStatus: 'clean' | 'warnings' | 'invalidated';
  violationCount: number;
  reviewStatus: ReviewStatus;
  recommendation?: string;
  totalWeightedScore?: number;
}

export interface CandidateSessionDetail {
  summary: CandidateSessionSummary;
  submission?: CandidateSubmissionSnapshot;
  questions: Array<{
    questionId: string;
    questionVersion: number;
    title: string;
    partId: AssessmentPartId;
    questionType: QuestionType | '';
    completionStatus: QuestionCompletionStatus;
    timeSpentSeconds: number;
    files: Record<string, string>;
    selectedOptionId?: string;
    approachExplanation?: string;
    diagnostics: Diagnostic[];
    testResults: TestResult[];
    executionStatus: ExecutionStatus;
    rubricCriteria: EvaluationCriterion[];
    automatedSummary: AutomatedEvaluationSummary;
  }>;
  monitoringEvents: MonitoringEventRecord[];
  clipboardEvents: ClipboardEventRecord[];
  navigationHistory: NavigationHistoryEntry[];
  autosaveHistory: AutosaveCheckpoint[];
  evaluation?: CandidateEvaluationRecord;
}

export interface RecruiterDashboardOverview {
  totalAssessmentsCreated: number;
  draftAssessments: number;
  publishedAssessments: number;
  activeSessions: number;
  completedSessions: number;
  invalidatedSessions: number;
  expiredSessions: number;
  pendingReviews: number;
  recentSubmissions: CandidateSessionSummary[];
}

export interface HeartbeatResponse {
  ok: boolean;
  serverTime: number;
  deadlineAt: number;
  remainingMs: number;
  status: StrictAssessmentSession['status'];
}

export interface EventIngestionResponse {
  accepted: boolean;
  actionApplied: MonitoringAction;
  sessionStatus: StrictAssessmentSession['status'];
  warningCount: number;
  invalidationReason?: string;
}

export interface StartSessionPayload {
  assessmentId: string;
  candidateName: string;
  candidateEmail: string;
  rulesAcknowledgedAt: number;
  fullscreenVerifiedAt: number;
}
