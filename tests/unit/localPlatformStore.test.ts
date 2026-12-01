import { beforeEach, describe, expect, it } from 'vitest';
import { AuthoringQuestionRecord } from '../../src/core/api/platformContracts';
import { DEFAULT_STRICT_MONITORING_POLICY } from '../../src/features/monitoring/domain/monitoringPolicy';
import { DEFAULT_TIMER_THRESHOLDS } from '../../src/features/timer/domain/timerRules';
import { PlatformClient } from '../../src/infrastructure/api/platformClient';

async function seedCustomAssessment(client: PlatformClient) {
  const now = Date.now();
  const q1: AuthoringQuestionRecord = {
    id: 'rec-orders-list',
    version: 1,
    status: 'published',
    isImmutable: true,
    partId: 'part-2',
    order: 1,
    title: 'Orders SectionList Grouping',
    description: 'Group orders cleanly by date descending.',
    instructions: ['Implement groupOrdersByDate'],
    questionType: 'list-performance',
    difficulty: 'senior',
    framework: 'react-native',
    language: 'typescript',
    suggestedDurationMinutes: 20,
    points: 50,
    entryFile: '/App.tsx',
    starterFiles: { '/App.tsx': 'export function groupOrdersByDate() { return []; }' },
    dependencies: { react: '18.3.1' },
    testFiles: {
      '/App.test.tsx': 'describe("orders", () => { it("ok", () => expect(true).toBe(true)); });',
    },
    expectedBehavior: 'Returns descending daily sections.',
    rubricCriteria: [
      {
        id: 'crit-func',
        name: 'Functional correctness',
        description: 'Accurate grouping and sorting',
        weight: 60,
        expectedBehavior: 'Descending date order',
        requiredEdgeCases: ['Empty input'],
        evaluationGuidance: 'Accept any clean Map or reduce solution',
        mode: 'hybrid',
      },
      {
        id: 'crit-arch',
        name: 'Code quality & types',
        description: 'Readable immutable TypeScript',
        weight: 40,
        expectedBehavior: 'Strong typing',
        requiredEdgeCases: [],
        evaluationGuidance: 'Review structure',
        mode: 'human',
      },
    ],
    evaluationCriteria: ['Functional correctness (60%)', 'Code quality & types (40%)'],
    visibility: 'assessment',
    createdAt: now,
    updatedAt: now,
  };

  await client.saveQuestion(q1);
  await client.saveAssessment({
    id: 'assess-orders',
    version: 1,
    status: 'published',
    title: 'React Native Orders Evaluation',
    roleLabel: 'Senior React Native',
    description: 'Custom recruiter assessment.',
    framework: 'react-native',
    language: 'typescript',
    durationMinutes: 30,
    parts: [],
    questionIds: ['rec-orders-list'],
    assessmentQuestions: [
      {
        questionId: 'rec-orders-list',
        questionVersion: 1,
        order: 1,
        weight: 50,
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
}

describe('Local Platform Store (Recruiter-Authored Empty State, Versioning & Evidence Traceability)', () => {
  let client: PlatformClient;

  beforeEach(() => {
    localStorage.clear();
    client = new PlatformClient();
  });

  it('starts completely empty with zero predefined assessments or default questions', async () => {
    expect(await client.listAssessments(true)).toHaveLength(0);
    expect(await client.listQuestions()).toHaveLength(0);
    const dash = await client.getRecruiterDashboard();
    expect(dash.overview.totalAssessmentsCreated).toBe(0);
    expect(dash.items).toHaveLength(0);
  });

  it('preserves immutable submission snapshots, enforces evidence references, and never invents unexecuted test results', async () => {
    await seedCustomAssessment(client);

    const now = Date.now();
    const { session } = await client.startSession({
      assessmentId: 'assess-orders',
      candidateName: 'Alex Rivera',
      candidateEmail: 'alex@example.com',
      rulesAcknowledgedAt: now,
      fullscreenVerifiedAt: now,
    });

    await client.saveQuestionDraft(session.id, 'rec-orders-list', {
      files: { '/App.tsx': 'export function groupOrdersByDate(items = []) { return items; }' },
      activeFile: '/App.tsx',
      approachExplanation: 'Iterative pass using Map.',
    });

    const confirmation = await client.submitSession(session.id);
    expect(confirmation.submissionReference).toMatch(/^CB-/);
    expect((confirmation as unknown as Record<string, unknown>).score).toBeUndefined();

    const detail = await client.getCandidateDetail(session.id);
    expect(detail.summary.status).toBe('submitted');
    expect(detail.submission?.isImmutable).toBe(true);
    expect(detail.questions[0].automatedSummary.testsExecuted).toBe(false);

    // Reject saving evaluation without evidence reference
    await expect(
      client.saveEvaluation(session.id, {
        assessmentId: 'assess-orders',
        assessmentVersion: 1,
        automatedByQuestion: {},
        criterionScores: [
          {
            questionId: 'rec-orders-list',
            criterionId: 'crit-func',
            criterionName: 'Functional correctness',
            weight: 100,
            scorePercent: 85,
            weightedContribution: 85,
            evaluationSource: 'human',
            evidenceType: 'source-code',
            evidenceReference: '',
            justification: 'Clean implementation',
          },
        ],
        humanJudgement: {
          architecture: 'Clear',
          readability: 'Good',
          maintainability: 'Good',
          problemSolvingApproach: 'Sound',
          tradeoffsAndAlternativeApproaches: 'Valid alternative',
        },
        recommendation: 'Hire',
        reviewerNotes: [],
      })
    ).rejects.toThrow(/evidence reference/i);

    const savedEval = await client.saveEvaluation(session.id, {
      assessmentId: 'assess-orders',
      assessmentVersion: 1,
      automatedByQuestion: {
        'rec-orders-list': detail.questions[0].automatedSummary,
      },
      criterionScores: [
        {
          questionId: 'rec-orders-list',
          criterionId: 'crit-func',
          criterionName: 'Functional correctness',
          weight: 60,
          scorePercent: 90,
          weightedContribution: 54,
          evaluationSource: 'human',
          evidenceType: 'source-code',
          evidenceReference: '/App.tsx#L1',
          justification: 'Candidate approach solves requirement cleanly.',
        },
        {
          questionId: 'rec-orders-list',
          criterionId: 'crit-arch',
          criterionName: 'Code quality & types',
          weight: 40,
          scorePercent: 80,
          weightedContribution: 32,
          evaluationSource: 'human',
          evidenceType: 'reviewer-observation',
          evidenceReference: '/App.tsx#L1',
          justification: 'Readable structure.',
        },
      ],
      humanJudgement: {
        architecture: 'Clean function design',
        readability: 'High readability',
        maintainability: 'Maintainable',
        problemSolvingApproach: 'Map-based grouping',
        tradeoffsAndAlternativeApproaches: 'Alternative valid solution accepted without penalty',
      },
      recommendation: 'Hire',
      reviewerNotes: [{ id: 'n1', author: 'Recruiter', note: 'Approved', createdAt: now }],
    });

    expect(savedEval.totalWeightedScore).toBe(86);
    expect((await client.listAuditLogs()).length).toBeGreaterThanOrEqual(3);
  });

  it('invalidates active session on strict monitoring violation and blocks submission', async () => {
    await seedCustomAssessment(client);

    const now = Date.now();
    const { session } = await client.startSession({
      assessmentId: 'assess-orders',
      candidateName: 'Jordan Lee',
      candidateEmail: 'jordan@example.com',
      rulesAcknowledgedAt: now,
      fullscreenVerifiedAt: now,
    });

    const eventResp = await client.ingestMonitoringEvent(session.id, {
      eventType: 'tab-switch',
      questionId: 'rec-orders-list',
      details: 'Switched browser tab',
    });

    expect(eventResp.actionApplied).toBe('invalidate');
    expect(eventResp.sessionStatus).toBe('invalidated');

    await expect(client.submitSession(session.id)).rejects.toThrow(/Invalidated or terminated/i);
  });

  it('maintains immutable published assessment and question versions across edits', async () => {
    await seedCustomAssessment(client);
    const qs = await client.listQuestions();
    const v2Q = await client.saveQuestion({ ...qs[0], title: 'Orders SectionList Grouping v2' });
    expect(v2Q.version).toBe(2);

    const assessments = await client.listAssessments(true);
    const v2A = await client.saveAssessment({
      ...assessments[0],
      title: 'React Native Orders Evaluation v2',
      status: 'draft',
    });
    expect(v2A.version).toBe(2);
    // Original published v1 snapshot stays pinned in publishedAssessmentSnapshots
    expect(client.getAssessmentConfigSync('assess-orders', 1)?.title).toBe(
      'React Native Orders Evaluation'
    );
  });
});
