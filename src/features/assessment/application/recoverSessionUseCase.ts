import { QuestionDefinition } from '../../questions/domain/entities';
import { isDeadlineExpired } from '../../timer/domain/timerRules';
import {
  AssessmentConfig,
  AssessmentSession,
  AssessmentSessionRepository,
} from '../domain/entities';
import { finalizeAssessmentSession } from '../domain/services';

/**
 * Restores an interrupted assessment session according to configured recovery policy
 * and automatically finalizes expired sessions.
 */
export class RecoverSessionUseCase {
  constructor(private readonly repository: AssessmentSessionRepository) {}

  async execute(
    getConfig: (configId: string) => AssessmentConfig,
    getQuestions: (questionIds: readonly string[]) => QuestionDefinition[],
    now = Date.now()
  ): Promise<AssessmentSession | null> {
    const existing = await this.repository.loadActiveSession();
    if (!existing) return null;

    const config = getConfig(existing.configId);

    // If deadline elapsed while browser was closed, expire deterministically
    if (existing.status === 'in-progress' && isDeadlineExpired(existing.deadlineAt, now)) {
      const expired = finalizeAssessmentSession(existing, 'expired', existing.deadlineAt);
      await this.repository.saveSubmittedConfirmation(expired);
      await this.repository.clearActiveSession();
      return expired;
    }

    if (existing.status !== 'in-progress') {
      return existing;
    }

    if (config.recoveryPolicy === 'restore-first-question-keep-timer') {
      const questions = getQuestions(config.questionIds);
      const firstId = questions[0]?.id ?? existing.activeQuestionId;
      return {
        ...existing,
        activeQuestionId: firstId,
      };
    }

    // 'restore-last-question' and 'practice-flexible' restore the exact active question
    return existing;
  }
}
