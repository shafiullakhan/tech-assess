import { QuestionDefinition } from '../../questions/domain/entities';
import { AssessmentSession, AssessmentSessionRepository } from '../domain/entities';
import { computeQuestionCompletionStatus } from '../domain/services';

/**
 * Coordinates safe navigation between assessment questions while preserving
 * independent editor files, diagnostics, and the global assessment deadline.
 */
export class SwitchQuestionUseCase {
  constructor(private readonly repository: AssessmentSessionRepository) {}

  async execute(
    session: AssessmentSession,
    targetQuestionId: string,
    questionsById: Map<string, QuestionDefinition>,
    now = Date.now()
  ): Promise<AssessmentSession> {
    if (session.status !== 'in-progress') {
      return session;
    }

    const targetQuestion = questionsById.get(targetQuestionId);
    const targetSession = session.questionSessions[targetQuestionId];
    if (!targetQuestion || !targetSession) {
      return session;
    }

    const currentId = session.activeQuestionId;
    const currentDef = questionsById.get(currentId);
    const currentSession = session.questionSessions[currentId];

    const updatedSessions = { ...session.questionSessions };

    if (currentDef && currentSession) {
      updatedSessions[currentId] = {
        ...currentSession,
        lastSavedAt: now,
        completionStatus: computeQuestionCompletionStatus(currentDef, currentSession),
      };
    }

    if (targetQuestionId !== currentId) {
      const visitedTarget = {
        ...targetSession,
        isVisited: true,
      };
      updatedSessions[targetQuestionId] = {
        ...visitedTarget,
        completionStatus: computeQuestionCompletionStatus(targetQuestion, visitedTarget),
      };
    }

    const nextSession: AssessmentSession = {
      ...session,
      activeQuestionId: targetQuestionId,
      questionSessions: updatedSessions,
    };

    await this.repository.saveSession(nextSession);
    return nextSession;
  }
}
