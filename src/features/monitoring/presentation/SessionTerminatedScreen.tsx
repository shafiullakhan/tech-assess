import { ShieldOff } from 'lucide-react';

interface SessionTerminatedScreenProps {
  reason: string;
  candidateReference: string;
  isDark: boolean;
  onReturnHome: () => void;
}

/**
 * Neutral termination screen displayed when a monitoring policy invalidates an assessment.
 * Confirms candidate work and event history were preserved without exposing scoring details.
 */
export function SessionTerminatedScreen({
  reason,
  candidateReference,
  isDark,
  onReturnHome,
}: SessionTerminatedScreenProps) {
  return (
    <main
      className={`min-h-screen flex items-center justify-center p-6 ${
        isDark ? 'bg-[#111215] text-[#e4e4e7]' : 'bg-[#f1f5f9] text-gray-900'
      }`}
    >
      <section
        aria-labelledby="terminated-heading"
        className={`w-full max-w-lg rounded-2xl border p-7 space-y-5 ${
          isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200 shadow-sm'
        }`}
      >
        <div className="flex items-center gap-3">
          <ShieldOff className="w-8 h-8 text-rose-400 shrink-0" />
          <div>
            <h1 id="terminated-heading" className="text-xl font-bold">
              Assessment Session Ended
            </h1>
            <p className="text-xs opacity-70">
              Candidate Reference: <code>{candidateReference}</code>
            </p>
          </div>
        </div>

        <p className="text-sm leading-relaxed opacity-90">
          This assessment session was terminated according to the configured assessment monitoring
          policy. Further editing and submission are disabled.
        </p>

        <div
          className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${
            isDark ? 'bg-[#111215] border-[#26272d]' : 'bg-gray-50 border-gray-200'
          }`}
        >
          <div className="font-semibold">Recorded Policy Event</div>
          <div className="opacity-80 font-mono">{reason}</div>
        </div>

        <p className="text-xs opacity-75 leading-relaxed">
          Your saved source files and event timeline have been preserved for recruiter review. If
          this interruption was caused by a browser or hardware failure, contact your assessment
          coordinator with your candidate reference above.
        </p>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onReturnHome}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white cursor-pointer"
          >
            Return to Portal
          </button>
        </div>
      </section>
    </main>
  );
}
