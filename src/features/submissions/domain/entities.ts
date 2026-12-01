/**
 * Candidate-safe submission confirmation containing no scores or recruiter-only feedback.
 */
export interface CandidateSubmissionConfirmation {
  sessionId: string;
  assessmentTitle: string;
  submissionReference: string;
  submittedAt: number;
  status: 'submitted' | 'expired';
  totalQuestions: number;
  answeredQuestions: number;
  message: string;
}
