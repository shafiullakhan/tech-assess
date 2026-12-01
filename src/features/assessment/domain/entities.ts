import { Diagnostic, Framework, Language, TestResult } from '../../../core/types/common';
import { ExecutionStatus } from '../../code-execution/domain/executionTypes';
import { AssessmentPartId, QuestionDefinition } from '../../questions/domain/entities';
import { TimerWarningThresholds } from '../../timer/domain/timerRules';
import { ResultAvailabilityPolicy } from '../../recruiter-results/domain/entities';

/**
 * Controls how a persisted session behaves upon browser reload.
 */
export type SessionRecoveryPolicy =
  'restore-last-question' | 'restore-first-question-keep-timer' | 'practice-flexible';

export type AssessmentStatus =
  'in-progress' | 'submitted' | 'expired' | 'invalidated' | 'terminated';

export type QuestionCompletionStatus = 'not-started' | 'in-progress' | 'completed';

/**
 * Defines one timed section within an assessment configuration.
 */
export interface AssessmentPartConfig {
  id: AssessmentPartId;
  title: string;
  subtitle: string;
  durationMinutes: number;
  questionCount: number;
}

/**
 * Data-driven configuration describing an assessment track.
 */
export interface AssessmentConfig {
  id: string;
  title: string;
  roleLabel: string;
  description: string;
  mode: 'assessment' | 'practice';
  defaultFramework: Framework;
  defaultLanguage: Language;
  totalDurationMinutes: number;
  parts: AssessmentPartConfig[];
  questionIds: string[];
  recoveryPolicy: SessionRecoveryPolicy;
  warningThresholds: TimerWarningThresholds;
  resultAvailability: ResultAvailabilityPolicy;
}

/**
 * Maintains the independent working state of one assessment question.
 */
export interface QuestionSession {
  questionId: string;
  files: Record<string, string>;
  activeFile: string;
  isVisited: boolean;
  isModified: boolean;
  completionStatus: QuestionCompletionStatus;
  selectedOptionId?: string;
  approachExplanation?: string;
  lastSavedAt?: number;
  diagnostics: Diagnostic[];
  testResults: TestResult[];
  executionStatus: ExecutionStatus;
}

/**
 * Represents the complete candidate assessment session.
 */
export interface AssessmentSession {
  id: string;
  configId: string;
  startedAt: number;
  deadlineAt: number;
  submittedAt?: number;
  submissionReference?: string;
  activeQuestionId: string;
  questionSessions: Record<string, QuestionSession>;
  status: AssessmentStatus;
  resultAvailability: ResultAvailabilityPolicy;
}

/**
 * Contract for reading and persisting candidate assessment sessions.
 */
export interface AssessmentSessionRepository {
  loadActiveSession(): Promise<AssessmentSession | null>;
  saveSession(session: AssessmentSession): Promise<void>;
  clearActiveSession(): Promise<void>;
  saveSubmittedConfirmation(session: AssessmentSession): Promise<void>;
  loadQuestionDefinitions?(config: AssessmentConfig): QuestionDefinition[];
}
