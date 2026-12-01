import { Diagnostic, TestResult } from '../../../core/types/common';

/**
 * Policy governing whether recruiter evaluation reports are generated or released.
 */
export type ResultAvailabilityPolicy = 'manual' | 'automatic' | 'disabled';

/**
 * Rubric breakdown inside an authenticated recruiter report.
 */
export interface EvaluationRubricScores {
  functionalCorrectness: number;
  codeQuality: number;
  architectureAndDesign: number;
  stateManagement: number;
  performanceConsiderations: number;
  errorHandling: number;
  typeScriptQuality: number;
  testCoverage: number;
}

export interface QuestionSubmissionSummary {
  questionId: string;
  questionTitle: string;
  partLabel: string;
  submittedFiles: Record<string, string>;
  approachExplanation?: string;
  selectedOptionId?: string;
  diagnostics: Diagnostic[];
  testResults: TestResult[];
}

/**
 * Synthetic/backend-bound recruiter report model kept strictly separate from candidate UI.
 */
export interface RecruiterReport {
  id: string;
  candidateReference: string;
  assessmentTitle: string;
  submittedAt: string;
  timeAnalysis: {
    allocatedMinutes: number;
    elapsedMinutes: number;
    timedOut: boolean;
  };
  availabilityPolicy: ResultAvailabilityPolicy;
  overallRecommendation: 'Strong Hire' | 'Hire' | 'Needs Review' | 'Pending Manual Review';
  rubric: EvaluationRubricScores;
  reviewerNotes: string[];
  questions: QuestionSubmissionSummary[];
  isSyntheticDemoData: true;
}

/**
 * Repository boundary designed for future authenticated recruiter API integration.
 */
export interface RecruiterReportRepository {
  getDemonstrationReport(policy: ResultAvailabilityPolicy): Promise<RecruiterReport>;
}
