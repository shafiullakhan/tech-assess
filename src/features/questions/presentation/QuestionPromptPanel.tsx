import { QuestionSession } from '../../assessment/domain/entities';
import { QuestionDefinition } from '../domain/entities';

interface QuestionPromptPanelProps {
  question: QuestionDefinition;
  questionSession: QuestionSession;
  onSelectAttentionOption: (optionId: string) => void;
  onChangeApproachExplanation: (text: string) => void;
  isDark: boolean;
}

/**
 * Displays question requirements, Attention-to-Detail comparison choices,
 * or candidate approach explanation input.
 */
export function QuestionPromptPanel({
  question,
  questionSession,
  onSelectAttentionOption,
  onChangeApproachExplanation,
  isDark,
}: QuestionPromptPanelProps) {
  const frameworkLabel = question.framework === 'react-native' ? 'React Native' : 'React';
  const languageLabel = question.language === 'typescript' ? 'TypeScript' : 'JavaScript';

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-base font-bold tracking-tight">{question.title}</h2>
          <span className="text-[11px] opacity-65 font-medium">
            ~{question.suggestedDurationMinutes}m guidance
          </span>
        </div>
        <p className="text-xs opacity-70 mt-0.5">
          {frameworkLabel} + {languageLabel} · {questionSession.completionStatus.replace('-', ' ')}
        </p>
      </div>

      <p className="text-xs leading-relaxed opacity-90">{question.description}</p>

      <ul className="space-y-1.5 text-xs leading-relaxed opacity-85 list-disc pl-4">
        {question.instructions.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ul>

      {question.questionType === 'attention-detail' && question.attentionComparison && (
        <div className="space-y-3 pt-2 border-t border-current/10">
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider opacity-70">
              {question.attentionComparison.referenceLabel}
            </div>
            <pre
              className={`p-2.5 rounded-lg text-[11px] font-mono overflow-x-auto border ${
                isDark
                  ? 'bg-[#111215] border-[#26272d] text-sky-200'
                  : 'bg-gray-50 border-gray-200 text-gray-900'
              }`}
            >
              {question.attentionComparison.referenceSnippet}
            </pre>

            <div className="text-[11px] font-semibold uppercase tracking-wider opacity-70">
              {question.attentionComparison.candidateLabel}
            </div>
            <pre
              className={`p-2.5 rounded-lg text-[11px] font-mono overflow-x-auto border ${
                isDark
                  ? 'bg-[#111215] border-[#26272d] text-amber-200'
                  : 'bg-gray-50 border-gray-200 text-gray-900'
              }`}
            >
              {question.attentionComparison.candidateSnippet}
            </pre>
          </div>

          <fieldset className="space-y-1.5">
            <legend className="text-[11px] font-semibold uppercase tracking-wider opacity-70 mb-1">
              Select the accurate finding
            </legend>
            {question.attentionComparison.options.map((opt) => {
              const selected = questionSession.selectedOptionId === opt.id;
              return (
                <label
                  key={opt.id}
                  className={`flex items-start gap-2 p-2 rounded-lg border text-xs cursor-pointer transition ${
                    selected
                      ? isDark
                        ? 'bg-blue-600/20 border-blue-500 text-white'
                        : 'bg-blue-50 border-blue-500 text-blue-950'
                      : isDark
                        ? 'bg-[#1f2026] border-[#2e3038] hover:border-[#4b5563]'
                        : 'bg-white border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <input
                    type="radio"
                    name={`attention-${question.id}`}
                    checked={selected}
                    onChange={() => onSelectAttentionOption(opt.id)}
                    className="mt-0.5"
                  />
                  <span>{opt.label}</span>
                </label>
              );
            })}
          </fieldset>
        </div>
      )}

      {question.requiresApproachExplanation && (
        <div className="pt-2 border-t border-current/10 space-y-1.5">
          <label
            htmlFor={`approach-${question.id}`}
            className="block text-xs font-medium opacity-85"
          >
            Approach notes
          </label>
          <textarea
            id={`approach-${question.id}`}
            rows={3}
            value={questionSession.approachExplanation ?? ''}
            onChange={(e) => onChangeApproachExplanation(e.target.value)}
            placeholder="Add brief notes about your solution..."
            className={`w-full rounded-lg border px-2.5 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500 ${
              isDark
                ? 'bg-[#111215] border-[#2d2f36] text-[#e4e4e7]'
                : 'bg-white border-gray-300 text-gray-900'
            }`}
          />
        </div>
      )}
    </div>
  );
}
