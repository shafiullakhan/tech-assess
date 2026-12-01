import { QuestionDefinition } from '../../questions/domain/entities';
import { CandidateSubmissionConfirmation } from '../../submissions/domain/entities';
import {
  AssessmentConfig,
  AssessmentSession,
  AssessmentSessionRepository,
} from '../domain/entities';
import {
  computeQuestionCompletionStatus,
  finalizeAssessmentSession,
  toCandidateConfirmation,
} from '../domain/services';

/**
 * Finalizes an assessment (manual submit or timer expiry), prevents duplicate submissions,
 * persists confirmation, and returns candidate-safe confirmation metadata.
 */
export class SubmitAssessmentUseCase {
  constructor(private readonly repository: AssessmentSessionRepository) {}

  async execute(
    session: AssessmentSession,
    config: AssessmentConfig,
    questionsById: Map<string, QuestionDefinition>,
    reason: 'submitted' | 'expired' = 'submitted',
    now = Date.now()
  ): Promise<{
    session: AssessmentSession;
    confirmation: CandidateSubmissionConfirmation;
  }> {
    // Recompute final completion statuses before finalizing
    const updatedQuestionSessions = { ...session.questionSessions };
    for (const [qId, qSess] of Object.entries(updatedQuestionSessions)) {
      const qDef = questionsById.get(qId);
      if (qDef) {
        updatedQuestionSessions[qId] = {
          ...qSess,
          lastSavedAt: qSess.lastSavedAt ?? now,
          completionStatus: computeQuestionCompletionStatus(qDef, qSess),
        };
      }
    }

    const withStatuses: AssessmentSession = {
      ...session,
      questionSessions: updatedQuestionSessions,
    };

    const finalized = finalizeAssessmentSession(withStatuses, reason, now);
    await this.repository.saveSubmittedConfirmation(finalized);
    await this.repository.clearActiveSession();

    return {
      session: finalized,
      confirmation: toCandidateConfirmation(finalized, config),
    };
  }
}
