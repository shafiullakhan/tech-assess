import { createSubmissionReference, createUniqueId } from '../../../core/utils/id';
import { QuestionDefinition } from '../../questions/domain/entities';
import { CandidateSubmissionConfirmation } from '../../submissions/domain/entities';
import { computeDeadlineAt } from '../../timer/domain/timerRules';
import {
  AssessmentConfig,
  AssessmentSession,
  QuestionCompletionStatus,
  QuestionSession,
} from './entities';

/**
 * Builds the initial independent working session for a single question.
 */
export function createQuestionSession(
  question: QuestionDefinition,
  isFirstQuestion = false
): QuestionSession {
  const starterCopy: Record<string, string> = {};
  for (const [path, code] of Object.entries(question.starterFiles)) {
    starterCopy[path] = code;
  }
  for (const [path, code] of Object.entries(question.testFiles)) {
    starterCopy[path] = code;
  }

  return {
    questionId: question.id,
    files: starterCopy,
    activeFile: question.entryFile,
    isVisited: isFirstQuestion,
    isModified: false,
    completionStatus: isFirstQuestion ? 'in-progress' : 'not-started',
    diagnostics: [],
    testResults: [],
    executionStatus: 'idle',
  };
}

/**
 * Instantiates a fresh AssessmentSession with an absolute global deadline.
 */
export function createAssessmentSession(
  config: AssessmentConfig,
  questions: QuestionDefinition[],
  now = Date.now()
): AssessmentSession {
  const orderedQuestions = config.questionIds
    .map((id) => questions.find((q) => q.id === id))
    .filter((q): q is QuestionDefinition => Boolean(q));

  if (orderedQuestions.length === 0) {
    throw new Error(`Assessment config "${config.id}" has no matching questions.`);
  }

  const questionSessions: Record<string, QuestionSession> = {};
  orderedQuestions.forEach((question, index) => {
    questionSessions[question.id] = createQuestionSession(question, index === 0);
  });

  return {
    id: createUniqueId('sess'),
    configId: config.id,
    startedAt: now,
    deadlineAt: computeDeadlineAt(now, config.totalDurationMinutes),
    activeQuestionId: orderedQuestions[0].id,
    questionSessions,
    status: 'in-progress',
    resultAvailability: config.resultAvailability,
  };
}

/**
 * Derives whether a question is Not Started, In Progress, or Completed based on candidate input.
 */
export function computeQuestionCompletionStatus(
  question: QuestionDefinition,
  session: QuestionSession
): QuestionCompletionStatus {
  if (!session.isVisited) {
    return 'not-started';
  }

  if (question.questionType === 'attention-detail') {
    return session.selectedOptionId ? 'completed' : 'in-progress';
  }

  const hasApproach =
    !question.requiresApproachExplanation ||
    Boolean(session.approachExplanation && session.approachExplanation.trim().length >= 12);

  if (session.isModified && hasApproach) {
    return 'completed';
  }

  return 'in-progress';
}

/**
 * Deterministically transitions an assessment session to submitted or expired.
 * Prevents duplicate submissions if the session has already finalized.
 */
export function finalizeAssessmentSession(
  session: AssessmentSession,
  targetStatus: 'submitted' | 'expired',
  now = Date.now()
): AssessmentSession {
  if (session.status !== 'in-progress') {
    return session;
  }

  return {
    ...session,
    status: targetStatus,
    submittedAt: now,
    submissionReference: session.submissionReference ?? createSubmissionReference(session.id),
  };
}

/**
 * Projects a finalized AssessmentSession into a candidate-safe confirmation payload.
 * Intentionally excludes scores, diagnostics, and recruiter evaluation fields.
 */
export function toCandidateConfirmation(
  session: AssessmentSession,
  config: AssessmentConfig
): CandidateSubmissionConfirmation {
  const entries = Object.values(session.questionSessions);
  const answeredCount = entries.filter((q) => q.completionStatus === 'completed').length;

  return {
    sessionId: session.id,
    assessmentTitle: config.title,
    submissionReference: session.submissionReference ?? createSubmissionReference(session.id),
    submittedAt: session.submittedAt ?? Date.now(),
    status: session.status === 'expired' ? 'expired' : 'submitted',
    totalQuestions: entries.length,
    answeredQuestions: answeredCount,
    message:
      session.status === 'expired'
        ? 'Assessment time expired and your latest saved responses were recorded.'
        : 'Your assessment responses have been received and recorded.',
  };
}
