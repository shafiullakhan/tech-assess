import { useState } from 'react';
import { Moon, PanelRight, Send, Settings, Sun } from 'lucide-react';
import { MonitoringStatusBadge } from '../../monitoring/presentation/MonitoringStatusBadge';
import { QuestionDefinition } from '../../questions/domain/entities';
import { GlobalAssessmentTimer } from '../../timer/presentation/GlobalAssessmentTimer';
import { AssessmentConfig, AssessmentSession } from '../domain/entities';

interface AssessmentHeaderProps {
  config: AssessmentConfig;
  session: AssessmentSession;
  activeQuestion: QuestionDefinition;
  lastSavedAt?: number;
  isDark: boolean;
  outputOpen: boolean;
  isFullscreen: boolean;
  isOnline: boolean;
  warningCount: number;
  strictMode: boolean;
  onToggleOutput: () => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onSubmit: (reason: 'submitted' | 'expired') => void;
}

/**
 * Top assessment toolbar displaying active part metadata, autosave timestamp,
 * visible monitoring indicator, global countdown timer, output toggle, and submission action.
 */
export function AssessmentHeader({
  config,
  session,
  activeQuestion,
  lastSavedAt,
  isDark,
  outputOpen,
  isFullscreen,
  isOnline,
  warningCount,
  strictMode,
  onToggleOutput,
  onToggleTheme,
  onOpenSettings,
  onSubmit,
}: AssessmentHeaderProps) {
  const [confirmingSubmit, setConfirmingSubmit] = useState(false);

  const activePart = config.parts.find((p) => p.id === activeQuestion.partId) ?? config.parts[0];
  const savedText = lastSavedAt
    ? `Saved ${new Date(lastSavedAt).toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
      })}`
    : 'Autosave active';

  return (
    <header
      className={`px-5 py-2.5 flex items-center justify-between gap-4 border-b shrink-0 select-none ${
        isDark
          ? 'bg-[#f4f4f6] border-[#d4d4d8] text-[#111827]'
          : 'bg-white border-gray-200 text-gray-900'
      }`}
    >
      <div className="min-w-0 leading-tight">
        <div className="text-[13px] font-semibold tracking-tight truncate">
          {activePart?.title ?? config.title}
        </div>
        <div className="text-[11px] text-gray-500 truncate">
          {config.roleLabel} · {savedText}
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <MonitoringStatusBadge
          isFullscreen={isFullscreen}
          isOnline={isOnline}
          warningCount={warningCount}
          strictMode={strictMode}
        />

        <GlobalAssessmentTimer
          deadlineAt={session.deadlineAt}
          thresholds={config.warningThresholds}
          isActive={session.status === 'in-progress'}
          onExpire={() => onSubmit('expired')}
        />

        <div className="h-5 w-px bg-black/10 hidden sm:block" />

        <button
          type="button"
          onClick={onToggleOutput}
          aria-pressed={outputOpen}
          title="Toggle Output, Preview, Diagnostics & Tests Panel"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
            outputOpen
              ? 'bg-gray-900 text-white border-gray-900'
              : 'bg-white text-gray-800 border-gray-300 hover:bg-gray-50'
          }`}
        >
          <PanelRight className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Output</span>
        </button>

        {confirmingSubmit ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setConfirmingSubmit(false);
                onSubmit('submitted');
              }}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
            >
              Confirm Submit
            </button>
            <button
              type="button"
              onClick={() => setConfirmingSubmit(false)}
              className="px-2 py-1.5 rounded-lg text-xs bg-gray-200 hover:bg-gray-300 text-gray-800 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmingSubmit(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Submit</span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="p-1.5 rounded-lg hover:bg-black/5 transition cursor-pointer"
        >
          {isDark ? (
            <Sun className="w-4 h-4 text-amber-500" />
          ) : (
            <Moon className="w-4 h-4 text-slate-700" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Editor settings"
          className="p-1.5 rounded-lg hover:bg-black/5 transition cursor-pointer"
        >
          <Settings className="w-4 h-4 text-gray-700" />
        </button>
      </div>
    </header>
  );
}
