import { CheckCircle2, ChevronLeft, ChevronRight, Circle, Clock } from 'lucide-react';
import {
  AssessmentConfig,
  AssessmentSession,
  QuestionCompletionStatus,
} from '../../assessment/domain/entities';
import { AssessmentPartId, QuestionDefinition } from '../domain/entities';

interface QuestionNavigatorProps {
  config: AssessmentConfig;
  questions: QuestionDefinition[];
  session: AssessmentSession;
  activePartFilter: AssessmentPartId | 'all';
  onPartFilterChange: (part: AssessmentPartId | 'all') => void;
  onSelectQuestion: (questionId: string) => void;
  onPrevious: () => void;
  onNext: () => void;
  isDark: boolean;
}

function StatusIcon({ status }: { status: QuestionCompletionStatus }) {
  if (status === 'completed') {
    return (
      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-label="Completed" />
    );
  }
  if (status === 'in-progress') {
    return <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-label="In Progress" />;
  }
  return <Circle className="w-3.5 h-3.5 opacity-40 shrink-0" aria-label="Not Started" />;
}

/**
 * Renders direct question selection, part filtering, completion statuses, and Prev/Next navigation.
 */
export function QuestionNavigator({
  config,
  questions,
  session,
  activePartFilter,
  onPartFilterChange,
  onSelectQuestion,
  onPrevious,
  onNext,
  isDark,
}: QuestionNavigatorProps) {
  const activeIdx = questions.findIndex((q) => q.id === session.activeQuestionId);
  const completedCount = questions.filter(
    (q) => session.questionSessions[q.id]?.completionStatus === 'completed'
  ).length;

  const visibleQuestions =
    activePartFilter === 'all' ? questions : questions.filter((q) => q.partId === activePartFilter);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider opacity-70">
          Questions ({completedCount}/{questions.length})
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onPrevious}
            disabled={activeIdx <= 0}
            aria-label="Previous question"
            className={`p-1 rounded border text-xs transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500 ${
              isDark ? 'border-[#2e3038] hover:bg-[#23252d]' : 'border-gray-300 hover:bg-gray-100'
            }`}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={activeIdx < 0 || activeIdx >= questions.length - 1}
            aria-label="Next question"
            className={`p-1 rounded border text-xs transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500 ${
              isDark ? 'border-[#2e3038] hover:bg-[#23252d]' : 'border-gray-300 hover:bg-gray-100'
            }`}
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Part filter pills when assessment has multiple sections */}
      {config.parts.length > 1 && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => onPartFilterChange('all')}
            className={`px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer transition ${
              activePartFilter === 'all'
                ? isDark
                  ? 'bg-white text-gray-900 font-semibold'
                  : 'bg-gray-900 text-white font-semibold'
                : isDark
                  ? 'bg-[#202228] text-[#a1a1aa] hover:text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            All ({questions.length})
          </button>
          {config.parts.map((part) => (
            <button
              key={part.id}
              type="button"
              onClick={() => onPartFilterChange(part.id)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer transition ${
                activePartFilter === part.id
                  ? isDark
                    ? 'bg-white text-gray-900 font-semibold'
                    : 'bg-gray-900 text-white font-semibold'
                  : isDark
                    ? 'bg-[#202228] text-[#a1a1aa] hover:text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {part.id === 'part-1'
                ? `Part 1 (${part.questionCount})`
                : `Part 2 (${part.questionCount})`}
            </button>
          ))}
        </div>
      )}

      {/* Pill/list selector matching clean horizontal/scrollable navigation */}
      <div
        role="listbox"
        aria-label="Question list"
        className="max-h-44 overflow-y-auto space-y-1 pr-1"
      >
        {visibleQuestions.map((q) => {
          const qSess = session.questionSessions[q.id];
          const isActive = q.id === session.activeQuestionId;
          const status = qSess?.completionStatus ?? 'not-started';
          const prefix = q.partId === 'part-1' ? `Q${q.order}` : `Task ${q.order}`;

          return (
            <button
              key={q.id}
              type="button"
              role="option"
              aria-selected={isActive}
              onClick={() => onSelectQuestion(q.id)}
              className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-left transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                isActive
                  ? isDark
                    ? 'bg-white text-gray-900 font-semibold'
                    : 'bg-blue-600 text-white font-semibold'
                  : isDark
                    ? 'bg-[#1f2026] hover:bg-[#282a32] text-[#d4d4d8]'
                    : 'bg-gray-50 hover:bg-gray-100 text-gray-800 border border-gray-200'
              }`}
            >
              <span className="truncate">
                <span className="opacity-70 mr-1.5">{prefix}:</span>
                {q.title.replace(/^Task \d+:\s*/, '')}
              </span>
              <StatusIcon status={status} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
