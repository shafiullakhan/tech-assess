import { create } from 'zustand';
import { findAssessmentConfigById } from '../../../app/config/assessmentConfigs';
import {
  AssessmentDefinitionRecord,
  ClipboardEventRecord,
  MonitoringEventType,
  StartSessionPayload,
  StrictAssessmentSession,
} from '../../../core/api/platformContracts';
import {
  ConsoleEntry,
  Diagnostic,
  EditorPreferences,
  SnippetDefinition,
} from '../../../core/types/common';
import { DEFAULT_STRICT_MONITORING_POLICY } from '../../monitoring/domain/monitoringPolicy';
import {
  DEFAULT_PREFERENCES,
  loadCustomSnippets,
  loadEditorPreferences,
  saveEditorPreferences,
} from '../../../shared/services/preferencesStorage';
import { platformClient, toAssessmentConfig } from '../../../infrastructure/api/platformClient';
import { ExecutionStatus } from '../../code-execution/domain/executionTypes';
import { EditorSessionManager } from '../../code-editor/domain/editorSessionManager';
import { analyzeQuestionFiles } from '../../diagnostics/domain/diagnosticService';
import {
  organizeImports,
  removeUnusedImports,
} from '../../diagnostics/infrastructure/astImportAnalyzer';
import { formatCodeWithPrettier } from '../../diagnostics/infrastructure/prettierFormatter';
import { QuestionDefinition } from '../../questions/domain/entities';
import { getQuestionsByIds } from '../../questions/domain/questionSetRegistry';
import { CandidateSubmissionConfirmation } from '../../submissions/domain/entities';
import { runWorkspaceTests } from '../../unit-testing/infrastructure/browserTestRunner';
import {
  AssessmentConfig,
  AssessmentSession,
  AssessmentSessionRepository,
  QuestionSession,
} from '../domain/entities';
import { computeQuestionCompletionStatus, toCandidateConfirmation } from '../domain/services';
import { IndexedDbAssessmentRepository } from '../infrastructure/indexedDbAssessmentRepository';
import { RecoverSessionUseCase } from './recoverSessionUseCase';
import { StartAssessmentUseCase } from './startAssessmentUseCase';
import { SubmitAssessmentUseCase } from './submitAssessmentUseCase';
import { SwitchQuestionUseCase } from './switchQuestionUseCase';

export interface PendingCursorJump {
  filePath: string;
  line: number;
  column: number;
  nonce: number;
}

export type OutputPanelTab = 'preview' | 'diagnostics' | 'tests' | 'console' | 'docs';

interface AssessmentStoreState {
  hydrated: boolean;
  session: AssessmentSession | null;
  activeAssessmentMeta: AssessmentDefinitionRecord | null;
  activeQuestions: QuestionDefinition[];
  confirmation: CandidateSubmissionConfirmation | null;
  terminatedInfo: { reason: string; candidateReference: string } | null;
  preferences: EditorPreferences;
  customSnippets: SnippetDefinition[];

  // Transient UI state (explicitly not persisted into AssessmentSession)
  activeOutputTab: OutputPanelTab;
  outputOpen: boolean;
  consoleLogs: ConsoleEntry[];
  tsDiagnosticsByFile: Record<string, Diagnostic[]>;
  importDiagnosticsByFile: Record<string, Diagnostic[]>;
  eslintDiagnosticsByFile: Record<string, Diagnostic[]>;
  isRunningTests: boolean;
  previewNonce: number;
  pendingCursorJump: PendingCursorJump | null;
  statusBanner: string | null;
  warningCount: number;

  // Lifecycle & orchestration actions
  hydrate: () => Promise<void>;
  startAssessment: (configId: string) => Promise<void>;
  startAuthorizedAssessment: (payload: StartSessionPayload) => Promise<void>;
  switchQuestion: (questionId: string) => Promise<void>;
  goToPreviousQuestion: () => Promise<void>;
  goToNextQuestion: () => Promise<void>;
  submitAssessment: (reason?: 'submitted' | 'expired') => Promise<void>;
  recordMonitoringDeviation: (
    eventType: MonitoringEventType,
    details: string,
    clipboardAction?: ClipboardEventRecord['actionType'],
    sourceQuestionId?: string
  ) => Promise<void>;
  syncHeartbeat: () => Promise<void>;
  resetSession: () => Promise<void>;
  clearConfirmationToHome: () => void;

  // Per-question editor & answer actions
  selectFile: (filePath: string) => void;
  updateFileContent: (filePath: string, content: string) => void;
  selectAttentionOption: (optionId: string) => Promise<void>;
  updateApproachExplanation: (text: string) => void;
  formatActiveFile: () => Promise<void>;
  organizeActiveImports: () => void;
  removeUnusedActiveImports: () => void;
  jumpToLocation: (filePath: string, line: number, column?: number) => void;

  // Diagnostics, execution, and unit testing
  setTsDiagnosticsForFile: (filePath: string, items: Diagnostic[]) => void;
  recomputeActiveQuestionDiagnostics: () => void;
  setExecutionStatus: (status: ExecutionStatus) => void;
  triggerRun: () => void;
  addConsoleLog: (level: ConsoleEntry['level'], message: string) => void;
  clearConsoleLogs: () => void;
  runActiveQuestionTests: () => Promise<void>;

  // Preferences & UI layout
  updatePreferences: (patch: Partial<EditorPreferences>) => void;
  setActiveOutputTab: (tab: OutputPanelTab) => void;
  setOutputOpen: (open: boolean) => void;
}

let repository: AssessmentSessionRepository = new IndexedDbAssessmentRepository();
let autosaveTimer: number | null = null;
let questionEnteredAt = Date.now();

/**
 * Allows tests to inject an in-memory repository without touching IndexedDB.
 */
export function setAssessmentRepositoryForTesting(repo: AssessmentSessionRepository): void {
  repository = repo;
}

function resolveAssessmentConfig(
  configId: string,
  meta?: AssessmentDefinitionRecord | null
): AssessmentConfig {
  if (meta && meta.id === configId) {
    return toAssessmentConfig(meta);
  }
  const fromPlatform = platformClient.getAssessmentConfigSync(configId);
  if (fromPlatform) return fromPlatform;
  const fallback = findAssessmentConfigById(configId);
  if (fallback) return fallback;
  throw new Error(`Assessment "${configId}" not found. Recruiters must create assessments first.`);
}

function getQuestionsMapForState(state: AssessmentStoreState): {
  config: AssessmentConfig;
  questions: QuestionDefinition[];
  byId: Map<string, QuestionDefinition>;
} {
  const session = state.session!;
  const config = resolveAssessmentConfig(session.configId, state.activeAssessmentMeta);
  const questions =
    state.activeQuestions.length > 0
      ? state.activeQuestions
      : getQuestionsByIds(
          config.questionIds,
          platformClient.getQuestionsForAssessmentSync(config.id)
        );
  const byId = new Map(questions.map((q) => [q.id, q]));
  return { config, questions, byId };
}

function scheduleDebouncedSave(get: () => AssessmentStoreState) {
  if (autosaveTimer !== null) {
    window.clearTimeout(autosaveTimer);
  }
  autosaveTimer = window.setTimeout(() => {
    const current = get().session;
    if (current && current.status === 'in-progress') {
      void repository.saveSession(current);
      const activeQ = current.questionSessions[current.activeQuestionId];
      if (activeQ && get().activeAssessmentMeta) {
        void platformClient.saveQuestionDraft(current.id, current.activeQuestionId, {
          files: activeQ.files,
          activeFile: activeQ.activeFile,
          selectedOptionId: activeQ.selectedOptionId,
          approachExplanation: activeQ.approachExplanation,
          diagnostics: activeQ.diagnostics,
          testResults: activeQ.testResults,
          executionStatus: activeQ.executionStatus,
        });
      }
    }
  }, 400);
}

function mergeQuestionDiagnostics(
  files: Record<string, string>,
  tsByFile: Record<string, Diagnostic[]>,
  importByFile: Record<string, Diagnostic[]>,
  eslintByFile: Record<string, Diagnostic[]>
): Diagnostic[] {
  const all: Diagnostic[] = [];
  for (const path of Object.keys(files)) {
    all.push(
      ...(importByFile[path] ?? []),
      ...(tsByFile[path] ?? []),
      ...(eslintByFile[path] ?? [])
    );
  }
  return all;
}

export const useAssessmentStore = create<AssessmentStoreState>((set, get) => ({
  hydrated: false,
  session: null,
  activeAssessmentMeta: null,
  activeQuestions: [],
  confirmation: null,
  terminatedInfo: null,
  preferences: DEFAULT_PREFERENCES,
  customSnippets: [],

  activeOutputTab: 'preview',
  outputOpen: false,
  consoleLogs: [],
  tsDiagnosticsByFile: {},
  importDiagnosticsByFile: {},
  eslintDiagnosticsByFile: {},
  isRunningTests: false,
  previewNonce: 1,
  pendingCursorJump: null,
  statusBanner: null,
  warningCount: 0,

  hydrate: async () => {
    const [preferences, customSnippets] = await Promise.all([
      loadEditorPreferences(),
      loadCustomSnippets(),
    ]);

    const recoverUseCase = new RecoverSessionUseCase(repository);
    const getConfigForRecovery = (id: string) => {
      const cfg = platformClient.getAssessmentConfigSync(id) ?? findAssessmentConfigById(id);
      if (cfg) return cfg;
      return {
        id,
        title: 'Recovered Assessment',
        roleLabel: 'Candidate Assessment',
        description: '',
        mode: 'assessment' as const,
        defaultFramework: 'react-native' as const,
        defaultLanguage: 'typescript' as const,
        totalDurationMinutes: 60,
        parts: [],
        questionIds: [],
        recoveryPolicy: 'restore-last-question' as const,
        warningThresholds: { warningMs: 600_000, criticalMs: 180_000 },
        resultAvailability: 'manual' as const,
      };
    };
    const getQuestionsForRecovery = (ids: readonly string[]) => {
      const recoveredSession = sessionFromIdsHelper(ids);
      return recoveredSession;
    };
    function sessionFromIdsHelper(ids: readonly string[]) {
      const firstId = ids[0];
      void firstId;
      return getQuestionsByIds(ids);
    }
    const recovered = await recoverUseCase.execute(getConfigForRecovery, getQuestionsForRecovery);

    if (recovered && recovered.status !== 'in-progress') {
      const config = getConfigForRecovery(recovered.configId);
      set({
        hydrated: true,
        preferences,
        customSnippets,
        session: null,
        confirmation: toCandidateConfirmation(recovered, config),
      });
      return;
    }

    const strictRecovered = recovered as Partial<StrictAssessmentSession> | null;
    const activeQuestions = recovered
      ? platformClient.getQuestionsForAssessmentSync(
          recovered.configId,
          strictRecovered?.assessmentVersion,
          strictRecovered?.lockedQuestionVersions
        )
      : [];
    questionEnteredAt = Date.now();

    set({
      hydrated: true,
      preferences,
      customSnippets,
      session: recovered,
      activeQuestions,
      confirmation: null,
      terminatedInfo: null,
    });

    if (recovered) {
      get().recomputeActiveQuestionDiagnostics();
    }
  },

  startAssessment: async (configId) => {
    const config = resolveAssessmentConfig(configId, get().activeAssessmentMeta);
    const questions = platformClient.getQuestionsForAssessmentSync(config.id);
    if (questions.length === 0) {
      throw new Error(`No authored questions found for assessment "${config.title}".`);
    }
    const startUseCase = new StartAssessmentUseCase(repository);
    const session = await startUseCase.execute(config, questions);
    questionEnteredAt = Date.now();

    set({
      session,
      activeAssessmentMeta: null,
      activeQuestions: questions,
      confirmation: null,
      terminatedInfo: null,
      warningCount: 0,
      consoleLogs: [],
      tsDiagnosticsByFile: {},
      importDiagnosticsByFile: {},
      eslintDiagnosticsByFile: {},
      previewNonce: get().previewNonce + 1,
      statusBanner: `Started ${config.title}`,
    });

    get().recomputeActiveQuestionDiagnostics();
  },

  startAuthorizedAssessment: async (payload) => {
    const { session, assessment, questions } = await platformClient.startSession(payload);
    await repository.saveSession(session);
    questionEnteredAt = Date.now();

    set({
      session,
      activeAssessmentMeta: assessment,
      activeQuestions: questions,
      confirmation: null,
      terminatedInfo: null,
      warningCount: 0,
      consoleLogs: [],
      tsDiagnosticsByFile: {},
      importDiagnosticsByFile: {},
      eslintDiagnosticsByFile: {},
      previewNonce: get().previewNonce + 1,
      statusBanner: `Started ${assessment.title}`,
    });

    get().recomputeActiveQuestionDiagnostics();
  },

  switchQuestion: async (targetQuestionId) => {
    const current = get().session;
    if (!current || current.status !== 'in-progress') return;

    const now = Date.now();
    const { byId } = getQuestionsMapForState(get());
    const switchUseCase = new SwitchQuestionUseCase(repository);
    const nextSession = await switchUseCase.execute(current, targetQuestionId, byId, now);

    // Track per-question elapsed time & navigation history when StrictAssessmentSession fields exist
    const strict = nextSession as Partial<StrictAssessmentSession>;
    if (strict.timeSpentByQuestionMs) {
      const prevId = current.activeQuestionId;
      strict.timeSpentByQuestionMs[prevId] =
        (strict.timeSpentByQuestionMs[prevId] ?? 0) + Math.max(0, now - questionEnteredAt);
    }
    if (Array.isArray(strict.navigationHistory) && targetQuestionId !== current.activeQuestionId) {
      strict.navigationHistory = [
        ...strict.navigationHistory,
        {
          fromQuestionId: current.activeQuestionId,
          toQuestionId: targetQuestionId,
          timestamp: now,
        },
      ];
    }
    questionEnteredAt = now;

    set({
      session: nextSession,
      tsDiagnosticsByFile: {},
      importDiagnosticsByFile: {},
      eslintDiagnosticsByFile: {},
      consoleLogs: [],
      previewNonce: get().previewNonce + 1,
    });

    get().recomputeActiveQuestionDiagnostics();
  },

  goToPreviousQuestion: async () => {
    const current = get().session;
    if (!current) return;
    const { questions } = getQuestionsMapForState(get());
    const idx = questions.findIndex((q) => q.id === current.activeQuestionId);
    if (idx > 0) {
      await get().switchQuestion(questions[idx - 1].id);
    }
  },

  goToNextQuestion: async () => {
    const current = get().session;
    if (!current) return;
    const { questions } = getQuestionsMapForState(get());
    const idx = questions.findIndex((q) => q.id === current.activeQuestionId);
    if (idx >= 0 && idx < questions.length - 1) {
      await get().switchQuestion(questions[idx + 1].id);
    }
  },

  recordMonitoringDeviation: async (eventType, details, clipboardAction, sourceQuestionId) => {
    const current = get().session;
    if (!current || current.status !== 'in-progress') return;

    try {
      const resp = await platformClient.ingestMonitoringEvent(current.id, {
        eventType,
        questionId: current.activeQuestionId,
        details,
        clipboardAction,
        sourceQuestionId,
      });

      if (resp.sessionStatus === 'invalidated' || resp.sessionStatus === 'terminated') {
        const candidateRef =
          (current as Partial<StrictAssessmentSession>).candidateReference ?? current.id;
        await repository.clearActiveSession();
        if (document.fullscreenElement && document.exitFullscreen) {
          void document.exitFullscreen().catch(() => {});
        }
        set({
          session: { ...current, status: 'expired' },
          warningCount: resp.warningCount,
          terminatedInfo: {
            reason: resp.invalidationReason || `${eventType}: ${details}`,
            candidateReference: candidateRef,
          },
          statusBanner: 'Session terminated due to assessment monitoring policy',
        });
        return;
      }

      if (resp.actionApplied === 'warn') {
        set({
          warningCount: resp.warningCount,
          statusBanner: `Monitoring warning (${resp.warningCount}): ${details}`,
        });
      }
    } catch {
      // Fallback safely without dropping active candidate state on transient network glitch
    }
  },

  syncHeartbeat: async () => {
    const current = get().session;
    if (!current || current.status !== 'in-progress' || !get().activeAssessmentMeta) return;
    try {
      const hb = await platformClient.heartbeat(current.id);
      if (hb.status === 'expired') {
        await get().submitAssessment('expired');
      } else if (hb.status === 'invalidated' || hb.status === 'terminated') {
        const candidateRef =
          (current as Partial<StrictAssessmentSession>).candidateReference ?? current.id;
        await repository.clearActiveSession();
        set({
          terminatedInfo: {
            reason: 'Session marked invalid by server',
            candidateReference: candidateRef,
          },
        });
      }
    } catch {
      // Transient offline heartbeat errors are tolerated locally
    }
  },

  submitAssessment: async (reason = 'submitted') => {
    const state = get();
    const current = state.session;
    if (!current || state.terminatedInfo) return;

    if (current.status !== 'in-progress') {
      if (!state.confirmation) {
        const config = resolveAssessmentConfig(current.configId, state.activeAssessmentMeta);
        set({ confirmation: toCandidateConfirmation(current, config) });
      }
      return;
    }

    const { config, byId } = getQuestionsMapForState(state);

    if (state.activeAssessmentMeta) {
      const activeQ = current.questionSessions[current.activeQuestionId];
      if (activeQ) {
        await platformClient.saveQuestionDraft(current.id, current.activeQuestionId, {
          files: activeQ.files,
          activeFile: activeQ.activeFile,
          selectedOptionId: activeQ.selectedOptionId,
          approachExplanation: activeQ.approachExplanation,
          diagnostics: activeQ.diagnostics,
          testResults: activeQ.testResults,
          executionStatus: activeQ.executionStatus,
        });
      }
      const confirmation = await platformClient.submitSession(
        current.id,
        current as StrictAssessmentSession
      );
      await repository.clearActiveSession();
      if (document.fullscreenElement && document.exitFullscreen) {
        void document.exitFullscreen().catch(() => {});
      }
      set({
        session: { ...current, status: reason },
        confirmation,
        statusBanner: reason === 'expired' ? 'Assessment time expired' : 'Assessment submitted',
      });
      return;
    }

    const submitUseCase = new SubmitAssessmentUseCase(repository);
    const { session: finalized, confirmation } = await submitUseCase.execute(
      current,
      config,
      byId,
      reason
    );

    if (document.fullscreenElement && document.exitFullscreen) {
      void document.exitFullscreen().catch(() => {});
    }

    set({
      session: finalized,
      confirmation,
      statusBanner: reason === 'expired' ? 'Assessment time expired' : 'Assessment submitted',
    });
  },

  resetSession: async () => {
    if (autosaveTimer !== null) {
      window.clearTimeout(autosaveTimer);
      autosaveTimer = null;
    }
    await repository.clearActiveSession();
    set({
      session: null,
      activeAssessmentMeta: null,
      activeQuestions: [],
      confirmation: null,
      terminatedInfo: null,
      warningCount: 0,
      consoleLogs: [],
      tsDiagnosticsByFile: {},
      importDiagnosticsByFile: {},
      eslintDiagnosticsByFile: {},
      statusBanner: null,
    });
  },

  clearConfirmationToHome: () => {
    set({
      session: null,
      activeAssessmentMeta: null,
      activeQuestions: [],
      confirmation: null,
      terminatedInfo: null,
      warningCount: 0,
      consoleLogs: [],
      statusBanner: null,
    });
  },

  selectFile: (filePath) => {
    const current = get().session;
    if (!current) return;
    const qSess = current.questionSessions[current.activeQuestionId];
    if (!qSess) return;

    const updatedQ = EditorSessionManager.selectFile(qSess, filePath);
    const nextSession: AssessmentSession = {
      ...current,
      questionSessions: {
        ...current.questionSessions,
        [current.activeQuestionId]: updatedQ,
      },
    };
    set({ session: nextSession });
    scheduleDebouncedSave(get);
  },

  updateFileContent: (filePath, content) => {
    const state = get();
    const current = state.session;
    if (!current || current.status !== 'in-progress' || state.terminatedInfo) return;
    const qId = current.activeQuestionId;
    const qSess = current.questionSessions[qId];
    if (!qSess) return;

    const { byId } = getQuestionsMapForState(state);
    const qDef = byId.get(qId);
    const edited = EditorSessionManager.updateFile(qSess, filePath, content);
    const completionStatus = qDef
      ? computeQuestionCompletionStatus(qDef, edited)
      : edited.completionStatus;

    const nextQ: QuestionSession = {
      ...edited,
      completionStatus,
    };

    set({
      session: {
        ...current,
        questionSessions: {
          ...current.questionSessions,
          [qId]: nextQ,
        },
      },
    });

    get().recomputeActiveQuestionDiagnostics();
    scheduleDebouncedSave(get);
  },

  selectAttentionOption: async (optionId) => {
    const state = get();
    const current = state.session;
    if (!current || current.status !== 'in-progress' || state.terminatedInfo) return;
    const qId = current.activeQuestionId;
    const qSess = current.questionSessions[qId];
    if (!qSess) return;

    const { byId } = getQuestionsMapForState(state);
    const qDef = byId.get(qId);
    const now = Date.now();

    const updatedQ: QuestionSession = {
      ...qSess,
      isVisited: true,
      isModified: true,
      selectedOptionId: optionId,
      lastSavedAt: now,
      completionStatus: 'completed',
    };

    if (qDef) {
      updatedQ.completionStatus = computeQuestionCompletionStatus(qDef, updatedQ);
    }

    const nextSession: AssessmentSession = {
      ...current,
      questionSessions: {
        ...current.questionSessions,
        [qId]: updatedQ,
      },
    };

    set({ session: nextSession });
    await repository.saveSession(nextSession);
    if (state.activeAssessmentMeta) {
      await platformClient.saveQuestionDraft(current.id, qId, {
        selectedOptionId: optionId,
      });
    }
  },

  updateApproachExplanation: (text) => {
    const state = get();
    const current = state.session;
    if (!current || current.status !== 'in-progress' || state.terminatedInfo) return;
    const qId = current.activeQuestionId;
    const qSess = current.questionSessions[qId];
    if (!qSess) return;

    const { byId } = getQuestionsMapForState(state);
    const qDef = byId.get(qId);
    const now = Date.now();

    const updated: QuestionSession = {
      ...qSess,
      approachExplanation: text,
      isModified: true,
      lastSavedAt: now,
    };
    if (qDef) {
      updated.completionStatus = computeQuestionCompletionStatus(qDef, updated);
    }

    set({
      session: {
        ...current,
        questionSessions: {
          ...current.questionSessions,
          [qId]: updated,
        },
      },
    });
    scheduleDebouncedSave(get);
  },

  formatActiveFile: async () => {
    const current = get().session;
    if (!current || get().terminatedInfo) return;
    const qSess = current.questionSessions[current.activeQuestionId];
    if (!qSess) return;

    const activeFile = EditorSessionManager.getActiveFile(qSess);
    const code = qSess.files[activeFile];
    if (code === undefined) return;

    const result = await formatCodeWithPrettier(code, activeFile, get().preferences.tabSize);
    if (result.error) {
      set({ statusBanner: `Formatter error: ${result.error}` });
      return;
    }
    if (result.changed) {
      get().updateFileContent(activeFile, result.formatted);
      set({ statusBanner: `Formatted ${activeFile}` });
    }
  },

  organizeActiveImports: () => {
    const current = get().session;
    if (!current || get().terminatedInfo) return;
    const qSess = current.questionSessions[current.activeQuestionId];
    if (!qSess) return;

    const activeFile = EditorSessionManager.getActiveFile(qSess);
    const code = qSess.files[activeFile];
    if (!code) return;

    const organized = organizeImports(code, activeFile);
    if (organized !== code) {
      get().updateFileContent(activeFile, organized);
      set({ statusBanner: `Organized imports in ${activeFile}` });
    }
  },

  removeUnusedActiveImports: () => {
    const current = get().session;
    if (!current || get().terminatedInfo) return;
    const qSess = current.questionSessions[current.activeQuestionId];
    if (!qSess) return;

    const activeFile = EditorSessionManager.getActiveFile(qSess);
    const code = qSess.files[activeFile];
    if (!code) return;

    const cleaned = removeUnusedImports(code, activeFile);
    if (cleaned !== code) {
      get().updateFileContent(activeFile, cleaned);
      set({ statusBanner: `Removed unused imports in ${activeFile}` });
    }
  },

  jumpToLocation: (filePath, line, column = 1) => {
    const current = get().session;
    if (!current) return;
    get().selectFile(filePath);
    set({
      pendingCursorJump: {
        filePath,
        line,
        column,
        nonce: Date.now() + Math.random(),
      },
    });
  },

  setTsDiagnosticsForFile: (filePath, items) => {
    const state = get();
    const current = state.session;
    if (!current) return;
    const qId = current.activeQuestionId;
    const qSess = current.questionSessions[qId];
    if (!qSess) return;

    const nextTs = {
      ...state.tsDiagnosticsByFile,
      [filePath]: items,
    };

    const merged = mergeQuestionDiagnostics(
      qSess.files,
      nextTs,
      state.importDiagnosticsByFile,
      state.eslintDiagnosticsByFile
    );

    set({
      tsDiagnosticsByFile: nextTs,
      session: {
        ...current,
        questionSessions: {
          ...current.questionSessions,
          [qId]: {
            ...qSess,
            diagnostics: merged,
          },
        },
      },
    });
  },

  recomputeActiveQuestionDiagnostics: () => {
    const state = get();
    const current = state.session;
    if (!current) return;
    const qId = current.activeQuestionId;
    const qSess = current.questionSessions[qId];
    if (!qSess) return;

    const { byId } = getQuestionsMapForState(state);
    const qDef = byId.get(qId);
    if (!qDef) return;

    const { importByFile, eslintByFile } = analyzeQuestionFiles(
      qSess.files,
      qDef.framework,
      qDef.dependencies,
      state.preferences.eslintEnabled
    );

    const merged = mergeQuestionDiagnostics(
      qSess.files,
      state.tsDiagnosticsByFile,
      importByFile,
      eslintByFile
    );

    set({
      importDiagnosticsByFile: importByFile,
      eslintDiagnosticsByFile: eslintByFile,
      session: {
        ...current,
        questionSessions: {
          ...current.questionSessions,
          [qId]: {
            ...qSess,
            diagnostics: merged,
          },
        },
      },
    });
  },

  setExecutionStatus: (status) => {
    const current = get().session;
    if (!current) return;
    const qId = current.activeQuestionId;
    const qSess = current.questionSessions[qId];
    if (!qSess || qSess.executionStatus === status) return;

    set({
      session: {
        ...current,
        questionSessions: {
          ...current.questionSessions,
          [qId]: {
            ...qSess,
            executionStatus: status,
          },
        },
      },
    });
  },

  triggerRun: () => {
    if (get().terminatedInfo) return;
    set((state) => ({
      previewNonce: state.previewNonce + 1,
      outputOpen: true,
      activeOutputTab: 'preview',
      statusBanner: 'Running code preview',
    }));
  },

  addConsoleLog: (level, message) => {
    set((state) => ({
      consoleLogs: [
        ...state.consoleLogs.slice(-199),
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          level,
          message,
          timestamp: Date.now(),
        },
      ],
    }));
  },

  clearConsoleLogs: () => set({ consoleLogs: [] }),

  runActiveQuestionTests: async () => {
    const state = get();
    const current = state.session;
    if (!current || state.terminatedInfo) return;
    const qId = current.activeQuestionId;
    const qSess = current.questionSessions[qId];
    if (!qSess) return;

    set({ isRunningTests: true, outputOpen: true, activeOutputTab: 'tests' });

    const results = await runWorkspaceTests(qSess.files);

    const now = Date.now();
    const latest = get().session;
    if (!latest || !latest.questionSessions[qId]) {
      set({ isRunningTests: false });
      return;
    }

    const updatedSession: AssessmentSession = {
      ...latest,
      questionSessions: {
        ...latest.questionSessions,
        [qId]: {
          ...latest.questionSessions[qId],
          testResults: results,
          lastSavedAt: now,
        },
      },
    };

    set({
      isRunningTests: false,
      session: updatedSession,
      statusBanner:
        results.length === 0
          ? 'No unit tests configured for this question'
          : `Tests: ${results.filter((r) => r.status === 'passed').length}/${results.length} passed`,
    });

    if (updatedSession.status === 'in-progress') {
      await repository.saveSession(updatedSession);
    }
  },

  updatePreferences: (patch) => {
    set((state) => {
      const next = { ...state.preferences, ...patch };
      void saveEditorPreferences(next);
      return { preferences: next };
    });
    if (patch.eslintEnabled !== undefined) {
      get().recomputeActiveQuestionDiagnostics();
    }
  },

  setActiveOutputTab: (tab) => set({ activeOutputTab: tab, outputOpen: true }),
  setOutputOpen: (open) => set({ outputOpen: open }),
}));

export const DEFAULT_POLICY_REF = DEFAULT_STRICT_MONITORING_POLICY;
