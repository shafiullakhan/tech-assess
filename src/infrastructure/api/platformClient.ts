import {
  AssessmentDefinitionRecord,
  AssessmentInvitation,
  AuditLogEntry,
  AuthoringQuestionRecord,
  CandidateEvaluationRecord,
  CandidateSessionDetail,
  CandidateSessionSummary,
  CandidateSubmissionSnapshot,
  ClipboardEventRecord,
  EventIngestionResponse,
  HeartbeatResponse,
  MonitoringEventRecord,
  MonitoringEventType,
  RecruiterDashboardOverview,
  StartSessionPayload,
  StrictAssessmentSession,
} from '../../core/api/platformContracts';
import { createSubmissionReference, createUniqueId } from '../../core/utils/id';
import { AssessmentConfig } from '../../features/assessment/domain/entities';
import {
  computeQuestionCompletionStatus,
  toCandidateConfirmation,
} from '../../features/assessment/domain/services';
import {
  DEFAULT_STRICT_MONITORING_POLICY,
  evaluateMonitoringPolicy,
} from '../../features/monitoring/domain/monitoringPolicy';
import { validateAuthoringQuestion } from '../../features/question-authoring/domain/questionValidator';
import { QuestionDefinition, QuestionType } from '../../features/questions/domain/entities';
import {
  buildAutomatedEvaluationSummary,
  computeCriterionWeightedTotal,
  validateEvaluationEvidence,
} from '../../features/recruiter-dashboard/domain/evaluationService';
import { CandidateSubmissionConfirmation } from '../../features/submissions/domain/entities';
import {
  computeDeadlineAt,
  computeRemainingMs,
  isDeadlineExpired,
} from '../../features/timer/domain/timerRules';

const LOCAL_STATE_KEY = 'codebench-platform-local-v2';

interface LocalPlatformState {
  assessments: AssessmentDefinitionRecord[];
  publishedAssessmentSnapshots: Record<string, AssessmentDefinitionRecord>;
  questions: AuthoringQuestionRecord[];
  questionVersions: Record<string, AuthoringQuestionRecord>;
  invitations: AssessmentInvitation[];
  sessions: StrictAssessmentSession[];
  submissions: Record<string, CandidateSubmissionSnapshot>;
  monitoringEvents: MonitoringEventRecord[];
  clipboardEvents: ClipboardEventRecord[];
  evaluations: Record<string, CandidateEvaluationRecord>;
  auditLogs: AuditLogEntry[];
}

function createEmptyState(): LocalPlatformState {
  return {
    assessments: [],
    publishedAssessmentSnapshots: {},
    questions: [],
    questionVersions: {},
    invitations: [],
    sessions: [],
    submissions: {},
    monitoringEvents: [],
    clipboardEvents: [],
    evaluations: {},
    auditLogs: [],
  };
}

function loadLocalState(): LocalPlatformState {
  try {
    const raw = localStorage.getItem(LOCAL_STATE_KEY);
    if (raw) {
      return JSON.parse(raw) as LocalPlatformState;
    }
  } catch {
    // Ignore malformed local storage state and initialize empty
  }
  const empty = createEmptyState();
  saveLocalState(empty);
  return empty;
}

function saveLocalState(state: LocalPlatformState): void {
  try {
    localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function appendAudit(
  state: LocalPlatformState,
  action: string,
  resourceType: AuditLogEntry['resourceType'],
  resourceId: string,
  details: string,
  actor = 'local-recruiter'
): void {
  state.auditLogs.unshift({
    id: createUniqueId('audit'),
    actor,
    action,
    resourceType,
    resourceId,
    details,
    createdAt: Date.now(),
  });
  if (state.auditLogs.length > 200) {
    state.auditLogs = state.auditLogs.slice(0, 200);
  }
}

export function toQuestionDefinition(q: AuthoringQuestionRecord): QuestionDefinition {
  return {
    id: q.id,
    partId: q.partId,
    order: q.order,
    title: q.title,
    description: q.description,
    instructions: q.instructions,
    questionType: (q.questionType || 'react-component') as QuestionType,
    framework: q.framework,
    language: q.language,
    suggestedDurationMinutes: q.suggestedDurationMinutes,
    starterFiles: q.starterFiles,
    entryFile: q.entryFile,
    dependencies: q.dependencies,
    testFiles: q.testFiles,
    completionCriteria:
      q.rubricCriteria && q.rubricCriteria.length > 0
        ? q.rubricCriteria.map((c) => `${c.name} (${c.weight}%)`)
        : q.evaluationCriteria,
    previewConfig: q.previewConfig,
    attentionComparison: q.attentionComparison,
    requiresApproachExplanation: q.requiresApproachExplanation,
  };
}

export function toAssessmentConfig(record: AssessmentDefinitionRecord): AssessmentConfig {
  return {
    id: record.id,
    title: record.title,
    roleLabel: record.roleLabel,
    description: record.description,
    mode: 'assessment',
    defaultFramework: record.framework,
    defaultLanguage: record.language,
    totalDurationMinutes: record.durationMinutes,
    parts: record.parts,
    questionIds: record.questionIds,
    recoveryPolicy: record.recoveryPolicy,
    warningThresholds: record.warningThresholds,
    resultAvailability: record.resultAvailability,
  };
}

/**
 * Local-only platform store backed by browser localStorage.
 * Starts completely empty with zero predefined assessments or sample questions.
 */
export class PlatformClient {
  async listAssessments(includeDrafts = false): Promise<AssessmentDefinitionRecord[]> {
    const state = loadLocalState();
    return includeDrafts
      ? state.assessments
      : state.assessments.filter((a) => a.status === 'published');
  }

  getAssessmentConfigSync(assessmentId: string, version?: number): AssessmentConfig | undefined {
    const state = loadLocalState();
    if (version !== undefined) {
      const snap = state.publishedAssessmentSnapshots[`${assessmentId}@v${version}`];
      if (snap) return toAssessmentConfig(snap);
    }
    const found = state.assessments.find((a) => a.id === assessmentId);
    return found ? toAssessmentConfig(found) : undefined;
  }

  getQuestionsForAssessmentSync(
    assessmentId: string,
    version?: number,
    lockedVersions?: Record<string, number>
  ): QuestionDefinition[] {
    const state = loadLocalState();
    const record =
      version !== undefined
        ? (state.publishedAssessmentSnapshots[`${assessmentId}@v${version}`] ??
          state.assessments.find((a) => a.id === assessmentId))
        : state.assessments.find((a) => a.id === assessmentId);
    if (!record) return [];

    return record.questionIds
      .map((qId) => {
        const pinnedVer = lockedVersions?.[qId];
        if (pinnedVer !== undefined) {
          const exact = state.questionVersions[`${qId}@v${pinnedVer}`];
          if (exact) return exact;
        }
        return state.questions.find((q) => q.id === qId);
      })
      .filter((q): q is AuthoringQuestionRecord => Boolean(q))
      .map(toQuestionDefinition);
  }

  async saveAssessment(record: AssessmentDefinitionRecord): Promise<AssessmentDefinitionRecord> {
    if (!record.title.trim() || record.title.trim().length < 3) {
      throw new Error('Assessment title must be at least 3 characters.');
    }
    if (!record.description.trim() || record.description.trim().length < 10) {
      throw new Error('Assessment description must be at least 10 characters.');
    }
    if (record.durationMinutes <= 0) {
      throw new Error('Total assessment duration must be positive.');
    }
    if (record.questionIds.length === 0) {
      throw new Error('Select at least one authored question before saving an assessment.');
    }

    const state = loadLocalState();
    const now = Date.now();
    const existingIdx = state.assessments.findIndex((a) => a.id === record.id);
    const existing = existingIdx >= 0 ? state.assessments[existingIdx] : undefined;

    // Pin exact versions of selected questions
    const pinnedQuestions = (record.assessmentQuestions ?? []).map((aq, idx) => {
      const latestQ = state.questions.find((q) => q.id === aq.questionId);
      return {
        ...aq,
        order: idx + 1,
        questionVersion: latestQ?.version ?? aq.questionVersion ?? 1,
      };
    });

    const totalScore = pinnedQuestions.reduce((sum, q) => sum + (q.weight || 0), 0);

    // If an assessment was published & immutable, editing creates next draft/published version
    const shouldBumpVersion = Boolean(existing?.isImmutable);
    const nextVersion = existing
      ? shouldBumpVersion
        ? existing.version + 1
        : existing.version
      : 1;
    const isPublishing = record.status === 'published';

    const nextRecord: AssessmentDefinitionRecord = {
      ...record,
      recruiterOwner: record.recruiterOwner || 'local-recruiter',
      version: nextVersion,
      isImmutable: isPublishing,
      assessmentQuestions: pinnedQuestions,
      totalScore,
      parts: [
        {
          id: 'part-2',
          title: 'Recruiter Assessment',
          subtitle: `${pinnedQuestions.length} recruiter-authored question(s)`,
          durationMinutes: record.durationMinutes,
          questionCount: pinnedQuestions.length,
        },
      ],
      publishedAt: isPublishing ? now : record.publishedAt,
      updatedAt: now,
    };

    if (existingIdx >= 0) {
      state.assessments[existingIdx] = nextRecord;
    } else {
      state.assessments.unshift(nextRecord);
    }

    if (isPublishing) {
      state.publishedAssessmentSnapshots[`${nextRecord.id}@v${nextRecord.version}`] = nextRecord;
      appendAudit(
        state,
        'assessment.published',
        'assessment',
        `${nextRecord.id}@v${nextRecord.version}`,
        `Published immutable assessment "${nextRecord.title}" v${nextRecord.version} (${nextRecord.questionIds.length} questions)`
      );
    } else {
      appendAudit(
        state,
        'assessment.saved',
        'assessment',
        `${nextRecord.id}@v${nextRecord.version}`,
        `Saved assessment "${nextRecord.title}" as ${nextRecord.status}`
      );
    }

    saveLocalState(state);
    return nextRecord;
  }

  async updateAssessmentStatus(
    id: string,
    status: AssessmentDefinitionRecord['status']
  ): Promise<AssessmentDefinitionRecord> {
    const state = loadLocalState();
    const found = state.assessments.find((a) => a.id === id);
    if (!found) throw new Error('Assessment not found');
    if (status === 'published' && found.questionIds.length === 0) {
      throw new Error('Cannot publish an assessment without selected questions.');
    }
    const now = Date.now();
    found.status = status;
    if (status === 'published') {
      found.isImmutable = true;
      found.publishedAt = found.publishedAt ?? now;
      state.publishedAssessmentSnapshots[`${found.id}@v${found.version}`] = { ...found };
    }
    found.updatedAt = now;
    appendAudit(
      state,
      `assessment.${status}`,
      'assessment',
      `${found.id}@v${found.version}`,
      `Updated assessment status to ${status}`
    );
    saveLocalState(state);
    return found;
  }

  async listQuestions(): Promise<AuthoringQuestionRecord[]> {
    return loadLocalState().questions;
  }

  async saveQuestion(record: AuthoringQuestionRecord): Promise<AuthoringQuestionRecord> {
    const state = loadLocalState();
    const existingIdx = state.questions.findIndex((q) => q.id === record.id);
    const existingIds = new Set(state.questions.map((q) => q.id));
    const validation = validateAuthoringQuestion(record, existingIds, existingIdx < 0);
    if (!validation.valid && (record.status === 'validated' || record.status === 'published')) {
      throw new Error(validation.issues.map((i) => i.message).join(' '));
    }

    const now = Date.now();
    const summaryCriteria =
      record.rubricCriteria && record.rubricCriteria.length > 0
        ? record.rubricCriteria.map((c) => `${c.name} (${c.weight}%)`)
        : record.evaluationCriteria;

    if (existingIdx < 0) {
      const fresh: AuthoringQuestionRecord = {
        ...record,
        recruiterOwner: record.recruiterOwner || 'local-recruiter',
        version: 1,
        isImmutable: record.status === 'published',
        evaluationCriteria: summaryCriteria,
        createdAt: now,
        updatedAt: now,
      };
      state.questions.unshift(fresh);
      state.questionVersions[`${fresh.id}@v${fresh.version}`] = fresh;
      appendAudit(
        state,
        fresh.status === 'published' ? 'question.published' : 'question.created',
        'question',
        `${fresh.id}@v${fresh.version}`,
        `Created question "${fresh.title}" (${fresh.status})`
      );
      saveLocalState(state);
      return fresh;
    }

    const existing = state.questions[existingIdx];
    // Preserve immutable published version in questionVersions before incrementing
    const nextVersion = existing.isImmutable ? existing.version + 1 : existing.version;
    const saved: AuthoringQuestionRecord = {
      ...record,
      recruiterOwner: record.recruiterOwner || existing.recruiterOwner || 'local-recruiter',
      version: nextVersion,
      isImmutable: record.status === 'published',
      evaluationCriteria: summaryCriteria,
      createdAt: existing.createdAt,
      updatedAt: now,
    };
    state.questions[existingIdx] = saved;
    state.questionVersions[`${saved.id}@v${saved.version}`] = saved;
    appendAudit(
      state,
      saved.status === 'published' ? 'question.published' : 'question.updated',
      'question',
      `${saved.id}@v${saved.version}`,
      `Saved question "${saved.title}" v${saved.version} (${saved.status})`
    );
    saveLocalState(state);
    return saved;
  }

  async createInvitation(
    assessmentId: string,
    candidateName: string,
    candidateEmail: string
  ): Promise<AssessmentInvitation> {
    const state = loadLocalState();
    const assessment = state.assessments.find((a) => a.id === assessmentId);
    if (!assessment) throw new Error('Assessment not found');
    const invitation: AssessmentInvitation = {
      id: createUniqueId('inv'),
      code: `CB-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      assessmentId: assessment.id,
      assessmentVersion: assessment.version,
      candidateName: candidateName.trim(),
      candidateEmail: candidateEmail.trim(),
      createdAt: Date.now(),
    };
    state.invitations.unshift(invitation);
    appendAudit(
      state,
      'invitation.created',
      'invitation',
      invitation.code,
      `Created invitation for ${invitation.candidateName} (${assessment.title} v${assessment.version})`
    );
    saveLocalState(state);
    return invitation;
  }

  async listInvitations(): Promise<AssessmentInvitation[]> {
    return loadLocalState().invitations;
  }

  async startSession(payload: StartSessionPayload): Promise<{
    session: StrictAssessmentSession;
    assessment: AssessmentDefinitionRecord;
    questions: QuestionDefinition[];
  }> {
    const state = loadLocalState();
    const assessment = state.assessments.find(
      (a) => a.id === payload.assessmentId && a.status === 'published'
    );
    if (!assessment) {
      throw new Error('Published assessment not found. Create and publish an assessment first.');
    }

    const lockedQuestionVersions: Record<string, number> = {};
    const questions = assessment.questionIds
      .map((id) => {
        const pinned = assessment.assessmentQuestions?.find((aq) => aq.questionId === id);
        const exact =
          pinned && state.questionVersions[`${id}@v${pinned.questionVersion}`]
            ? state.questionVersions[`${id}@v${pinned.questionVersion}`]
            : state.questions.find((q) => q.id === id);
        if (exact) {
          lockedQuestionVersions[id] = exact.version;
        }
        return exact;
      })
      .filter((q): q is AuthoringQuestionRecord => Boolean(q))
      .map(toQuestionDefinition);

    if (questions.length === 0) {
      throw new Error('Assessment has no available authored questions.');
    }

    const now = Date.now();
    const questionSessions: StrictAssessmentSession['questionSessions'] = {};
    questions.forEach((q, idx) => {
      questionSessions[q.id] = {
        questionId: q.id,
        files: { ...q.starterFiles, ...q.testFiles },
        activeFile: q.entryFile,
        isVisited: idx === 0,
        isModified: false,
        completionStatus: idx === 0 ? 'in-progress' : 'not-started',
        diagnostics: [],
        testResults: [],
        executionStatus: 'idle',
      };
    });

    const session: StrictAssessmentSession = {
      id: createUniqueId('sess'),
      configId: assessment.id,
      assessmentVersion: assessment.version,
      lockedQuestionVersions,
      candidateReference: `CAND-${now.toString(36).toUpperCase()}`,
      candidateName: payload.candidateName,
      candidateEmail: payload.candidateEmail,
      startedAt: now,
      deadlineAt: computeDeadlineAt(now, assessment.durationMinutes),
      rulesAcknowledgedAt: payload.rulesAcknowledgedAt,
      fullscreenVerifiedAt: payload.fullscreenVerifiedAt,
      lastHeartbeatAt: now,
      activeQuestionId: questions[0].id,
      questionSessions,
      status: 'in-progress',
      resultAvailability: assessment.resultAvailability,
      warningCount: 0,
      navigationHistory: [{ toQuestionId: questions[0].id, timestamp: now }],
      autosaveHistory: [],
      timeSpentByQuestionMs: {},
    };

    state.sessions.unshift(session);
    state.monitoringEvents.push({
      id: createUniqueId('mon'),
      sessionId: session.id,
      questionId: questions[0].id,
      eventType: 'fullscreen-entered',
      actionApplied: 'log',
      details: 'Verified fullscreen before starting timer',
      occurredAt: now,
    });
    saveLocalState(state);

    return { session, assessment, questions };
  }

  async heartbeat(sessionId: string): Promise<HeartbeatResponse> {
    const state = loadLocalState();
    const s = state.sessions.find((x) => x.id === sessionId);
    const now = Date.now();
    if (!s) throw new Error('Session not found');
    if (s.status === 'in-progress' && isDeadlineExpired(s.deadlineAt, now)) {
      s.status = 'expired';
      s.submittedAt = s.deadlineAt;
      saveLocalState(state);
    }
    return {
      ok: s.status === 'in-progress',
      serverTime: now,
      deadlineAt: s.deadlineAt,
      remainingMs: computeRemainingMs(s.deadlineAt, now),
      status: s.status,
    };
  }

  async ingestMonitoringEvent(
    sessionId: string,
    payload: {
      eventType: MonitoringEventType;
      questionId?: string;
      details?: string;
      clipboardAction?: ClipboardEventRecord['actionType'];
      sourceQuestionId?: string;
    }
  ): Promise<EventIngestionResponse> {
    const state = loadLocalState();
    const s = state.sessions.find((x) => x.id === sessionId);
    if (!s) throw new Error('Session not found');
    if (s.status !== 'in-progress') {
      return {
        accepted: false,
        actionApplied: 'invalidate',
        sessionStatus: s.status,
        warningCount: s.warningCount,
        invalidationReason: s.invalidationReason,
      };
    }

    const assessment = state.assessments.find((a) => a.id === s.configId);
    const policy = assessment?.monitoringPolicy ?? DEFAULT_STRICT_MONITORING_POLICY;
    const result = evaluateMonitoringPolicy(policy, payload.eventType, s.warningCount);

    const now = Date.now();
    s.warningCount = result.nextWarningCount;
    if (result.shouldInvalidate) {
      s.status = result.actionApplied === 'terminate' ? 'terminated' : 'invalidated';
      s.invalidatedAt = now;
      s.invalidationReason = `${payload.eventType}: ${payload.details ?? 'Policy violation'}`;
    }

    state.monitoringEvents.push({
      id: createUniqueId('mon'),
      sessionId: s.id,
      questionId: payload.questionId,
      eventType: payload.eventType,
      actionApplied: result.actionApplied,
      details: payload.details ?? payload.eventType,
      occurredAt: now,
    });

    if (payload.clipboardAction && payload.questionId) {
      state.clipboardEvents.push({
        id: createUniqueId('clip'),
        sessionId: s.id,
        questionId: payload.questionId,
        sourceQuestionId: payload.sourceQuestionId,
        actionType: payload.clipboardAction,
        occurredAt: now,
      });
    }

    saveLocalState(state);
    return {
      accepted: true,
      actionApplied: result.actionApplied,
      sessionStatus: s.status,
      warningCount: s.warningCount,
      invalidationReason: s.invalidationReason,
    };
  }

  async saveQuestionDraft(
    sessionId: string,
    questionId: string,
    draft: {
      files?: Record<string, string>;
      activeFile?: string;
      selectedOptionId?: string;
      approachExplanation?: string;
      diagnostics?: StrictAssessmentSession['questionSessions'][string]['diagnostics'];
      testResults?: StrictAssessmentSession['questionSessions'][string]['testResults'];
      executionStatus?: StrictAssessmentSession['questionSessions'][string]['executionStatus'];
    }
  ): Promise<void> {
    const state = loadLocalState();
    const s = state.sessions.find((x) => x.id === sessionId);
    if (!s || s.status !== 'in-progress') return;
    const qs = s.questionSessions[questionId];
    if (!qs) return;

    const ver = s.lockedQuestionVersions?.[questionId];
    const qDef =
      (ver !== undefined ? state.questionVersions[`${questionId}@v${ver}`] : undefined) ??
      state.questions.find((q) => q.id === questionId);

    const now = Date.now();
    const nextQ = {
      ...qs,
      files: draft.files ?? qs.files,
      activeFile: draft.activeFile ?? qs.activeFile,
      selectedOptionId: draft.selectedOptionId ?? qs.selectedOptionId,
      approachExplanation: draft.approachExplanation ?? qs.approachExplanation,
      diagnostics: draft.diagnostics ?? qs.diagnostics,
      testResults: draft.testResults ?? qs.testResults,
      executionStatus: draft.executionStatus ?? qs.executionStatus,
      isVisited: true,
      isModified: true,
      lastSavedAt: now,
    };
    if (qDef) {
      nextQ.completionStatus = computeQuestionCompletionStatus(toQuestionDefinition(qDef), nextQ);
    }
    s.activeQuestionId = questionId;
    s.questionSessions[questionId] = nextQ;
    s.autosaveHistory = [
      ...s.autosaveHistory.slice(-49),
      { questionId, savedAt: now, fileCount: Object.keys(nextQ.files).length },
    ];
    saveLocalState(state);
  }

  async submitSession(
    sessionId: string,
    latestSession?: StrictAssessmentSession
  ): Promise<CandidateSubmissionConfirmation> {
    const state = loadLocalState();
    const s = state.sessions.find((x) => x.id === sessionId);
    if (!s) throw new Error('Session not found');
    if (s.status === 'invalidated' || s.status === 'terminated') {
      throw new Error('Invalidated or terminated assessment sessions cannot be submitted.');
    }

    // Sync final diagnostics, test results, and file snapshots from workspace
    if (latestSession) {
      s.questionSessions = latestSession.questionSessions;
      s.timeSpentByQuestionMs = latestSession.timeSpentByQuestionMs ?? s.timeSpentByQuestionMs;
      s.navigationHistory = latestSession.navigationHistory ?? s.navigationHistory;
    }

    const assessment = state.assessments.find((a) => a.id === s.configId)!;
    const now = Date.now();
    if (s.status === 'in-progress') {
      s.status = isDeadlineExpired(s.deadlineAt, now) ? 'expired' : 'submitted';
      s.submittedAt = s.status === 'expired' ? s.deadlineAt : now;
      s.submissionReference = createSubmissionReference(s.id);
    }

    // Preserve immutable submission evidence snapshot once
    if (!state.submissions[s.id]) {
      state.submissions[s.id] = {
        submissionId: createUniqueId('sub'),
        sessionId: s.id,
        submissionReference: s.submissionReference ?? createSubmissionReference(s.id),
        assessmentId: s.configId,
        assessmentVersion: s.assessmentVersion ?? assessment.version,
        candidateName: s.candidateName,
        candidateReference: s.candidateReference,
        submittedAt: s.submittedAt ?? now,
        isImmutable: true,
        questionSnapshots: Object.values(s.questionSessions).map((qs) => {
          const ver = s.lockedQuestionVersions?.[qs.questionId] ?? 1;
          const qDef =
            state.questionVersions[`${qs.questionId}@v${ver}`] ??
            state.questions.find((q) => q.id === qs.questionId);
          return {
            questionId: qs.questionId,
            questionVersion: ver,
            title: qDef?.title ?? qs.questionId,
            files: { ...qs.files },
            selectedOptionId: qs.selectedOptionId,
            approachExplanation: qs.approachExplanation,
            diagnostics: [...qs.diagnostics],
            testResults: [...qs.testResults],
            executionStatus: qs.executionStatus,
            executionLogs: [],
            runtimeErrors: qs.diagnostics
              .filter((d) => d.source === 'runtime' && d.severity === 'error')
              .map((d) => d.message),
          };
        }),
      };
    }

    saveLocalState(state);
    return toCandidateConfirmation(s, toAssessmentConfig(assessment));
  }

  async getRecruiterDashboard(
    page = 1,
    pageSize = 20,
    search = '',
    status = ''
  ): Promise<{
    overview: RecruiterDashboardOverview;
    total: number;
    items: CandidateSessionSummary[];
  }> {
    const state = loadLocalState();
    const summaries: CandidateSessionSummary[] = state.sessions.map((s) => {
      const assessment = state.assessments.find((a) => a.id === s.configId);
      const evs = state.monitoringEvents.filter((e) => e.sessionId === s.id);
      const violations = evs.filter((e) => e.actionApplied !== 'log').length;
      const evalRec = state.evaluations[s.id];
      const endTs = s.submittedAt ?? s.invalidatedAt ?? Date.now();
      return {
        sessionId: s.id,
        candidateName: s.candidateName,
        candidateReference: s.candidateReference,
        assessmentId: s.configId,
        assessmentVersion: s.assessmentVersion ?? assessment?.version ?? 1,
        assessmentTitle: assessment?.title ?? s.configId,
        status: s.status,
        startedAt: s.startedAt,
        submittedAt: s.submittedAt,
        timeConsumedMinutes: Math.max(0, Math.round((endTs - s.startedAt) / 60_000)),
        monitoringStatus:
          s.status === 'invalidated' ? 'invalidated' : violations > 0 ? 'warnings' : 'clean',
        violationCount: violations,
        reviewStatus: evalRec ? 'completed' : 'pending',
        recommendation: evalRec?.recommendation,
        totalWeightedScore: evalRec?.totalWeightedScore,
      };
    });

    const filtered = summaries.filter((item) => {
      if (status && item.status !== status) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.candidateName.toLowerCase().includes(q) ||
          item.candidateReference.toLowerCase().includes(q) ||
          item.assessmentTitle.toLowerCase().includes(q)
        );
      }
      return true;
    });

    const start = (Math.max(1, page) - 1) * pageSize;
    return {
      overview: {
        totalAssessmentsCreated: state.assessments.length,
        draftAssessments: state.assessments.filter((a) => a.status === 'draft').length,
        publishedAssessments: state.assessments.filter((a) => a.status === 'published').length,
        activeSessions: summaries.filter((s) => s.status === 'in-progress').length,
        completedSessions: summaries.filter((s) => s.status === 'submitted').length,
        invalidatedSessions: summaries.filter((s) => s.status === 'invalidated').length,
        expiredSessions: summaries.filter((s) => s.status === 'expired').length,
        pendingReviews: summaries.filter(
          (s) => s.status === 'submitted' && s.reviewStatus === 'pending'
        ).length,
        recentSubmissions: summaries.slice(0, 5),
      },
      total: filtered.length,
      items: filtered.slice(start, start + pageSize),
    };
  }

  async getCandidateDetail(sessionId: string): Promise<CandidateSessionDetail> {
    const state = loadLocalState();
    const s = state.sessions.find((x) => x.id === sessionId);
    if (!s) throw new Error('Session not found');

    const assessment = state.assessments.find((a) => a.id === s.configId);
    const submission = state.submissions[sessionId];
    const monitoringEvents = state.monitoringEvents.filter((e) => e.sessionId === sessionId);
    const clipboardEvents = state.clipboardEvents.filter((e) => e.sessionId === sessionId);
    const violations = monitoringEvents.filter((e) => e.actionApplied !== 'log').length;
    const evalRec = state.evaluations[sessionId];
    const endTs = s.submittedAt ?? s.invalidatedAt ?? Date.now();

    const questionEntries = submission
      ? submission.questionSnapshots.map((snap) => {
          const qs = s.questionSessions[snap.questionId];
          const qDef =
            state.questionVersions[`${snap.questionId}@v${snap.questionVersion}`] ??
            state.questions.find((q) => q.id === snap.questionId);
          return {
            questionId: snap.questionId,
            questionVersion: snap.questionVersion,
            title: snap.title,
            partId: qDef?.partId ?? ('part-2' as const),
            questionType: qDef?.questionType ?? ('' as const),
            completionStatus: qs?.completionStatus ?? ('completed' as const),
            timeSpentSeconds: Math.round((s.timeSpentByQuestionMs[snap.questionId] ?? 0) / 1000),
            files: snap.files,
            selectedOptionId: snap.selectedOptionId,
            approachExplanation: snap.approachExplanation,
            diagnostics: snap.diagnostics,
            testResults: snap.testResults,
            executionStatus: snap.executionStatus,
            rubricCriteria: qDef?.rubricCriteria ?? [],
            automatedSummary: buildAutomatedEvaluationSummary(
              snap.diagnostics,
              snap.testResults,
              snap.executionStatus,
              snap.executionLogs
            ),
          };
        })
      : Object.values(s.questionSessions).map((qs) => {
          const ver = s.lockedQuestionVersions?.[qs.questionId] ?? 1;
          const qDef =
            state.questionVersions[`${qs.questionId}@v${ver}`] ??
            state.questions.find((q) => q.id === qs.questionId);
          return {
            questionId: qs.questionId,
            questionVersion: ver,
            title: qDef?.title ?? qs.questionId,
            partId: qDef?.partId ?? ('part-2' as const),
            questionType: qDef?.questionType ?? ('' as const),
            completionStatus: qs.completionStatus,
            timeSpentSeconds: Math.round((s.timeSpentByQuestionMs[qs.questionId] ?? 0) / 1000),
            files: qs.files,
            selectedOptionId: qs.selectedOptionId,
            approachExplanation: qs.approachExplanation,
            diagnostics: qs.diagnostics,
            testResults: qs.testResults,
            executionStatus: qs.executionStatus,
            rubricCriteria: qDef?.rubricCriteria ?? [],
            automatedSummary: buildAutomatedEvaluationSummary(
              qs.diagnostics,
              qs.testResults,
              qs.executionStatus
            ),
          };
        });

    return {
      summary: {
        sessionId: s.id,
        candidateName: s.candidateName,
        candidateReference: s.candidateReference,
        assessmentId: s.configId,
        assessmentVersion: s.assessmentVersion ?? assessment?.version ?? 1,
        assessmentTitle: assessment?.title ?? s.configId,
        status: s.status,
        startedAt: s.startedAt,
        submittedAt: s.submittedAt,
        timeConsumedMinutes: Math.max(0, Math.round((endTs - s.startedAt) / 60_000)),
        monitoringStatus:
          s.status === 'invalidated' ? 'invalidated' : violations > 0 ? 'warnings' : 'clean',
        violationCount: violations,
        reviewStatus: evalRec ? 'completed' : 'pending',
        recommendation: evalRec?.recommendation,
        totalWeightedScore: evalRec?.totalWeightedScore,
      },
      submission,
      questions: questionEntries,
      monitoringEvents,
      clipboardEvents,
      navigationHistory: s.navigationHistory,
      autosaveHistory: s.autosaveHistory,
      evaluation: evalRec,
    };
  }

  async saveEvaluation(
    sessionId: string,
    payload: Omit<
      CandidateEvaluationRecord,
      'submissionId' | 'sessionId' | 'totalWeightedScore' | 'updatedAt'
    >
  ): Promise<CandidateEvaluationRecord> {
    const check = validateEvaluationEvidence(payload.criterionScores);
    if (!check.valid) {
      throw new Error(check.errors.join(' '));
    }

    const state = loadLocalState();
    const submission = state.submissions[sessionId];
    const { normalizedScore } = computeCriterionWeightedTotal(payload.criterionScores);

    const record: CandidateEvaluationRecord = {
      ...payload,
      submissionId: submission?.submissionId ?? sessionId,
      sessionId,
      totalWeightedScore: normalizedScore,
      updatedAt: Date.now(),
    };

    state.evaluations[sessionId] = record;
    appendAudit(
      state,
      'evaluation.saved',
      'evaluation',
      record.submissionId,
      `Evaluated session ${sessionId} (${record.recommendation}, ${record.totalWeightedScore}%)`
    );
    saveLocalState(state);
    return record;
  }

  async listAuditLogs(): Promise<AuditLogEntry[]> {
    return loadLocalState().auditLogs;
  }
}

export const platformClient = new PlatformClient();
