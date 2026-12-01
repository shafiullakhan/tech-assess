import { beforeEach, describe, expect, it } from 'vitest';
import {
  setAssessmentRepositoryForTesting,
  useAssessmentStore,
} from '../../src/features/assessment/application/useAssessmentStore';
import {
  AssessmentSession,
  AssessmentSessionRepository,
} from '../../src/features/assessment/domain/entities';
import { DEFAULT_STRICT_MONITORING_POLICY } from '../../src/features/monitoring/domain/monitoringPolicy';
import { DEFAULT_TIMER_THRESHOLDS } from '../../src/features/timer/domain/timerRules';
import { platformClient } from '../../src/infrastructure/api/platformClient';

class MemoryAssessmentRepository implements AssessmentSessionRepository {
  active: AssessmentSession | null = null;
  submissions: AssessmentSession[] = [];

  async loadActiveSession() {
    return this.active ? JSON.parse(JSON.stringify(this.active)) : null;
  }
  async saveSession(session: AssessmentSession) {
    this.active = JSON.parse(JSON.stringify(session));
  }
  async clearActiveSession() {
    this.active = null;
  }
  async saveSubmittedConfirmation(session: AssessmentSession) {
    this.submissions.push(JSON.parse(JSON.stringify(session)));
  }
}

describe('Recruiter-Authored Assessment End-to-End Integration Flow', () => {
  let repo: MemoryAssessmentRepository;

  beforeEach(async () => {
    localStorage.clear();
    repo = new MemoryAssessmentRepository();
    setAssessmentRepositoryForTesting(repo);
    await useAssessmentStore.getState().resetSession();

    const now = Date.now();
    await platformClient.saveQuestion({
      id: 'rec-q1',
      version: 1,
      status: 'published',
      isImmutable: true,
      partId: 'part-1',
      order: 1,
      title: 'Nullish Coalescing Review',
      description: 'Compare fallback handling in React Native price display.',
      instructions: ['Select the subtle bug in candidate snippet.'],
      questionType: 'attention-detail',
      difficulty: 'mid',
      framework: 'react-native',
      language: 'typescript',
      suggestedDurationMinutes: 5,
      points: 10,
      entryFile: '/review.ts',
      starterFiles: { '/review.ts': 'const a = 0 || 1;' },
      dependencies: { react: '18.3.1' },
      testFiles: {},
      expectedBehavior: 'Identifies || vs ?? discrepancy cleanly.',
      rubricCriteria: [
        {
          id: 'c1',
          name: 'Correct identification',
          description: 'Identifies logical OR zero trap',
          weight: 100,
          expectedBehavior: 'Selects option a',
          requiredEdgeCases: ['Zero value'],
          evaluationGuidance: 'Automated option match',
          mode: 'automated',
        },
      ],
      evaluationCriteria: ['Correct option selected'],
      visibility: 'assessment',
      attentionComparison: {
        referenceLabel: 'Expected',
        referenceSnippet: 'const v = x ?? 0;',
        candidateLabel: 'Candidate',
        candidateSnippet: 'const v = x || 0;',
        options: [
          { id: 'a', label: 'Uses || instead of ??' },
          { id: 'b', label: 'No issue' },
        ],
      },
      createdAt: now,
      updatedAt: now,
    });

    await platformClient.saveQuestion({
      id: 'rec-task-1',
      version: 1,
      status: 'published',
      isImmutable: true,
      partId: 'part-2',
      order: 1,
      title: 'Group Transactions Helper',
      description: 'Implement groupTransactionsByDate sorted newest first.',
      instructions: ['Group transactions by YYYY-MM-DD', 'Sort descending and compute totals'],
      questionType: 'list-performance',
      difficulty: 'senior',
      framework: 'react-native',
      language: 'typescript',
      suggestedDurationMinutes: 20,
      points: 50,
      entryFile: '/App.tsx',
      starterFiles: {
        '/App.tsx': `import { Text, View } from 'react-native';
export type Tx = { id: string; merchant: string; amount: number; bookedAt: string };
export type TxSection = { title: string; total: number; data: Tx[] };
export function groupTransactionsByDate(transactions: readonly Tx[]): TxSection[] {
  void transactions;
  return [];
}
export default function App() { return <View><Text>Starter</Text></View>; }`,
      },
      dependencies: { react: '18.3.1', 'react-native-web': '0.19.13' },
      testFiles: {
        '/App.test.tsx': `import { groupTransactionsByDate } from './App';
describe('groupTransactionsByDate', () => {
  it('groups by date newest first and calculates totals', () => {
    const grouped = groupTransactionsByDate([
      { id: '1', merchant: 'A', amount: 10, bookedAt: '2026-11-20' },
      { id: '2', merchant: 'B', amount: 25, bookedAt: '2026-11-22' },
      { id: '3', merchant: 'C', amount: -5, bookedAt: '2026-11-22' },
    ]);
    expect(grouped).toHaveLength(2);
    expect(grouped[0].title).toBe('2026-11-22');
    expect(grouped[0].total).toBe(20);
  });
  it('returns empty array on empty input', () => {
    expect(groupTransactionsByDate([])).toEqual([]);
  });
});`,
      },
      expectedBehavior: 'Groups newest first and returns daily totals.',
      rubricCriteria: [
        {
          id: 'c-func',
          name: 'Functional correctness',
          description: 'Groups and sorts accurately',
          weight: 60,
          expectedBehavior: 'Descending section dates and exact sum',
          requiredEdgeCases: ['Empty input'],
          evaluationGuidance: 'Review candidate algorithm and tests',
          mode: 'hybrid',
        },
        {
          id: 'c-ts',
          name: 'TypeScript & Code Quality',
          description: 'Clean immutable data handling',
          weight: 40,
          expectedBehavior: 'No source mutation',
          requiredEdgeCases: [],
          evaluationGuidance: 'Review readability',
          mode: 'human',
        },
      ],
      evaluationCriteria: ['Functional correctness (60%)', 'TypeScript & Code Quality (40%)'],
      visibility: 'assessment',
      requiresApproachExplanation: true,
      createdAt: now,
      updatedAt: now,
    });

    await platformClient.saveQuestion({
      id: 'rec-task-2',
      version: 1,
      status: 'published',
      isImmutable: true,
      partId: 'part-2',
      order: 2,
      title: 'Paged List State',
      description: 'Build cursor pagination without duplicate requests.',
      instructions: ['Prevent concurrent fetchPage calls'],
      questionType: 'pagination-infinite-scroll',
      difficulty: 'senior',
      framework: 'react-native',
      language: 'typescript',
      suggestedDurationMinutes: 20,
      points: 40,
      entryFile: '/App.tsx',
      starterFiles: { '/App.tsx': 'export default function PagedList() { return null; }' },
      dependencies: { react: '18.3.1' },
      testFiles: {
        '/App.test.tsx':
          'describe("PagedList", () => { it("ok", () => expect(true).toBe(true)); });',
      },
      expectedBehavior: 'Avoids duplicate concurrent requests.',
      rubricCriteria: [
        {
          id: 'c-all',
          name: 'Pagination architecture',
          description: 'Prevents concurrent page loads',
          weight: 100,
          expectedBehavior: 'Single in-flight guard',
          requiredEdgeCases: ['Empty response'],
          evaluationGuidance: 'Check request guard',
          mode: 'human',
        },
      ],
      evaluationCriteria: ['Pagination architecture (100%)'],
      visibility: 'assessment',
      requiresApproachExplanation: true,
      createdAt: now,
      updatedAt: now,
    });

    await platformClient.saveAssessment({
      id: 'custom-assess-1',
      version: 1,
      status: 'published',
      title: 'Custom Recruiter Assessment',
      roleLabel: 'Senior React Native',
      description: 'Recruiter-authored coding evaluation.',
      framework: 'react-native',
      language: 'typescript',
      durationMinutes: 45,
      parts: [],
      questionIds: ['rec-q1', 'rec-task-1', 'rec-task-2'],
      assessmentQuestions: [
        {
          questionId: 'rec-q1',
          questionVersion: 1,
          order: 1,
          weight: 10,
          suggestedDurationMinutes: 5,
        },
        {
          questionId: 'rec-task-1',
          questionVersion: 1,
          order: 2,
          weight: 50,
          suggestedDurationMinutes: 20,
        },
        {
          questionId: 'rec-task-2',
          questionVersion: 1,
          order: 3,
          weight: 40,
          suggestedDurationMinutes: 20,
        },
      ],
      monitoringPolicy: DEFAULT_STRICT_MONITORING_POLICY,
      clipboardPolicy: 'strict-question-scoped',
      recoveryPolicy: 'restore-last-question',
      warningThresholds: DEFAULT_TIMER_THRESHOLDS,
      submissionRules: {
        allowEarlySubmission: true,
        requireConfirmation: true,
        autoSubmitOnExpiry: true,
        preventResubmitAfterInvalidation: true,
      },
      resultAvailability: 'manual',
      retentionDays: 90,
      updatedAt: now,
    });
  });

  it('starts recruiter assessment, switches questions preserving independent code, verifies tests pass only after candidate implementation, recovers, and submits cleanly', async () => {
    const store = useAssessmentStore.getState();

    await store.startAuthorizedAssessment({
      assessmentId: 'custom-assess-1',
      candidateName: 'Alex Rivera',
      candidateEmail: 'alex@example.com',
      rulesAcknowledgedAt: Date.now(),
      fullscreenVerifiedAt: Date.now(),
    });

    const startedSession = useAssessmentStore.getState().session!;
    expect(startedSession.activeQuestionId).toBe('rec-q1');
    const originalDeadline = startedSession.deadlineAt;

    await useAssessmentStore.getState().selectAttentionOption('a');
    expect(useAssessmentStore.getState().session!.questionSessions['rec-q1'].completionStatus).toBe(
      'completed'
    );

    // Switch to Task 1 and confirm untouched minimal starter fails unit tests
    await useAssessmentStore.getState().switchQuestion('rec-task-1');
    await useAssessmentStore.getState().runActiveQuestionTests();
    const initialTests =
      useAssessmentStore.getState().session!.questionSessions['rec-task-1'].testResults;
    expect(initialTests.some((t) => t.status === 'failed')).toBe(true);

    // Candidate writes real implementation
    const candidateSolution = `// Task 1 candidate implementation
import { Text, View } from 'react-native';
export type Tx = { id: string; merchant: string; amount: number; bookedAt: string };
export type TxSection = { title: string; total: number; data: Tx[] };
export function groupTransactionsByDate(transactions: readonly Tx[]): TxSection[] {
  const byDate = new Map<string, Tx[]>();
  for (const tx of transactions) {
    const key = tx.bookedAt.slice(0, 10);
    byDate.set(key, [...(byDate.get(key) ?? []), tx]);
  }
  return Array.from(byDate.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([title, data]) => ({
      title,
      total: data.reduce((sum, item) => sum + item.amount, 0),
      data,
    }));
}
export default function App() { return <View><Text>Done</Text></View>; }`;

    useAssessmentStore.getState().updateFileContent('/App.tsx', candidateSolution);

    // Switch to Task 2 and edit independently
    await useAssessmentStore.getState().switchQuestion('rec-task-2');
    useAssessmentStore
      .getState()
      .updateFileContent(
        '/App.tsx',
        '// Task 2 custom solution\nexport default function PagedList() { return null; }'
      );

    // Back to Task 1 — code preserved
    await useAssessmentStore.getState().switchQuestion('rec-task-1');
    expect(
      useAssessmentStore.getState().session!.questionSessions['rec-task-1'].files['/App.tsx']
    ).toContain('Task 1 candidate implementation');
    expect(
      useAssessmentStore.getState().session!.questionSessions['rec-task-2'].files['/App.tsx']
    ).toContain('Task 2 custom solution');
    expect(useAssessmentStore.getState().session!.deadlineAt).toBe(originalDeadline);

    // Execute tests on candidate solution
    await useAssessmentStore.getState().runActiveQuestionTests();
    const task1Tests =
      useAssessmentStore.getState().session!.questionSessions['rec-task-1'].testResults;
    expect(task1Tests.length).toBeGreaterThanOrEqual(2);
    expect(task1Tests.every((t) => t.status === 'passed')).toBe(true);

    // Reload recovery
    useAssessmentStore.setState({ session: null, hydrated: false });
    await useAssessmentStore.getState().hydrate();
    const restored = useAssessmentStore.getState().session!;
    expect(restored.activeQuestionId).toBe('rec-task-1');
    expect(restored.deadlineAt).toBe(originalDeadline);

    // Submit and verify immutable evidence snapshot stored for recruiter
    await useAssessmentStore.getState().submitAssessment('submitted');
    const conf = useAssessmentStore.getState().confirmation!;
    expect(conf.status).toBe('submitted');
    expect(conf.submissionReference).toMatch(/^CB-/);

    const detail = await platformClient.getCandidateDetail(restored.id);
    expect(detail.submission?.isImmutable).toBe(true);
    expect(
      detail.questions.find((q) => q.questionId === 'rec-task-1')?.automatedSummary.testsPassedCount
    ).toBe(2);
  });
});
