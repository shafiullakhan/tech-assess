import { validateAssessmentConfiguration } from '../../questions/application/questionValidation';
import { QuestionDefinition } from '../../questions/domain/entities';
import {
  AssessmentConfig,
  AssessmentSession,
  AssessmentSessionRepository,
} from '../domain/entities';
import { createAssessmentSession } from '../domain/services';

/**
 * Validates configuration, creates a new timed AssessmentSession, and persists it.
 */
export class StartAssessmentUseCase {
  constructor(private readonly repository: AssessmentSessionRepository) {}

  async execute(
    config: AssessmentConfig,
    questions: QuestionDefinition[],
    now = Date.now()
  ): Promise<AssessmentSession> {
    const validation = validateAssessmentConfiguration(config, questions);
    if (!validation.valid) {
      throw new Error(validation.errors.join(' '));
    }

    const session = createAssessmentSession(config, questions, now);
    await this.repository.saveSession(session);
    return session;
  }
}
