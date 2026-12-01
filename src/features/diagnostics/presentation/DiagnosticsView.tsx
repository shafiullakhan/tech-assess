import { AlertCircle, AlertTriangle, Sparkles, Wand2 } from 'lucide-react';
import { Diagnostic, Framework } from '../../../core/types/common';
import { applyImportRequirements, removeUnusedImports } from '../infrastructure/astImportAnalyzer';

interface DiagnosticsViewProps {
  diagnostics: Diagnostic[];
  files: Record<string, string>;
  framework: Framework;
  isDark: boolean;
  onJumpToLocation: (filePath: string, line: number, column?: number) => void;
  onUpdateFile: (filePath: string, content: string) => void;
  onOrganizeImports: () => void;
}

/**
 * Displays TypeScript, ESLint, and import diagnostics with click-to-navigate and quick fixes.
 */
export function DiagnosticsView({
  diagnostics,
  files,
  framework,
  isDark,
  onJumpToLocation,
  onUpdateFile,
  onOrganizeImports,
}: DiagnosticsViewProps) {
  const handleQuickFix = (item: Diagnostic) => {
    const content = files[item.filePath];
    if (!content) return;

    if (item.code === 'missing-import' && item.quickFix?.module) {
      const updated = applyImportRequirements(
        content,
        [
          {
            module: item.quickFix.module,
            named: item.quickFix.symbol ? [item.quickFix.symbol] : undefined,
            defaultImport: item.quickFix.defaultImport,
          },
        ],
        framework,
        item.filePath
      );
      onUpdateFile(item.filePath, updated);
    } else if (item.code === 'unused-import') {
      const updated = removeUnusedImports(content, item.filePath);
      onUpdateFile(item.filePath, updated);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="px-3 py-2 flex items-center justify-between border-b border-current/10 text-xs">
        <span className="font-semibold">Diagnostics ({diagnostics.length})</span>
        <button
          type="button"
          onClick={onOrganizeImports}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-600/20 text-blue-400 hover:bg-blue-600/30 text-[11px] cursor-pointer"
        >
          <Sparkles className="w-3 h-3" />
          <span>Organize Imports</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-2 text-xs">
        {diagnostics.length === 0 ? (
          <div className="p-4 text-center opacity-60">
            No TypeScript, ESLint, or import diagnostics detected for this question.
          </div>
        ) : (
          diagnostics.map((item) => (
            <div
              key={item.id}
              role="button"
              tabIndex={0}
              onClick={() => onJumpToLocation(item.filePath, item.line, item.column)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onJumpToLocation(item.filePath, item.line, item.column);
                }
              }}
              className={`rounded-lg border p-2.5 cursor-pointer transition focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                isDark
                  ? 'bg-[#17181c] border-[#2d2f36] hover:border-blue-500/60'
                  : 'bg-white border-gray-200 hover:border-blue-400'
              }`}
            >
              <div className="flex items-start gap-2">
                {item.severity === 'error' ? (
                  <AlertCircle className="w-3.5 h-3.5 text-rose-400 mt-0.5 shrink-0" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 mt-0.5 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] opacity-70 mb-0.5">
                    <span className="truncate font-mono">
                      {item.filePath}:{item.line}:{item.column}
                    </span>
                    <span className="uppercase text-[10px] px-1 rounded bg-current/10 shrink-0">
                      {item.source}
                    </span>
                  </div>
                  <p className="leading-snug">{item.message}</p>

                  {(item.quickFix || item.code === 'unused-import') && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleQuickFix(item);
                      }}
                      className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30 text-[11px] font-medium cursor-pointer"
                    >
                      <Wand2 className="w-3 h-3" />
                      <span>{item.quickFix?.title ?? 'Remove unused imports'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
