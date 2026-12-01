import { CheckCircle2, Play, XCircle } from 'lucide-react';
import { TestResult } from '../../../core/types/common';

interface TestRunnerPanelProps {
  testResults: TestResult[];
  isRunning: boolean;
  hasTestFiles: boolean;
  onRunTests: () => void;
}

/**
 * Displays per-question unit test execution status, pass/fail summary, and assertion output.
 */
export function TestRunnerPanel({
  testResults,
  isRunning,
  hasTestFiles,
  onRunTests,
}: TestRunnerPanelProps) {
  const passed = testResults.filter((r) => r.status === 'passed').length;
  const failed = testResults.length - passed;

  return (
    <div className="flex flex-col h-full text-xs">
      <div className="px-3 py-2 flex items-center justify-between border-b border-current/10">
        <div className="flex items-center gap-3">
          <span className="font-semibold">Unit Tests</span>
          {testResults.length > 0 && (
            <span className="text-[11px]">
              <span className="text-emerald-400 font-semibold">{passed} passed</span>
              {' · '}
              <span className={failed > 0 ? 'text-rose-400 font-semibold' : 'opacity-60'}>
                {failed} failed
              </span>
            </span>
          )}
        </div>
        <button
          type="button"
          disabled={!hasTestFiles || isRunning}
          onClick={onRunTests}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium cursor-pointer disabled:opacity-40"
        >
          <Play className="w-3 h-3 fill-current" />
          <span>{isRunning ? 'Running...' : 'Run Tests'}</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {!hasTestFiles ? (
          <div className="p-4 text-center opacity-60">
            No client-side unit test suite is configured for this question.
          </div>
        ) : testResults.length === 0 ? (
          <div className="p-4 text-center opacity-70">
            Click <strong>Run Tests</strong> to execute the practice unit tests for this question.
          </div>
        ) : (
          testResults.map((res) => (
            <div
              key={res.id}
              className={`rounded-lg border p-2.5 flex items-start justify-between gap-2 ${
                res.status === 'passed'
                  ? 'border-emerald-500/25 bg-emerald-500/5'
                  : 'border-rose-500/35 bg-rose-500/10'
              }`}
            >
              <div className="flex items-start gap-2 min-w-0">
                {res.status === 'passed' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="font-medium">
                    {res.suite} › {res.name}
                  </div>
                  {res.error && (
                    <pre className="text-rose-400 font-mono text-[11px] mt-1 whitespace-pre-wrap">
                      {res.error}
                    </pre>
                  )}
                </div>
              </div>
              <span className="font-mono text-[11px] opacity-60 shrink-0">{res.durationMs}ms</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
