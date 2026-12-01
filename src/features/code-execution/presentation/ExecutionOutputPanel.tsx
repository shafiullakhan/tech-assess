import { useEffect, useMemo, useRef, useState } from 'react';
import {
  SandpackPreview,
  SandpackProvider,
  useSandpack,
  useSandpackConsole,
} from '@codesandbox/sandpack-react';
import { Monitor, RefreshCw, Smartphone } from 'lucide-react';
import { Framework, InstalledPackageMap, Language } from '../../../core/types/common';
import { ExecutionStatus } from '../domain/executionTypes';
import {
  categorizeExecutionError,
  prepareSandpackDependencies,
  prepareSandpackFiles,
} from '../infrastructure/sandpackAdapter';

interface ExecutionOutputPanelProps {
  questionId: string;
  framework: Framework;
  language: Language;
  files: Record<string, string>;
  dependencies: InstalledPackageMap;
  previewNonce: number;
  isDark: boolean;
  executionStatus: ExecutionStatus;
  onExecutionStatusChange: (status: ExecutionStatus) => void;
  onConsoleLog: (level: 'log' | 'warn' | 'error' | 'info', message: string) => void;
  onRerun: () => void;
}

function SandpackRuntimeBridge({
  transformedFiles,
  onExecutionStatusChange,
  onConsoleLog,
  onErrorMessage,
}: {
  transformedFiles: Record<string, string>;
  onExecutionStatusChange: (status: ExecutionStatus) => void;
  onConsoleLog: (level: 'log' | 'warn' | 'error' | 'info', message: string) => void;
  onErrorMessage: (err: string | null) => void;
}) {
  const { sandpack } = useSandpack();
  const { logs } = useSandpackConsole({ resetOnPreviewRestart: true });
  const seenIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const timer = window.setTimeout(() => {
      for (const [path, code] of Object.entries(transformedFiles)) {
        if (sandpack.files[path]?.code !== code) {
          sandpack.updateFile(path, code, false);
        }
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [transformedFiles, sandpack]);

  useEffect(() => {
    if (sandpack.error) {
      const categorized = categorizeExecutionError(sandpack.error.message);
      onErrorMessage(`[${categorized.category.toUpperCase()}] ${categorized.message}`);
      onExecutionStatusChange(
        categorized.category === 'compilation'
          ? 'compilation-error'
          : categorized.category === 'dependency'
            ? 'dependency-error'
            : categorized.category === 'timeout'
              ? 'timeout'
              : 'runtime-error'
      );
    } else if (sandpack.status === 'running') {
      onErrorMessage(null);
      onExecutionStatusChange('success');
    } else if (sandpack.status === 'idle') {
      onExecutionStatusChange('compiling');
    }
  }, [sandpack.error, sandpack.status, onExecutionStatusChange, onErrorMessage]);

  useEffect(() => {
    for (const entry of logs) {
      if (seenIdsRef.current.has(entry.id)) continue;
      seenIdsRef.current.add(entry.id);
      const level =
        entry.method === 'error'
          ? 'error'
          : entry.method === 'warn'
            ? 'warn'
            : entry.method === 'info'
              ? 'info'
              : 'log';
      const msg = (entry.data ?? [])
        .map((d) => (typeof d === 'string' ? d : JSON.stringify(d)))
        .join(' ');
      if (msg) {
        onConsoleLog(level, msg);
      }
    }
  }, [logs, onConsoleLog]);

  return null;
}

/**
 * Sandpack-based browser execution adapter supporting React and React Native Web.
 */
export function ExecutionOutputPanel({
  questionId,
  framework,
  language,
  files,
  dependencies,
  previewNonce,
  isDark,
  executionStatus,
  onExecutionStatusChange,
  onConsoleLog,
  onRerun,
}: ExecutionOutputPanelProps) {
  const [mobileViewport, setMobileViewport] = useState(framework === 'react-native');
  const [execError, setExecError] = useState<string | null>(null);

  useEffect(() => {
    setMobileViewport(framework === 'react-native');
  }, [framework]);

  const transformedFiles = useMemo(
    () => prepareSandpackFiles(files, framework),
    [files, framework]
  );

  const sandpackDeps = useMemo(
    () => prepareSandpackDependencies(dependencies, framework),
    [dependencies, framework]
  );

  const entryFile = language === 'typescript' ? '/index.tsx' : '/index.jsx';
  const hasEntry = Boolean(transformedFiles[entryFile]);

  const envKey = useMemo(() => {
    const depSig = Object.entries(sandpackDeps)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}@${v}`)
      .join('|');
    return `${questionId}:${framework}:${language}:${previewNonce}:${depSig}`;
  }, [questionId, framework, language, previewNonce, sandpackDeps]);

  if (!hasEntry) {
    return (
      <div className="p-4 text-xs opacity-70">
        Live preview is not applicable to Attention-to-Detail comparison questions.
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div
        className={`px-3 py-1.5 flex items-center justify-between border-b text-[11px] shrink-0 ${
          isDark ? 'border-[#26272d] bg-[#17181c]' : 'border-gray-200 bg-gray-50'
        }`}
      >
        <div className="flex items-center gap-2">
          <span className="font-semibold">
            {framework === 'react-native' ? 'React Native Web Preview' : 'React Live Preview'}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-current/10 text-[10px] uppercase">
            {executionStatus}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMobileViewport((v) => !v)}
            title={mobileViewport ? 'Desktop Width' : 'Mobile Device Frame'}
            className="p-1 rounded hover:bg-current/10 cursor-pointer"
          >
            {mobileViewport ? (
              <Smartphone className="w-3.5 h-3.5" />
            ) : (
              <Monitor className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onRerun}
            title="Rerun preview"
            className="p-1 rounded hover:bg-current/10 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {execError && (
        <div className="px-3 py-2 bg-rose-500/15 text-rose-400 text-xs font-mono border-b border-rose-500/30">
          {execError}
        </div>
      )}

      <div
        className={`flex-1 min-h-0 flex items-stretch justify-center overflow-auto ${
          mobileViewport ? (isDark ? 'bg-[#111215] p-3' : 'bg-gray-200 p-3') : ''
        }`}
      >
        <div
          className={`h-full flex flex-col overflow-hidden ${
            mobileViewport
              ? 'w-[360px] max-w-full rounded-2xl border-4 border-[#3f3f46] shadow-lg'
              : 'w-full'
          }`}
        >
          <SandpackProvider
            key={envKey}
            template={language === 'typescript' ? 'react-ts' : 'react'}
            theme={isDark ? 'dark' : 'light'}
            files={transformedFiles}
            customSetup={{
              dependencies: sandpackDeps,
              entry: entryFile,
            }}
            options={{
              autorun: true,
              autoReload: true,
              recompileMode: 'delayed',
              recompileDelay: 350,
            }}
            style={{ height: '100%', display: 'flex', flexDirection: 'column', flex: 1 }}
          >
            <SandpackRuntimeBridge
              transformedFiles={transformedFiles}
              onExecutionStatusChange={onExecutionStatusChange}
              onConsoleLog={onConsoleLog}
              onErrorMessage={setExecError}
            />
            <SandpackPreview
              showOpenInCodeSandbox={false}
              showRefreshButton={false}
              style={{ height: '100%', flex: 1 }}
            />
          </SandpackProvider>
        </div>
      </div>
    </div>
  );
}
