import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Code2,
  FlaskConical,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { Diagnostic, EditorPreferences, TestResult } from '../../../core/types/common';
import { formatCodeWithPrettier } from '../../diagnostics/infrastructure/prettierFormatter';
import { ExecutionOutputPanel } from '../../code-execution/presentation/ExecutionOutputPanel';
import { MonacoCodeEditor } from '../../code-editor/presentation/MonacoCodeEditor';
import { analyzeQuestionFiles } from '../../diagnostics/domain/diagnosticService';
import { DiagnosticsView } from '../../diagnostics/presentation/DiagnosticsView';
import { runWorkspaceTests } from '../../unit-testing/infrastructure/browserTestRunner';
import { TestRunnerPanel } from '../../unit-testing/presentation/TestRunnerPanel';
import { BUILTIN_SNIPPETS } from '../../../shared/data/snippets';
import { PRACTICE_EXERCISES, PRACTICE_TUTORIAL_STEPS } from '../domain/practiceScenarios';

interface PracticePortalProps {
  preferences: EditorPreferences;
  onExit: () => void;
}

type PracticeStage = 'welcome' | 'workspace' | 'completed';

const PRACTICE_DEPENDENCIES = {
  react: '18.3.1',
  'react-dom': '18.3.1',
  'react-native-web': '0.19.13',
};

function createInitialFiles(): Record<string, Record<string, string>> {
  const map: Record<string, Record<string, string>> = {};
  for (const ex of PRACTICE_EXERCISES) {
    map[ex.id] = { ...ex.starterFiles };
  }
  return map;
}

function createInitialActiveFiles(): Record<string, string> {
  const map: Record<string, string> = {};
  for (const ex of PRACTICE_EXERCISES) {
    map[ex.id] = ex.entryFile;
  }
  return map;
}

/**
 * Simplified 3-5 minute guided Practice environment (/tech-assess/practice).
 * Completely isolated from assessment timers, strict monitoring, clipboard restrictions,
 * and recruiter evaluation storage.
 */
export function PracticePortal({ preferences, onExit }: PracticePortalProps) {
  const [stage, setStage] = useState<PracticeStage>('welcome');
  const [tutorialStepIndex, setTutorialStepIndex] = useState(0);
  const [tutorialSkipped, setTutorialSkipped] = useState(false);

  const [activeIdx, setActiveIdx] = useState(0);
  const [filesByQuestion, setFilesByQuestion] =
    useState<Record<string, Record<string, string>>>(createInitialFiles);
  const [activeFileByQuestion, setActiveFileByQuestion] =
    useState<Record<string, string>>(createInitialActiveFiles);

  const [rightTab, setRightTab] = useState<'preview' | 'diagnostics' | 'tests'>('preview');
  const [previewNonce, setPreviewNonce] = useState(1);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [tsDiags, setTsDiags] = useState<Record<string, Diagnostic[]>>({});
  const [testResultsByQuestion, setTestResultsByQuestion] = useState<Record<string, TestResult[]>>(
    {}
  );
  const [isRunningTests, setIsRunningTests] = useState(false);

  useEffect(() => {
    if (stage !== 'workspace') return;
    const id = window.setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [stage]);

  const currentExercise = PRACTICE_EXERCISES[activeIdx] ?? PRACTICE_EXERCISES[0];
  const currentFiles = filesByQuestion[currentExercise.id] ?? currentExercise.starterFiles;
  const activeFile = activeFileByQuestion[currentExercise.id] ?? currentExercise.entryFile;
  const currentStep = PRACTICE_TUTORIAL_STEPS[tutorialStepIndex] ?? PRACTICE_TUTORIAL_STEPS[0];

  const analysis = useMemo(
    () =>
      analyzeQuestionFiles(currentFiles, currentExercise.framework, PRACTICE_DEPENDENCIES, true),
    [currentFiles, currentExercise.framework]
  );

  const combinedDiagnostics = useMemo(() => {
    const out: Diagnostic[] = [];
    for (const path of Object.keys(currentFiles)) {
      out.push(
        ...(analysis.importByFile[path] ?? []),
        ...(tsDiags[path] ?? []),
        ...(analysis.eslintByFile[path] ?? [])
      );
    }
    return out;
  }, [currentFiles, analysis, tsDiags]);

  const activeTests = testResultsByQuestion[currentExercise.id] ?? [];
  const isDark = preferences.theme === 'dark';

  const handleResetCode = () => {
    setFilesByQuestion((prev) => ({
      ...prev,
      [currentExercise.id]: { ...currentExercise.starterFiles },
    }));
    setActiveFileByQuestion((prev) => ({
      ...prev,
      [currentExercise.id]: currentExercise.entryFile,
    }));
    setTestResultsByQuestion((prev) => ({ ...prev, [currentExercise.id]: [] }));
    setPreviewNonce((n) => n + 1);
  };

  const restartPractice = () => {
    setFilesByQuestion(createInitialFiles());
    setActiveFileByQuestion(createInitialActiveFiles());
    setTestResultsByQuestion({});
    setActiveIdx(0);
    setTutorialStepIndex(0);
    setTutorialSkipped(false);
    setElapsedSeconds(0);
    setRightTab('preview');
    setPreviewNonce((n) => n + 1);
    setStage('workspace');
  };

  const handleFormatActive = async () => {
    const src = currentFiles[activeFile];
    if (src === undefined) return;
    const res = await formatCodeWithPrettier(src, activeFile);
    if (!res.error) {
      setFilesByQuestion((prev) => ({
        ...prev,
        [currentExercise.id]: { ...prev[currentExercise.id], [activeFile]: res.formatted },
      }));
    }
  };

  const handleRunCode = () => {
    setRightTab('preview');
    setPreviewNonce((n) => n + 1);
  };

  const handleRunTests = async () => {
    setIsRunningTests(true);
    setRightTab('tests');
    const results = await runWorkspaceTests(currentFiles);
    setTestResultsByQuestion((prev) => ({ ...prev, [currentExercise.id]: results }));
    setIsRunningTests(false);
  };

  const handleSelectTutorialStep = (idx: number) => {
    setTutorialStepIndex(idx);
    const next = PRACTICE_TUTORIAL_STEPS[idx];
    if (next?.recommendedTab) {
      setRightTab(next.recommendedTab);
    }
  };

  if (stage === 'welcome') {
    return (
      <main
        className={`min-h-screen flex items-center justify-center p-6 ${
          isDark ? 'bg-[#111215] text-[#e4e4e7]' : 'bg-[#f1f5f9] text-gray-900'
        }`}
      >
        <section
          className={`w-full max-w-xl rounded-2xl border p-7 space-y-5 ${
            isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200 shadow-sm'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-600/20 text-emerald-400">
              Guided Practice · ~3–5 min
            </span>
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1 text-xs opacity-75 hover:opacity-100 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Exit Practice</span>
            </button>
          </div>

          <div className="space-y-2">
            <h1 className="text-xl font-bold tracking-tight">CodeBench Environment Walkthrough</h1>
            <p className="text-sm opacity-80 leading-relaxed">
              Learn how to read prompts, edit TypeScript code, inspect diagnostics, execute output,
              run unit tests, switch exercises, and submit before entering a real assessment.
            </p>
          </div>

          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <strong>Practice Mode Notice:</strong> Clipboard copy/paste is unrestricted, no
              monitoring or fullscreen lock runs here, and nothing is recorded to recruiter results.
              Scored assessments enforce stricter rules configured by the recruiter.
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setTutorialSkipped(true);
                setStage('workspace');
              }}
              className="px-3.5 py-2 rounded-lg text-xs border border-current/20 hover:bg-current/10 cursor-pointer"
            >
              Skip Tutorial &amp; Open Editor
            </button>
            <button
              type="button"
              onClick={() => {
                setTutorialSkipped(false);
                setTutorialStepIndex(0);
                setStage('workspace');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
            >
              <span>Start Guided Practice</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      </main>
    );
  }

  if (stage === 'completed') {
    return (
      <main
        className={`min-h-screen flex items-center justify-center p-6 ${
          isDark ? 'bg-[#111215] text-[#e4e4e7]' : 'bg-[#f1f5f9] text-gray-900'
        }`}
      >
        <section
          className={`w-full max-w-lg rounded-2xl border p-7 space-y-5 ${
            isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200 shadow-sm'
          }`}
        >
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 shrink-0" />
            <div>
              <h1 className="text-xl font-bold">Practice Complete</h1>
              <p className="text-xs opacity-70">
                Elapsed time {Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s · No
                assessment record or recruiter result created
              </p>
            </div>
          </div>

          <p className="text-sm opacity-85 leading-relaxed">
            You completed the CodeBench environment walkthrough. Remember that actual recruiter
            assessments enforce monitoring disclosure, fullscreen entry, and question-scoped
            clipboard isolation when configured.
          </p>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={restartPractice}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border cursor-pointer ${
                isDark
                  ? 'border-[#2e3038] bg-[#1f2026] hover:bg-[#282a32]'
                  : 'border-gray-300 bg-white hover:bg-gray-50'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restart Practice</span>
            </button>
            <button
              type="button"
              onClick={onExit}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white cursor-pointer"
            >
              Return to Portal
            </button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <div
      className={`h-screen w-screen flex flex-col overflow-hidden ${
        isDark ? 'bg-[#111215] text-[#e4e4e7]' : 'bg-[#f1f5f9] text-gray-900'
      }`}
    >
      {/* Compact CodeBench Practice Header */}
      <header
        className={`px-4 py-2 border-b flex items-center justify-between gap-3 shrink-0 ${
          isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-6 h-6 rounded bg-emerald-600 text-white flex items-center justify-center">
              <Code2 className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs font-bold">CodeBench</span>
          </div>

          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 shrink-0">
            Practice Mode (Unrestricted · Not Recorded)
          </span>

          {!tutorialSkipped && (
            <span className="text-[11px] opacity-75 hidden sm:inline truncate">
              Tutorial: Step {currentStep.step} of {PRACTICE_TUTORIAL_STEPS.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1 text-xs font-mono opacity-80 mr-1">
            <Clock className="w-3.5 h-3.5" />
            {String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:
            {String(elapsedSeconds % 60).padStart(2, '0')}
          </span>

          <button
            type="button"
            onClick={handleResetCode}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border border-current/20 hover:bg-current/10 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span className="hidden sm:inline">Reset Code</span>
          </button>

          <button
            type="button"
            onClick={() => setStage('completed')}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
          >
            <Send className="w-3 h-3" />
            <span>Submit Practice</span>
          </button>

          <button
            type="button"
            onClick={onExit}
            className="px-2.5 py-1 rounded-lg text-xs opacity-75 hover:opacity-100 hover:bg-current/10 cursor-pointer"
          >
            Exit Practice
          </button>
        </div>
      </header>

      {/* Non-blocking Contextual Tutorial Strip */}
      {!tutorialSkipped && (
        <div
          className={`px-4 py-2 border-b flex items-center justify-between gap-3 flex-wrap shrink-0 text-xs ${
            isDark ? 'bg-[#14171f] border-[#26272d]' : 'bg-blue-50 border-blue-200'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <div className="font-semibold truncate">{currentStep.title}</div>
              <div className="text-[11px] opacity-80 truncate">{currentStep.summary}</div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap shrink-0">
            <div className="flex items-center gap-1 mr-1">
              {PRACTICE_TUTORIAL_STEPS.map((s, idx) => (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => handleSelectTutorialStep(idx)}
                  aria-label={`Tutorial Step ${s.step}`}
                  className={`w-6 h-6 rounded text-[11px] font-semibold cursor-pointer ${
                    idx === tutorialStepIndex
                      ? 'bg-emerald-600 text-white'
                      : isDark
                        ? 'bg-[#1f2026] hover:bg-[#2a2c34]'
                        : 'bg-white border border-gray-300'
                  }`}
                >
                  {s.step}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={tutorialStepIndex === 0}
              onClick={() => handleSelectTutorialStep(tutorialStepIndex - 1)}
              className="px-2 py-1 rounded border border-current/20 disabled:opacity-40 cursor-pointer"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={tutorialStepIndex === PRACTICE_TUTORIAL_STEPS.length - 1}
              onClick={() => handleSelectTutorialStep(tutorialStepIndex + 1)}
              className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold disabled:opacity-40 cursor-pointer"
            >
              Next Step
            </button>
            <button
              type="button"
              onClick={() => setTutorialSkipped(true)}
              className="px-2 py-1 rounded opacity-75 hover:opacity-100 cursor-pointer"
            >
              Skip Tutorial
            </button>
          </div>
        </div>
      )}

      {/* Simplified Practice Editor Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 p-3 overflow-hidden">
        {/* Left: Exercise Selector, Question & Step Tip */}
        <aside
          className={`w-full lg:w-[330px] shrink-0 rounded-xl border p-4 space-y-4 overflow-y-auto ${
            isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200'
          }`}
        >
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider opacity-65">
              Practice Exercises
            </div>
            <div className="space-y-1">
              {PRACTICE_EXERCISES.map((q, idx) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    setActiveIdx(idx);
                    setPreviewNonce((n) => n + 1);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                    idx === activeIdx
                      ? 'bg-blue-600 text-white'
                      : isDark
                        ? 'bg-[#1f2026] hover:bg-[#282a32]'
                        : 'bg-gray-100 hover:bg-gray-200'
                  }`}
                >
                  {q.order}. {q.title}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-current/10 space-y-2.5 text-xs">
            <h2 className="font-bold text-sm">{currentExercise.title}</h2>
            <p className="opacity-85 leading-relaxed">{currentExercise.description}</p>
            <div className="space-y-1">
              <div className="text-[11px] font-semibold opacity-70">Instructions</div>
              <ul className="list-disc pl-4 space-y-1 opacity-85">
                {currentExercise.instructions.map((inst) => (
                  <li key={inst}>{inst}</li>
                ))}
              </ul>
            </div>
            <div
              className={`rounded-lg border p-2.5 text-[11px] ${
                isDark ? 'bg-[#111215] border-[#26272d]' : 'bg-gray-50 border-gray-200'
              }`}
            >
              <span className="opacity-70">Expected output: </span>
              <code className="font-mono text-emerald-400">{currentExercise.expectedOutput}</code>
            </div>
          </div>

          {!tutorialSkipped && (
            <div
              className={`rounded-lg border p-3 text-[11px] space-y-1 ${
                isDark
                  ? 'border-emerald-500/25 bg-emerald-500/5'
                  : 'border-emerald-300 bg-emerald-50'
              }`}
            >
              <div className="font-semibold text-emerald-400">{currentStep.title}</div>
              {currentStep.details.map((d) => (
                <p key={d} className="opacity-85 leading-relaxed">
                  {d}
                </p>
              ))}
            </div>
          )}

          <div
            className={`rounded-lg border p-3 text-[11px] space-y-1.5 ${
              isDark ? 'bg-[#111215] border-[#26272d]' : 'bg-gray-50 border-gray-200'
            }`}
          >
            <div className="font-semibold">Editor Snippet Shortcuts</div>
            <p className="opacity-75 leading-relaxed">
              Type a keyword on any blank line and press <kbd className="font-mono">Tab</kbd> or{' '}
              <kbd className="font-mono">Ctrl+Space</kbd>:
            </p>
            <ul className="space-y-1 opacity-85 font-mono text-[10px]">
              <li>
                <span className="text-sky-400">state</span> ·{' '}
                <span className="text-sky-400">effect</span> ·{' '}
                <span className="text-sky-400">memo</span> ·{' '}
                <span className="text-sky-400">callback</span> — Hooks
              </li>
              <li>
                <span className="text-emerald-400">rnf</span> ·{' '}
                <span className="text-emerald-400">component</span> ·{' '}
                <span className="text-emerald-400">props</span> — Components
              </li>
            </ul>
          </div>
        </aside>

        {/* Center: Shared Monaco Editor + Action Bar */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-2">
          <MonacoCodeEditor
            questionId={currentExercise.id}
            framework={currentExercise.framework}
            language={currentExercise.language}
            files={currentFiles}
            activeFile={activeFile}
            dependencies={PRACTICE_DEPENDENCIES}
            preferences={preferences}
            snippets={BUILTIN_SNIPPETS}
            clipboardPolicy="unrestricted"
            importDiagnosticsByFile={analysis.importByFile}
            eslintDiagnosticsByFile={analysis.eslintByFile}
            pendingCursorJump={null}
            onSelectFile={(path) =>
              setActiveFileByQuestion((prev) => ({ ...prev, [currentExercise.id]: path }))
            }
            onUpdateFile={(path, code) =>
              setFilesByQuestion((prev) => ({
                ...prev,
                [currentExercise.id]: { ...prev[currentExercise.id], [path]: code },
              }))
            }
            onTsDiagnosticsChange={(path, items) =>
              setTsDiags((prev) => ({ ...prev, [path]: items }))
            }
            onJumpToLocation={() => {}}
            onSaveShortcut={() => void handleFormatActive()}
            onFormatShortcut={() => void handleFormatActive()}
            onOrganizeImportsShortcut={() => {}}
            onRunShortcut={handleRunCode}
            getLiveContext={() => ({
              framework: currentExercise.framework,
              language: currentExercise.language,
              dependencies: PRACTICE_DEPENDENCIES,
              files: currentFiles,
              snippets: BUILTIN_SNIPPETS,
              autoImportOnSnippet: true,
            })}
          />

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRunCode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Run Code</span>
              </button>

              <button
                type="button"
                onClick={() => void handleRunTests()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600/20 text-blue-400 hover:bg-blue-600/30 cursor-pointer"
              >
                <FlaskConical className="w-3.5 h-3.5" />
                <span>Run Tests</span>
              </button>

              <button
                type="button"
                onClick={() => void handleFormatActive()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border border-current/20 hover:bg-current/10 cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5 text-sky-400" />
                <span>Format</span>
              </button>
            </div>

            <span className="text-xs opacity-75">
              {combinedDiagnostics.length} diagnostic(s) detected
            </span>
          </div>
        </div>

        {/* Right: Output Preview, Diagnostics, and Test Results */}
        <aside
          className={`w-full lg:w-[370px] shrink-0 rounded-xl border flex flex-col overflow-hidden ${
            isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200'
          }`}
        >
          <div className="h-9 px-2 flex items-center gap-1 border-b border-current/10">
            <button
              type="button"
              onClick={() => setRightTab('preview')}
              className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                rightTab === 'preview' ? 'bg-blue-600 text-white' : 'opacity-70'
              }`}
            >
              Output
            </button>
            <button
              type="button"
              onClick={() => setRightTab('diagnostics')}
              className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                rightTab === 'diagnostics' ? 'bg-blue-600 text-white' : 'opacity-70'
              }`}
            >
              Diagnostics ({combinedDiagnostics.length})
            </button>
            <button
              type="button"
              onClick={() => setRightTab('tests')}
              className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                rightTab === 'tests' ? 'bg-blue-600 text-white' : 'opacity-70'
              }`}
            >
              Tests ({activeTests.length})
            </button>
          </div>
          <div className="flex-1 min-h-0">
            {rightTab === 'preview' && (
              <ExecutionOutputPanel
                questionId={currentExercise.id}
                framework={currentExercise.framework}
                language={currentExercise.language}
                files={currentFiles}
                dependencies={PRACTICE_DEPENDENCIES}
                previewNonce={previewNonce}
                isDark={isDark}
                executionStatus="idle"
                onExecutionStatusChange={() => {}}
                onConsoleLog={() => {}}
                onRerun={handleRunCode}
              />
            )}
            {rightTab === 'diagnostics' && (
              <DiagnosticsView
                diagnostics={combinedDiagnostics}
                files={currentFiles}
                framework={currentExercise.framework}
                isDark={isDark}
                onJumpToLocation={() => {}}
                onUpdateFile={(path, code) =>
                  setFilesByQuestion((prev) => ({
                    ...prev,
                    [currentExercise.id]: { ...prev[currentExercise.id], [path]: code },
                  }))
                }
                onOrganizeImports={() => {}}
              />
            )}
            {rightTab === 'tests' && (
              <TestRunnerPanel
                testResults={activeTests}
                isRunning={isRunningTests}
                hasTestFiles={true}
                onRunTests={() => void handleRunTests()}
              />
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
