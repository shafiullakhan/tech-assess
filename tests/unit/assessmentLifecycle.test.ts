import { describe, expect, it } from 'vitest';
import { ASSESSMENT_CONFIGS } from '../../src/app/config/assessmentConfigs';
import {
  AssessmentConfig,
  AssessmentSession,
  AssessmentSessionRepository,
} from '../../src/features/assessment/domain/entities';
import {
  computeQuestionCompletionStatus,
  createAssessmentSession,
  finalizeAssessmentSession,
  toCandidateConfirmation,
} from '../../src/features/assessment/domain/services';
import { SwitchQuestionUseCase } from '../../src/features/assessment/application/switchQuestionUseCase';
import { validateAssessmentConfiguration } from '../../src/features/questions/application/questionValidation';
import { QuestionDefinition } from '../../src/features/questions/domain/entities';
import { QUESTION_REGISTRY } from '../../src/features/questions/domain/questionSetRegistry';
import {
  computeDeadlineAt,
  computeRemainingMs,
  formatRemainingClock,
  getTimerWarningLevel,
  isDeadlineExpired,
} from '../../src/features/timer/domain/timerRules';
import { DEFAULT_TIMER_THRESHOLDS } from '../../src/features/timer/domain/timerRules';

class InMemoryRepo implements AssessmentSessionRepository {
  stored: AssessmentSession | null = null;
  submitted: AssessmentSession[] = [];

  async loadActiveSession() {
    return this.stored;
  }
  async saveSession(session: AssessmentSession) {
    this.stored = session;
  }
  async clearActiveSession() {
    this.stored = null;
  }
  async saveSubmittedConfirmation(session: AssessmentSession) {
    this.submitted.push(session);
  }
}

function makeRecruiterFixture(): { config: AssessmentConfig; questions: QuestionDefinition[] } {
  const questions: QuestionDefinition[] = [
    {
      id: 'rec-q1',
      partId: 'part-1',
      order: 1,
      title: 'Attention Check',
      description: 'Identify bug in code snippet.',
      instructions: ['Select matching discrepancy'],
      questionType: 'attention-detail',
      framework: 'react-native',
      language: 'typescript',
      suggestedDurationMinutes: 5,
      starterFiles: { '/review.ts': 'const a = 1;' },
      entryFile: '/review.ts',
      dependencies: { react: '18.3.1' },
      testFiles: {},
      completionCriteria: ['Correct option selected'],
      attentionComparison: {
        referenceLabel: 'Expected',
        referenceSnippet: 'x ?? 0',
        candidateLabel: 'Candidate',
        candidateSnippet: 'x || 0',
        options: [
          { id: 'a', label: 'Uses || instead of ??' },
          { id: 'b', label: 'No issue' },
        ],
      },
    },
    {
      id: 'rec-task-1',
      partId: 'part-2',
      order: 1,
      title: 'Task 1',
      description: 'Implement helper.',
      instructions: ['Write clean code'],
      questionType: 'react-component',
      framework: 'react-native',
      language: 'typescript',
      suggestedDurationMinutes: 20,
      starterFiles: { '/App.tsx': 'export default function App() { return null; }' },
      entryFile: '/App.tsx',
      dependencies: { react: '18.3.1' },
      testFiles: {
        '/App.test.tsx': 'describe("t", () => it("ok", () => expect(true).toBe(true)));',
      },
      completionCriteria: ['Tests pass'],
      requiresApproachExplanation: true,
    },
    {
      id: 'rec-task-2',
      partId: 'part-2',
      order: 2,
      title: 'Task 2',
      description: 'Implement list component.',
      instructions: ['Write list UI'],
      questionType: 'list-performance',
      framework: 'react-native',
      language: 'typescript',
      suggestedDurationMinutes: 20,
      starterFiles: { '/App.tsx': 'export default function List() { return null; }' },
      entryFile: '/App.tsx',
      dependencies: { react: '18.3.1' },
      testFiles: {
        '/App.test.tsx': 'describe("t", () => it("ok", () => expect(true).toBe(true)));',
      },
      completionCriteria: ['Renders items cleanly'],
      requiresApproachExplanation: true,
    },
  ];

  const config: AssessmentConfig = {
    id: 'rec-custom-assess',
    title: 'Recruiter Custom Assessment',
    roleLabel: 'Senior React Native',
    description: 'Authored from scratch.',
    mode: 'assessment',
    defaultFramework: 'react-native',
    defaultLanguage: 'typescript',
    totalDurationMinutes: 45,
    parts: [
      {
        id: 'part-1',
        title: 'Part 1',
        subtitle: 'Attention',
        durationMinutes: 5,
        questionCount: 1,
      },
      {
        id: 'part-2',
        title: 'Part 2',
        subtitle: 'Coding',
        durationMinutes: 40,
        questionCount: 2,
      },
    ],
    questionIds: ['rec-q1', 'rec-task-1', 'rec-task-2'],
    recoveryPolicy: 'restore-last-question',
    warningThresholds: DEFAULT_TIMER_THRESHOLDS,
    resultAvailability: 'manual',
  };

  return { config, questions };
}

describe('Assessment Lifecycle, Timer Rules & Question Config Validation', () => {
  it('ships zero predefined assessment sets and zero preloaded questions', () => {
    expect(ASSESSMENT_CONFIGS).toHaveLength(0);
    expect(QUESTION_REGISTRY).toHaveLength(0);
  });

  it('validates custom recruiter-authored assessment configurations cleanly', () => {
    const { config, questions } = makeRecruiterFixture();
    const res = validateAssessmentConfiguration(config, questions);
    expect(res.valid).toBe(true);
    expect(res.errors).toEqual([]);
  });

  it('creates an assessment session with independent question states and absolute deadline', () => {
    const { config, questions } = makeRecruiterFixture();
    const now = 1_700_000_000_000;
    const session = createAssessmentSession(config, questions, now);

    expect(session.startedAt).toBe(now);
    expect(session.deadlineAt).toBe(now + 45 * 60 * 1000);
    expect(session.activeQuestionId).toBe('rec-q1');
    expect(session.questionSessions['rec-q1'].isVisited).toBe(true);
    expect(session.questionSessions['rec-q1'].completionStatus).toBe('in-progress');
    expect(session.questionSessions['rec-task-1'].isVisited).toBe(false);
    expect(session.questionSessions['rec-task-1'].completionStatus).toBe('not-started');
  });

  it('switches questions via SwitchQuestionUseCase without altering deadline or other files', async () => {
    const repo = new InMemoryRepo();
    const { config, questions } = makeRecruiterFixture();
    const byId = new Map(questions.map((q) => [q.id, q]));

    const session = createAssessmentSession(config, questions, 1_000_000);
    const originalDeadline = session.deadlineAt;
    session.questionSessions['rec-task-1'].files['/App.tsx'] = '// custom task 1 edit';
    session.questionSessions['rec-task-1'].isModified = true;

    const useCase = new SwitchQuestionUseCase(repo);
    const next = await useCase.execute(session, 'rec-task-2', byId, 1_005_000);

    expect(next.activeQuestionId).toBe('rec-task-2');
    expect(next.deadlineAt).toBe(originalDeadline);
    expect(next.questionSessions['rec-task-2'].isVisited).toBe(true);
    expect(next.questionSessions['rec-task-2'].completionStatus).toBe('in-progress');
    expect(next.questionSessions['rec-task-1'].files['/App.tsx']).toBe('// custom task 1 edit');
    expect(repo.stored?.activeQuestionId).toBe('rec-task-2');
  });

  it('computes completion status and prevents duplicate finalization', () => {
    const { config, questions } = makeRecruiterFixture();
    const [p1Def, p2Def] = questions;

    expect(
      computeQuestionCompletionStatus(p1Def, {
        questionId: 'rec-q1',
        files: {},
        activeFile: '/review.ts',
        isVisited: true,
        isModified: true,
        selectedOptionId: 'a',
        completionStatus: 'in-progress',
        diagnostics: [],
        testResults: [],
        executionStatus: 'idle',
      })
    ).toBe('completed');

    expect(
      computeQuestionCompletionStatus(p2Def, {
        questionId: 'rec-task-1',
        files: {},
        activeFile: '/App.tsx',
        isVisited: true,
        isModified: true,
        approachExplanation: 'Grouped with Map and sorted descending.',
        completionStatus: 'in-progress',
        diagnostics: [],
        testResults: [],
        executionStatus: 'idle',
      })
    ).toBe('completed');

    const start = 1_000_000;
    const deadline = computeDeadlineAt(start, 65);
    expect(computeRemainingMs(deadline, start + 55 * 60 * 1000)).toBe(10 * 60 * 1000);
    expect(getTimerWarningLevel(10 * 60 * 1000)).toBe('warning');
    expect(getTimerWarningLevel(2 * 60 * 1000)).toBe('critical');
    expect(getTimerWarningLevel(0)).toBe('expired');
    expect(isDeadlineExpired(deadline, deadline)).toBe(true);
    expect(formatRemainingClock(125_000)).toBe('02:05');

    const session = createAssessmentSession(config, questions, start);
    const firstSubmit = finalizeAssessmentSession(session, 'submitted', start + 10_000);
    const secondAttempt = finalizeAssessmentSession(firstSubmit, 'expired', start + 99_000);

    expect(firstSubmit.status).toBe('submitted');
    expect(secondAttempt).toBe(firstSubmit);

    const confirmation = toCandidateConfirmation(firstSubmit, config);
    expect(confirmation.submissionReference).toMatch(/^CB-/);
    expect('rubric' in confirmation).toBe(false);
    expect('overallScore' in confirmation).toBe(false);
  });
});
