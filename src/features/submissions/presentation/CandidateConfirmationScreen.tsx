import { CheckCircle2, Clock } from 'lucide-react';
import { CandidateSubmissionConfirmation } from '../domain/entities';

interface CandidateConfirmationScreenProps {
  confirmation: CandidateSubmissionConfirmation;
  isDark: boolean;
  onReturnHome: () => void;
}

/**
 * Candidate-facing post-submission confirmation screen.
 * Strictly omits scores, pass/fail indicators, hidden test results, and recruiter feedback.
 */
export function CandidateConfirmationScreen({
  confirmation,
  isDark,
  onReturnHome,
}: CandidateConfirmationScreenProps) {
  return (
    <main
      className={`min-h-screen flex items-center justify-center p-6 ${
        isDark ? 'bg-[#111215] text-[#e4e4e7]' : 'bg-[#f1f5f9] text-gray-900'
      }`}
    >
      <section
        aria-labelledby="submission-heading"
        className={`w-full max-w-lg rounded-2xl border p-8 space-y-6 ${
          isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200 shadow-sm'
        }`}
      >
        <div className="flex items-center gap-3">
          {confirmation.status === 'expired' ? (
            <Clock className="w-8 h-8 text-amber-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-8 h-8 text-emerald-400 shrink-0" />
          )}
          <div>
            <h1 id="submission-heading" className="text-xl font-bold tracking-tight">
              {confirmation.status === 'expired' ? 'Assessment Time Ended' : 'Assessment Submitted'}
            </h1>
            <p className="text-xs opacity-70">{confirmation.assessmentTitle}</p>
          </div>
        </div>

        <p className="text-sm leading-relaxed opacity-90">{confirmation.message}</p>

        <dl
          className={`rounded-xl border p-4 space-y-2.5 text-xs ${
            isDark ? 'bg-[#111215] border-[#26272d]' : 'bg-gray-50 border-gray-200'
          }`}
        >
          <div className="flex justify-between gap-4">
            <dt className="opacity-65">Submission Reference</dt>
            <dd className="font-mono font-semibold">{confirmation.submissionReference}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="opacity-65">Submitted Timestamp</dt>
            <dd className="font-mono">{new Date(confirmation.submittedAt).toLocaleString()}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="opacity-65">Responses Recorded</dt>
            <dd className="font-medium">
              {confirmation.answeredQuestions} of {confirmation.totalQuestions} items
            </dd>
          </div>
        </dl>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onReturnHome}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            Return to Assessment Portal
          </button>
        </div>
      </section>
    </main>
  );
}
