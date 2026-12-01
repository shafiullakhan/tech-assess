import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Play,
  RotateCcw,
} from 'lucide-react';
import { Diagnostic, EditorPreferences } from '../../../core/types/common';
import { ExecutionOutputPanel } from '../../code-execution/presentation/ExecutionOutputPanel';
import { MonacoCodeEditor } from '../../code-editor/presentation/MonacoCodeEditor';
import { analyzeQuestionFiles } from '../../diagnostics/domain/diagnosticService';
import { DiagnosticsView } from '../../diagnostics/presentation/DiagnosticsView';
import { BUILTIN_SNIPPETS } from '../../../shared/data/snippets';
import { PRACTICE_QUESTIONS } from '../domain/practiceScenarios';

interface PracticePortalProps {
  preferences: EditorPreferences;
  onExit: () => void;
}

type PracticeStage = 'welcome' | 'workspace' | 'completed';

/**
 * Short 3-5 minute guided practice experience for candidates.
 * Completely isolated from assessment monitoring, clipboard locks, and recruiter results.
 */
export function PracticePortal({ preferences, onExit }: PracticePortalProps) {
  const [stage, setStage] = useState<PracticeStage>('welcome');
  const [activeIdx, setActiveIdx] = useState(0);
  const [filesByQuestion, setFilesByQuestion] = useState<Record<string, Record<string, string>>>(
    () => ({
      'practice-1': { ...PRACTICE_QUESTIONS[0].starterFiles },
      'practice-2': { ...PRACTICE_QUESTIONS[1].starterFiles },
    })
  );
  const [activeFileByQuestion, setActiveFileByQuestion] = useState<Record<string, string>>({
    'practice-1': '/App.jsx',
    'practice-2': '/App.jsx',
  });
  const [rightTab, setRightTab] = useState<'preview' | 'diagnostics'>('preview');
  const [previewNonce, setPreviewNonce] = useState(1);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [tsDiags, setTsDiags] = useState<Record<string, Diagnostic[]>>({});

  useEffect(() => {
    if (stage !== 'workspace') return;
    const id = window.setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [stage]);

  const currentQuestion = PRACTICE_QUESTIONS[activeIdx];
  const currentFiles = filesByQuestion[currentQuestion.id] ?? currentQuestion.starterFiles;
  const activeFile = activeFileByQuestion[currentQuestion.id] ?? currentQuestion.entryFile;

  const analysis = useMemo(
    () =>
      analyzeQuestionFiles(currentFiles, 'react', { react: '18.3.1', 'react-dom': '18.3.1' }, true),
    [currentFiles]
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

  const isDark = preferences.theme === 'dark';

  const restartPractice = () => {
    setFilesByQuestion({
      'practice-1': { ...PRACTICE_QUESTIONS[0].starterFiles },
      'practice-2': { ...PRACTICE_QUESTIONS[1].starterFiles },
    });
    setActiveIdx(0);
    setElapsedSeconds(0);
    setStage('workspace');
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
              <span>Back to Portal</span>
            </button>
          </div>

          <div className="space-y-2">
            <h1 className="text-xl font-bold tracking-tight">CodeBench Environment Walkthrough</h1>
            <p className="text-sm opacity-80 leading-relaxed">
              This short practice walkthrough helps you test editing code, viewing live execution
              output, checking error indicators, switching questions, and submitting.
            </p>
          </div>

          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <strong>Practice Mode Notice:</strong> Practice mode allows unrestricted editing and
              clipboard usage, never affects any actual assessment, and never creates a recruiter
              result. <strong>Real assessments</strong> may require fullscreen mode, monitor tab
              switches, and restrict external clipboard pasting.
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setStage('workspace')}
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
            <CheckCircle2 className="w-8 h-8 text-emerald-400" />
            <div>
              <h1 className="text-xl font-bold">Practice Walkthrough Complete</h1>
              <p className="text-xs opacity-70">
                Completed in {Math.floor(elapsedSeconds / 60)}m {elapsedSeconds % 60}s · No
                assessment record created
              </p>
            </div>
          </div>

          <p className="text-sm opacity-85 leading-relaxed">
            You are ready for the Candidate Assessment Portal. Keep in mind that real timed
            assessments enforce fullscreen entry, browser deviation monitoring, and question-scoped
            clipboard isolation.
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
      <header
        className={`px-5 py-2.5 border-b flex items-center justify-between gap-3 shrink-0 ${
          isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200'
        }`}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1 text-xs opacity-75 hover:opacity-100 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Exit</span>
          </button>
          <div>
            <div className="text-xs font-bold">Practice Mode (Unrestricted · Not Recorded)</div>
            <div className="text-[11px] opacity-65">
              Real assessments enforce monitoring, fullscreen, and clipboard controls.
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1 text-xs font-mono opacity-80">
            <Clock className="w-3.5 h-3.5" />
            {String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:
            {String(elapsedSeconds % 60).padStart(2, '0')}
          </span>
          <button
            type="button"
            onClick={() => setStage('completed')}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
          >
            Finish Practice
          </button>
        </div>
      </header>

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 p-3 overflow-hidden">
        <aside
          className={`w-full lg:w-[320px] shrink-0 rounded-xl border p-4 space-y-4 overflow-y-auto ${
            isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200'
          }`}
        >
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider opacity-65">
              Practice Steps
            </div>
            <div className="space-y-1">
              {PRACTICE_QUESTIONS.map((q, idx) => (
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
                  {q.title}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-current/10 space-y-2 text-xs">
            <h2 className="font-bold text-sm">{currentQuestion.title}</h2>
            <p className="opacity-85 leading-relaxed">{currentQuestion.goal}</p>
            <p className="text-[11px] opacity-70 leading-relaxed">{currentQuestion.tip}</p>
          </div>
        </aside>

        <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-2">
          <MonacoCodeEditor
            questionId={currentQuestion.id}
            framework="react"
            language="javascript"
            files={currentFiles}
            activeFile={activeFile}
            dependencies={{ react: '18.3.1', 'react-dom': '18.3.1' }}
            preferences={preferences}
            snippets={BUILTIN_SNIPPETS}
            importDiagnosticsByFile={analysis.importByFile}
            eslintDiagnosticsByFile={analysis.eslintByFile}
            pendingCursorJump={null}
            onSelectFile={(path) =>
              setActiveFileByQuestion((prev) => ({ ...prev, [currentQuestion.id]: path }))
            }
            onUpdateFile={(path, code) =>
              setFilesByQuestion((prev) => ({
                ...prev,
                [currentQuestion.id]: { ...prev[currentQuestion.id], [path]: code },
              }))
            }
            onTsDiagnosticsChange={(path, items) =>
              setTsDiags((prev) => ({ ...prev, [path]: items }))
            }
            onJumpToLocation={() => {}}
            onSaveShortcut={() => {}}
            onFormatShortcut={() => {}}
            onOrganizeImportsShortcut={() => {}}
            onRunShortcut={() => setPreviewNonce((n) => n + 1)}
            getLiveContext={() => ({
              framework: 'react',
              language: 'javascript',
              dependencies: { react: '18.3.1', 'react-dom': '18.3.1' },
              files: currentFiles,
              snippets: BUILTIN_SNIPPETS,
              autoImportOnSnippet: true,
            })}
          />

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setPreviewNonce((n) => n + 1)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>Run Preview</span>
            </button>

            <span className="text-xs opacity-75">
              {combinedDiagnostics.length} diagnostic(s) detected
            </span>
          </div>
        </div>

        <aside
          className={`w-full lg:w-[360px] shrink-0 rounded-xl border flex flex-col overflow-hidden ${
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
              Output Preview
            </button>
            <button
              type="button"
              onClick={() => setRightTab('diagnostics')}
              className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                rightTab === 'diagnostics' ? 'bg-blue-600 text-white' : 'opacity-70'
              }`}
            >
              Errors ({combinedDiagnostics.length})
            </button>
          </div>
          <div className="flex-1 min-h-0">
            {rightTab === 'preview' ? (
              <ExecutionOutputPanel
                questionId={currentQuestion.id}
                framework="react"
                language="javascript"
                files={currentFiles}
                dependencies={{ react: '18.3.1', 'react-dom': '18.3.1' }}
                previewNonce={previewNonce}
                isDark={isDark}
                executionStatus="idle"
                onExecutionStatusChange={() => {}}
                onConsoleLog={() => {}}
                onRerun={() => setPreviewNonce((n) => n + 1)}
              />
            ) : (
              <DiagnosticsView
                diagnostics={combinedDiagnostics}
                files={currentFiles}
                framework="react"
                isDark={isDark}
                onJumpToLocation={() => {}}
                onUpdateFile={(path, code) =>
                  setFilesByQuestion((prev) => ({
                    ...prev,
                    [currentQuestion.id]: { ...prev[currentQuestion.id], [path]: code },
                  }))
                }
                onOrganizeImports={() => {}}
              />
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
