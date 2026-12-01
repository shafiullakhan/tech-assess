import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  KeyRound,
  Maximize2,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { AssessmentDefinitionRecord } from '../../../core/api/platformContracts';
import {
  checkBrowserCompatibility,
  requestAndVerifyFullscreen,
} from '../../monitoring/application/useAssessmentMonitor';

interface PreAssessmentFlowProps {
  assessments: AssessmentDefinitionRecord[];
  isDark: boolean;
  onCancel: () => void;
  onStartAuthorizedSession: (payload: {
    assessmentId: string;
    candidateName: string;
    candidateEmail: string;
    rulesAcknowledgedAt: number;
    fullscreenVerifiedAt: number;
  }) => Promise<void>;
}

/**
 * Multi-step pre-assessment lifecycle:
 * 1. Candidate details & assessment selection
 * 2. Assessment instructions, privacy & monitoring disclosure, and explicit acknowledgement
 * 3. Browser compatibility verification & direct-gesture Fullscreen gate before timer starts
 */
export function PreAssessmentFlow({
  assessments,
  isDark,
  onCancel,
  onStartAuthorizedSession,
}: PreAssessmentFlowProps) {
  const published = assessments.filter((a) => a.status === 'published');
  const [step, setStep] = useState<'setup' | 'disclosure' | 'fullscreen'>('setup');
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string>(published[0]?.id ?? '');
  const [candidateName, setCandidateName] = useState('Alex Rivera');
  const [candidateEmail, setCandidateEmail] = useState('alex.rivera@example.com');
  const [rulesAcknowledged, setRulesAcknowledged] = useState(false);
  const [acknowledgedAt, setAcknowledgedAt] = useState<number>(0);
  const [compat] = useState(() => checkBrowserCompatibility());
  const [fullscreenError, setFullscreenError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const selected = published.find((a) => a.id === selectedAssessmentId) ?? published[0];

  const handleAuthNext = (e: React.FormEvent) => {
    e.preventDefault();
    if (!candidateName.trim() || !candidateEmail.trim() || !selected) return;
    setStep('disclosure');
  };

  const handleDisclosureNext = () => {
    if (!rulesAcknowledged) return;
    setAcknowledgedAt(Date.now());
    setStep('fullscreen');
  };

  const handleEnterFullscreenAndStart = async () => {
    if (!selected || starting) return;
    setFullscreenError(null);
    setStarting(true);

    if (selected.monitoringPolicy.strictFullscreen) {
      const fs = await requestAndVerifyFullscreen();
      if (!fs.entered) {
        setFullscreenError(
          fs.error ||
            'Fullscreen mode is required for this assessment. Please enable fullscreen and try again.'
        );
        setStarting(false);
        return;
      }
    }

    try {
      await onStartAuthorizedSession({
        assessmentId: selected.id,
        candidateName: candidateName.trim(),
        candidateEmail: candidateEmail.trim(),
        rulesAcknowledgedAt: acknowledgedAt || Date.now(),
        fullscreenVerifiedAt: Date.now(),
      });
    } catch (err) {
      setFullscreenError(
        err instanceof Error ? err.message : 'Unable to start assessment session.'
      );
      setStarting(false);
    }
  };

  return (
    <main
      className={`min-h-screen flex items-center justify-center p-6 ${
        isDark ? 'bg-[#111215] text-[#e4e4e7]' : 'bg-[#f1f5f9] text-gray-900'
      }`}
    >
      <section
        className={`w-full max-w-2xl rounded-2xl border p-7 space-y-6 ${
          isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200 shadow-sm'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-xs opacity-75 hover:opacity-100 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-2 text-[11px] font-medium opacity-70">
            <span className={step === 'setup' ? 'text-blue-400 font-bold' : ''}>
              1. Assessment Setup
            </span>
            <span>›</span>
            <span className={step === 'disclosure' ? 'text-blue-400 font-bold' : ''}>
              2. Rules & Privacy
            </span>
            <span>›</span>
            <span className={step === 'fullscreen' ? 'text-blue-400 font-bold' : ''}>
              3. Fullscreen & Start
            </span>
          </div>
        </div>

        {step === 'setup' && published.length === 0 && (
          <div className="space-y-4 text-center py-6">
            <h1 className="text-lg font-bold">No Published Assessments Available</h1>
            <p className="text-xs opacity-75 max-w-md mx-auto leading-relaxed">
              CodeBench contains no predefined assessment sets. Open the Recruiter Dashboard to
              author questions, configure an assessment, and publish it before launching a candidate
              session.
            </p>
            <div>
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white cursor-pointer"
              >
                Return to Portal
              </button>
            </div>
          </div>
        )}

        {step === 'setup' && published.length > 0 && (
          <form onSubmit={handleAuthNext} className="space-y-4">
            <div className="flex items-center gap-2.5">
              <KeyRound className="w-5 h-5 text-blue-400" />
              <h1 className="text-lg font-bold">Candidate Assessment Setup</h1>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1 sm:col-span-2">
                <span className="block opacity-75">Assessment</span>
                <select
                  value={selectedAssessmentId}
                  onChange={(e) => setSelectedAssessmentId(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg border outline-none ${
                    isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                  }`}
                >
                  {published.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title} ({a.durationMinutes} min)
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="block opacity-75">Full Name</span>
                <input
                  required
                  value={candidateName}
                  onChange={(e) => setCandidateName(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg border outline-none ${
                    isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                  }`}
                />
              </label>

              <label className="space-y-1">
                <span className="block opacity-75">Email</span>
                <input
                  required
                  type="email"
                  value={candidateEmail}
                  onChange={(e) => setCandidateEmail(e.target.value)}
                  className={`w-full px-3 py-2 rounded-lg border outline-none ${
                    isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                  }`}
                />
              </label>
            </div>

            {selected && (
              <div
                className={`rounded-xl border p-3.5 text-xs space-y-1 ${
                  isDark ? 'bg-[#111215] border-[#26272d]' : 'bg-gray-50 border-gray-200'
                }`}
              >
                <div className="font-semibold">{selected.title}</div>
                <p className="opacity-75">{selected.description}</p>
                <div className="opacity-70">
                  Duration: {selected.durationMinutes} min · {selected.questionIds.length} items ·
                  Clipboard: {selected.clipboardPolicy}
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white cursor-pointer"
              >
                Continue to Rules & Disclosure
              </button>
            </div>
          </form>
        )}

        {step === 'disclosure' && selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <Eye className="w-5 h-5 text-amber-400" />
              <h1 className="text-lg font-bold">Assessment Rules & Monitoring Disclosure</h1>
            </div>

            <div
              className={`rounded-xl border p-4 text-xs space-y-2.5 leading-relaxed ${
                isDark ? 'bg-[#111215] border-[#26272d]' : 'bg-gray-50 border-gray-200'
              }`}
            >
              <p>
                <strong>What is monitored:</strong> This assessment uses visible browser event
                monitoring (fullscreen status, tab visibility, sustained window focus loss,
                navigation/reload attempts, and external/cross-question clipboard attempts). No
                webcam, microphone, or biometric recording is performed.
              </p>
              <p>
                <strong>Strict policy triggers:</strong> Exiting fullscreen, switching tabs, or
                navigating away invalidates the active session under strict policy. External
                clipboard paste and cross-question copy/paste are blocked and recorded.
              </p>
              <p>
                <strong>Data storage & retention:</strong> Your code snapshots, approach notes, and
                monitoring timeline are retained for {selected.retentionDays} days for authorized
                recruiter evaluation. Accidental technical issues can be reported to your assessment
                coordinator using your candidate reference.
              </p>
            </div>

            <label className="flex items-start gap-2.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={rulesAcknowledged}
                onChange={(e) => setRulesAcknowledged(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                I acknowledge the assessment rules, fullscreen requirement, clipboard policy, and
                monitoring disclosure above.
              </span>
            </label>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep('setup')}
                className="px-3 py-2 rounded-lg text-xs border border-current/20 cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                disabled={!rulesAcknowledged}
                onClick={handleDisclosureNext}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white cursor-pointer disabled:opacity-40"
              >
                Continue to System Check
              </button>
            </div>
          </div>
        )}

        {step === 'fullscreen' && selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <h1 className="text-lg font-bold">Browser Check & Fullscreen Start</h1>
            </div>

            <div
              className={`rounded-xl border p-4 text-xs space-y-2 ${
                isDark ? 'bg-[#111215] border-[#26272d]' : 'bg-gray-50 border-gray-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <span>Fullscreen API Support</span>
                {compat.fullscreenSupported ? (
                  <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Supported
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-rose-400 font-semibold">
                    <XCircle className="w-3.5 h-3.5" /> Unavailable
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span>Browser Storage / Autosave</span>
                {compat.storageAvailable ? (
                  <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Ready
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-rose-400 font-semibold">
                    <XCircle className="w-3.5 h-3.5" /> Blocked
                  </span>
                )}
              </div>
            </div>

            <p className="text-xs opacity-80 leading-relaxed">
              The global {selected.durationMinutes}-minute assessment timer starts only after
              fullscreen mode is verified.
            </p>

            {fullscreenError && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-400">
                {fullscreenError}
              </div>
            )}

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep('disclosure')}
                className="px-3 py-2 rounded-lg text-xs border border-current/20 cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                disabled={
                  starting ||
                  (selected.monitoringPolicy.strictFullscreen && !compat.fullscreenSupported)
                }
                onClick={() => void handleEnterFullscreenAndStart()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-40"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>
                  {starting ? 'Starting Session...' : 'Enter Fullscreen & Start Assessment'}
                </span>
              </button>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
