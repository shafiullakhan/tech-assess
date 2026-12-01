import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FlaskConical,
  Play,
  ShieldAlert,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { platformClient, toAssessmentConfig } from '../../../infrastructure/api/platformClient';
import { ResizeHandle } from '../../../shared/components/ResizeHandle';
import { SettingsModal } from '../../../shared/components/SettingsModal';
import { BUILTIN_SNIPPETS } from '../../../shared/data/snippets';
import { EditorSessionManager } from '../../code-editor/domain/editorSessionManager';
import { MonacoCodeEditor } from '../../code-editor/presentation/MonacoCodeEditor';
import { ExecutionOutputPanel } from '../../code-execution/presentation/ExecutionOutputPanel';
import { DiagnosticsView } from '../../diagnostics/presentation/DiagnosticsView';
import { useAssessmentMonitor } from '../../monitoring/application/useAssessmentMonitor';
import { DEFAULT_STRICT_MONITORING_POLICY } from '../../monitoring/domain/monitoringPolicy';
import { AssessmentPartId } from '../../questions/domain/entities';
import { QuestionNavigator } from '../../questions/presentation/QuestionNavigator';
import { QuestionPromptPanel } from '../../questions/presentation/QuestionPromptPanel';
import { TestRunnerPanel } from '../../unit-testing/presentation/TestRunnerPanel';
import { DEFAULT_TIMER_THRESHOLDS } from '../../timer/domain/timerRules';
import { OutputPanelTab, useAssessmentStore } from '../application/useAssessmentStore';
import { AssessmentHeader } from './AssessmentHeader';

/**
 * Primary coding assessment workspace coordinating question navigation, prompt guidance,
 * independent Monaco editor sessions, strict monitoring, clipboard isolation,
 * diagnostics, execution preview, and unit testing.
 */
export function AssessmentWorkspace() {
  const session = useAssessmentStore((s) => s.session)!;
  const activeAssessmentMeta = useAssessmentStore((s) => s.activeAssessmentMeta);
  const activeQuestions = useAssessmentStore((s) => s.activeQuestions);
  const preferences = useAssessmentStore((s) => s.preferences);
  const customSnippets = useAssessmentStore((s) => s.customSnippets);
  const activeOutputTab = useAssessmentStore((s) => s.activeOutputTab);
  const outputOpen = useAssessmentStore((s) => s.outputOpen);
  const consoleLogs = useAssessmentStore((s) => s.consoleLogs);
  const importDiagnosticsByFile = useAssessmentStore((s) => s.importDiagnosticsByFile);
  const eslintDiagnosticsByFile = useAssessmentStore((s) => s.eslintDiagnosticsByFile);
  const isRunningTests = useAssessmentStore((s) => s.isRunningTests);
  const previewNonce = useAssessmentStore((s) => s.previewNonce);
  const pendingCursorJump = useAssessmentStore((s) => s.pendingCursorJump);
  const warningCount = useAssessmentStore((s) => s.warningCount);
  const statusBanner = useAssessmentStore((s) => s.statusBanner);

  const switchQuestion = useAssessmentStore((s) => s.switchQuestion);
  const goToPreviousQuestion = useAssessmentStore((s) => s.goToPreviousQuestion);
  const goToNextQuestion = useAssessmentStore((s) => s.goToNextQuestion);
  const submitAssessment = useAssessmentStore((s) => s.submitAssessment);
  const resetSession = useAssessmentStore((s) => s.resetSession);
  const recordMonitoringDeviation = useAssessmentStore((s) => s.recordMonitoringDeviation);
  const syncHeartbeat = useAssessmentStore((s) => s.syncHeartbeat);
  const selectFile = useAssessmentStore((s) => s.selectFile);
  const updateFileContent = useAssessmentStore((s) => s.updateFileContent);
  const selectAttentionOption = useAssessmentStore((s) => s.selectAttentionOption);
  const updateApproachExplanation = useAssessmentStore((s) => s.updateApproachExplanation);
  const formatActiveFile = useAssessmentStore((s) => s.formatActiveFile);
  const organizeActiveImports = useAssessmentStore((s) => s.organizeActiveImports);
  const jumpToLocation = useAssessmentStore((s) => s.jumpToLocation);
  const setTsDiagnosticsForFile = useAssessmentStore((s) => s.setTsDiagnosticsForFile);
  const recomputeActiveQuestionDiagnostics = useAssessmentStore(
    (s) => s.recomputeActiveQuestionDiagnostics
  );
  const setExecutionStatus = useAssessmentStore((s) => s.setExecutionStatus);
  const triggerRun = useAssessmentStore((s) => s.triggerRun);
  const addConsoleLog = useAssessmentStore((s) => s.addConsoleLog);
  const clearConsoleLogs = useAssessmentStore((s) => s.clearConsoleLogs);
  const runActiveQuestionTests = useAssessmentStore((s) => s.runActiveQuestionTests);
  const updatePreferences = useAssessmentStore((s) => s.updatePreferences);
  const setActiveOutputTab = useAssessmentStore((s) => s.setActiveOutputTab);
  const setOutputOpen = useAssessmentStore((s) => s.setOutputOpen);

  const [partFilter, setPartFilter] = useState<AssessmentPartId | 'all'>('all');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [outputWidth, setOutputWidth] = useState(430);
  const [syntaxCheckedAt, setSyntaxCheckedAt] = useState<number | null>(null);
  const [clipboardNotice, setClipboardNotice] = useState<string | null>(null);

  const resolvedConfig = activeAssessmentMeta
    ? toAssessmentConfig(activeAssessmentMeta)
    : (platformClient.getAssessmentConfigSync(session.configId) ?? {
        id: session.configId,
        title: 'Recruiter Assessment',
        roleLabel: 'Candidate',
        description: '',
        mode: 'assessment' as const,
        defaultFramework: 'react-native' as const,
        defaultLanguage: 'typescript' as const,
        totalDurationMinutes: 60,
        parts: [],
        questionIds: [],
        recoveryPolicy: 'restore-last-question' as const,
        warningThresholds: DEFAULT_TIMER_THRESHOLDS,
        resultAvailability: 'manual' as const,
      });
  const config = resolvedConfig;

  const monitoringPolicy =
    activeAssessmentMeta?.monitoringPolicy ?? DEFAULT_STRICT_MONITORING_POLICY;
  const clipboardPolicy = activeAssessmentMeta?.clipboardPolicy ?? 'strict-question-scoped';

  const handleMonitoringEvent = useCallback(
    (eventType: Parameters<typeof recordMonitoringDeviation>[0], details: string) => {
      void recordMonitoringDeviation(eventType, details);
    },
    [recordMonitoringDeviation]
  );

  const { isFullscreen, isOnline } = useAssessmentMonitor({
    enabled: session.status === 'in-progress' && Boolean(activeAssessmentMeta),
    policy: monitoringPolicy,
    onEvent: handleMonitoringEvent,
  });

  useEffect(() => {
    if (session.status !== 'in-progress' || !activeAssessmentMeta) return;
    const id = window.setInterval(() => {
      void syncHeartbeat();
    }, 15_000);
    return () => window.clearInterval(id);
  }, [session.status, activeAssessmentMeta, syncHeartbeat]);

  const questions = useMemo(
    () =>
      activeQuestions.length > 0
        ? activeQuestions
        : platformClient.getQuestionsForAssessmentSync(config.id),
    [activeQuestions, config.id]
  );
  const activeQuestion = questions.find((q) => q.id === session.activeQuestionId) ?? questions[0];
  const activeQSession = session.questionSessions[activeQuestion.id];

  const files = EditorSessionManager.getFiles(activeQSession);
  const activeFile = EditorSessionManager.getActiveFile(activeQSession);
  const allSnippets = useMemo(() => [...BUILTIN_SNIPPETS, ...customSnippets], [customSnippets]);

  const diagnostics = activeQSession?.diagnostics ?? [];
  const errorCount = diagnostics.filter((d) => d.severity === 'error').length;
  const warnCount = diagnostics.filter((d) => d.severity === 'warning').length;
  const testResults = activeQSession?.testResults ?? [];
  const hasTests = Object.keys(activeQuestion.testFiles).length > 0;
  const isDark = preferences.theme === 'dark';

  const handleCheckSyntax = () => {
    recomputeActiveQuestionDiagnostics();
    setSyntaxCheckedAt(Date.now());
    if (diagnostics.length > 0) {
      setActiveOutputTab('diagnostics');
    }
  };

  const outputTabs: Array<{ id: OutputPanelTab; label: string }> = [
    { id: 'preview', label: 'Preview' },
    { id: 'diagnostics', label: `Diagnostics (${diagnostics.length})` },
    { id: 'tests', label: `Tests (${testResults.length})` },
    { id: 'console', label: `Console (${consoleLogs.length})` },
    { id: 'docs', label: 'RN Web Notes' },
  ];

  return (
    <div
      className={`h-screen w-screen flex flex-col overflow-hidden ${
        isDark ? 'bg-[#111215] text-[#e4e4e7]' : 'bg-[#f1f5f9] text-gray-900'
      }`}
    >
      <AssessmentHeader
        config={config}
        session={session}
        activeQuestion={activeQuestion}
        lastSavedAt={activeQSession?.lastSavedAt}
        isDark={isDark}
        outputOpen={outputOpen}
        isFullscreen={isFullscreen}
        isOnline={isOnline}
        warningCount={warningCount}
        strictMode={Boolean(activeAssessmentMeta && monitoringPolicy.strictFullscreen)}
        onToggleOutput={() => setOutputOpen(!outputOpen)}
        onToggleTheme={() => updatePreferences({ theme: isDark ? 'light' : 'dark' })}
        onOpenSettings={() => setSettingsOpen(true)}
        onSubmit={(reason) => void submitAssessment(reason)}
      />

      {(clipboardNotice || (warningCount > 0 && statusBanner)) && (
        <div className="px-4 py-1.5 bg-amber-500/15 border-b border-amber-500/30 text-amber-300 text-xs flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>{clipboardNotice || statusBanner}</span>
          </span>
          {clipboardNotice && (
            <button
              type="button"
              onClick={() => setClipboardNotice(null)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Main Responsive Assessment Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 p-3 overflow-hidden">
        {/* Left Panel: Question Navigator & Prompt */}
        <aside
          aria-label="Assessment questions and instructions"
          className={`w-full lg:w-[390px] xl:w-[420px] max-h-[42vh] lg:max-h-none shrink-0 rounded-xl border p-4 overflow-y-auto space-y-5 ${
            isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200 shadow-xs'
          }`}
        >
          <QuestionNavigator
            config={config}
            questions={questions}
            session={session}
            activePartFilter={partFilter}
            onPartFilterChange={setPartFilter}
            onSelectQuestion={(id) => {
              setClipboardNotice(null);
              void switchQuestion(id);
            }}
            onPrevious={() => {
              setClipboardNotice(null);
              void goToPreviousQuestion();
            }}
            onNext={() => {
              setClipboardNotice(null);
              void goToNextQuestion();
            }}
            isDark={isDark}
          />

          <div className="border-t border-current/10 pt-4">
            <QuestionPromptPanel
              question={activeQuestion}
              questionSession={activeQSession}
              onSelectAttentionOption={(optId) => void selectAttentionOption(optId)}
              onChangeApproachExplanation={updateApproachExplanation}
              isDark={isDark}
            />
          </div>
        </aside>

        {/* Centre Panel: Monaco Code Editor + Action Bar */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-2.5 overflow-hidden">
          <MonacoCodeEditor
            questionId={activeQuestion.id}
            framework={activeQuestion.framework}
            language={activeQuestion.language}
            files={files}
            activeFile={activeFile}
            dependencies={activeQuestion.dependencies}
            preferences={preferences}
            snippets={allSnippets}
            importDiagnosticsByFile={importDiagnosticsByFile}
            eslintDiagnosticsByFile={eslintDiagnosticsByFile}
            pendingCursorJump={pendingCursorJump}
            readOnly={session.status !== 'in-progress'}
            clipboardPolicy={clipboardPolicy}
            onClipboardEvent={(actionType, sourceQuestionId) => {
              if (actionType === 'external-paste-blocked') {
                setClipboardNotice('External clipboard paste is blocked in assessment mode.');
                void recordMonitoringDeviation(
                  'external-paste',
                  'Blocked external paste attempt',
                  actionType
                );
              } else if (actionType === 'cross-question-paste-blocked') {
                setClipboardNotice(
                  'Cross-question clipboard transfer is blocked in assessment mode.'
                );
                void recordMonitoringDeviation(
                  'cross-question-paste',
                  'Blocked cross-question paste attempt',
                  actionType,
                  sourceQuestionId
                );
              } else if (actionType === 'drop-blocked') {
                setClipboardNotice('External drag-and-drop insertion is blocked.');
                void recordMonitoringDeviation(
                  'external-drop',
                  'Blocked external drag-and-drop insertion',
                  actionType
                );
              }
            }}
            onSelectFile={selectFile}
            onUpdateFile={updateFileContent}
            onTsDiagnosticsChange={setTsDiagnosticsForFile}
            onJumpToLocation={jumpToLocation}
            onSaveShortcut={() => {
              if (preferences.autoFormatOnSave) {
                void formatActiveFile();
              }
            }}
            onFormatShortcut={() => void formatActiveFile()}
            onOrganizeImportsShortcut={organizeActiveImports}
            onRunShortcut={triggerRun}
            getLiveContext={() => {
              const st = useAssessmentStore.getState();
              const sess = st.session;
              const qId = sess?.activeQuestionId ?? activeQuestion.id;
              const qDef = questions.find((q) => q.id === qId) ?? activeQuestion;
              const qS = sess?.questionSessions[qId];
              return {
                framework: qDef.framework,
                language: qDef.language,
                dependencies: qDef.dependencies,
                files: qS?.files ?? {},
                snippets: [...BUILTIN_SNIPPETS, ...st.customSnippets],
                autoImportOnSnippet: st.preferences.autoImportOnSnippet,
              };
            }}
          />

          {/* Clean Action Bar */}
          <div
            className={`px-3.5 py-2 rounded-xl border flex items-center justify-between gap-2 flex-wrap shrink-0 ${
              isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200'
            }`}
          >
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleCheckSyntax}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  isDark
                    ? 'border-[#3f3f46] bg-[#1f2026] hover:bg-[#2a2c34] text-white'
                    : 'border-gray-300 bg-gray-50 hover:bg-gray-100 text-gray-900'
                }`}
              >
                Check syntax
              </button>

              <button
                type="button"
                onClick={() => void formatActiveFile()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs opacity-80 hover:opacity-100 hover:bg-current/10 transition cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5 text-sky-400" />
                <span>Format</span>
              </button>

              <button
                type="button"
                onClick={organizeActiveImports}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs opacity-80 hover:opacity-100 hover:bg-current/10 transition cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">Organize imports</span>
              </button>

              {activeQuestion.previewConfig?.enabled && (
                <button
                  type="button"
                  onClick={triggerRun}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30 transition cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>Run</span>
                </button>
              )}

              {hasTests && (
                <button
                  type="button"
                  onClick={() => void runActiveQuestionTests()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600/20 text-blue-400 hover:bg-blue-600/30 transition cursor-pointer"
                >
                  <FlaskConical className="w-3.5 h-3.5" />
                  <span>Run Tests</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setActiveOutputTab('diagnostics')}
              className="inline-flex items-center gap-1.5 text-xs cursor-pointer"
            >
              {errorCount === 0 && warnCount === 0 ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{syntaxCheckedAt ? 'Syntax clean' : 'Ready'}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-amber-400">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>
                    {errorCount} errors, {warnCount} warnings
                  </span>
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Output Panel */}
        {outputOpen && (
          <>
            <div className="hidden lg:flex">
              <ResizeHandle
                direction="vertical"
                isDark={isDark}
                onResize={(delta) => setOutputWidth((w) => Math.max(300, Math.min(700, w - delta)))}
              />
            </div>
            <aside
              aria-label="Execution output and diagnostics"
              style={{ width: outputWidth }}
              className={`max-w-full shrink-0 rounded-xl border flex flex-col overflow-hidden ${
                isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200 shadow-xs'
              }`}
            >
              <div className="h-9 px-2 flex items-center justify-between border-b border-current/10 shrink-0">
                <div className="flex items-center gap-1 overflow-x-auto">
                  {outputTabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveOutputTab(tab.id)}
                      className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                        activeOutputTab === tab.id
                          ? isDark
                            ? 'bg-white text-gray-900 font-semibold'
                            : 'bg-gray-900 text-white font-semibold'
                          : 'opacity-70 hover:opacity-100'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setOutputOpen(false)}
                  aria-label="Close output panel"
                  className="p-1 rounded opacity-60 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-hidden">
                {activeOutputTab === 'preview' && (
                  <ExecutionOutputPanel
                    questionId={activeQuestion.id}
                    framework={activeQuestion.framework}
                    language={activeQuestion.language}
                    files={files}
                    dependencies={activeQuestion.dependencies}
                    previewNonce={previewNonce}
                    isDark={isDark}
                    executionStatus={activeQSession?.executionStatus ?? 'idle'}
                    onExecutionStatusChange={setExecutionStatus}
                    onConsoleLog={addConsoleLog}
                    onRerun={triggerRun}
                  />
                )}

                {activeOutputTab === 'diagnostics' && (
                  <DiagnosticsView
                    diagnostics={diagnostics}
                    files={files}
                    framework={activeQuestion.framework}
                    isDark={isDark}
                    onJumpToLocation={jumpToLocation}
                    onUpdateFile={updateFileContent}
                    onOrganizeImports={organizeActiveImports}
                  />
                )}

                {activeOutputTab === 'tests' && (
                  <TestRunnerPanel
                    testResults={testResults}
                    isRunning={isRunningTests}
                    hasTestFiles={hasTests}
                    onRunTests={() => void runActiveQuestionTests()}
                  />
                )}

                {activeOutputTab === 'console' && (
                  <div className="flex flex-col h-full text-xs">
                    <div className="px-3 py-2 flex items-center justify-between border-b border-current/10">
                      <span className="font-semibold">Console Output</span>
                      <button
                        type="button"
                        onClick={clearConsoleLogs}
                        className="inline-flex items-center gap-1 opacity-70 hover:opacity-100 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Clear</span>
                      </button>
                    </div>
                    <div className="flex-1 overflow-y-auto p-2.5 font-mono space-y-1">
                      {consoleLogs.length === 0 ? (
                        <div className="opacity-55 p-2">No console output yet.</div>
                      ) : (
                        consoleLogs.map((entry) => (
                          <div
                            key={entry.id}
                            className={`px-2 py-1 rounded ${
                              entry.level === 'error'
                                ? 'bg-rose-500/10 text-rose-400'
                                : entry.level === 'warn'
                                  ? 'bg-amber-500/10 text-amber-300'
                                  : ''
                            }`}
                          >
                            {entry.message}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {activeOutputTab === 'docs' && (
                  <div className="h-full overflow-y-auto p-3.5 text-xs space-y-3 leading-relaxed">
                    <h3 className="font-bold text-sm">React Native Web Browser Execution Scope</h3>
                    <p className="opacity-85">
                      Browser preview renders React Native primitives via{' '}
                      <code>react-native-web</code> (<code>View</code>, <code>Text</code>,{' '}
                      <code>FlatList</code>, <code>SectionList</code>, <code>Pressable</code>,{' '}
                      <code>RefreshControl</code>, <code>ActivityIndicator</code>,{' '}
                      <code>StyleSheet</code>).
                    </p>
                    <p className="opacity-85">
                      Native device modules such as Camera, Biometrics, Push Notifications,
                      Bluetooth, and native SQLite bridges require a native build and do not execute
                      inside browser sandboxes.
                    </p>
                  </div>
                )}
              </div>
            </aside>
          </>
        )}
      </div>

      <SettingsModal
        open={settingsOpen}
        preferences={preferences}
        onUpdatePreferences={updatePreferences}
        onResetSession={resetSession}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
