import { BookOpen, Code2, Lock, Moon, ShieldCheck, Sun } from 'lucide-react';
import { PortalCard } from '../../../shared/components/PortalCard';

interface AssessmentStartScreenProps {
  isDark: boolean;
  onToggleTheme: () => void;
}

/**
 * Main portal landing page (/tech-assess/) providing direct route entry into Practice,
 * Candidate Assessment, and Recruiter Dashboard without fabricated data.
 */
export function AssessmentStartScreen({ isDark, onToggleTheme }: AssessmentStartScreenProps) {
  return (
    <main
      className={`min-h-screen flex flex-col ${
        isDark ? 'bg-[#111215] text-[#e4e4e7]' : 'bg-[#f1f5f9] text-gray-900'
      }`}
    >
      <header
        className={`px-6 py-3.5 border-b flex items-center justify-between ${
          isDark ? 'bg-[#17181c] border-[#26272d]' : 'bg-white border-gray-200'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center">
            <Code2 className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold text-sm tracking-tight">CodeBench</div>
            <div className="text-[11px] opacity-65">
              React &amp; React Native Technical Assessment Platform
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="p-2 rounded-lg hover:bg-current/10 transition cursor-pointer"
        >
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      <div className="flex-1 max-w-5xl w-full mx-auto px-6 py-12 space-y-8">
        <div className="space-y-2 max-w-2xl">
          <h1 className="text-2xl font-bold tracking-tight">Choose Your Workspace Experience</h1>
          <p className="text-sm opacity-75 leading-relaxed">
            CodeBench separates unrestricted candidate onboarding practice, timed candidate
            assessments, and recruiter assessment authoring and evaluation workflows.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <PortalCard
            icon={<BookOpen className="w-5 h-5 text-emerald-400" />}
            badge="~3–5 min"
            badgeClassName="bg-emerald-600/20 text-emerald-400"
            title="Practice Portal"
            description="Short 5-step guided walkthrough covering code editing, execution output, diagnostics, unit testing, and submission. Unrestricted clipboard; never recorded."
            actionLabel="Start Guided Practice"
            to="/practice"
            buttonClassName="bg-emerald-600 hover:bg-emerald-500 text-white"
            accentBorderClassName="hover:border-emerald-500/60"
            isDark={isDark}
          />

          <PortalCard
            icon={<ShieldCheck className="w-5 h-5 text-blue-400" />}
            badge="Controlled"
            badgeClassName="bg-blue-600/20 text-blue-400"
            title="Candidate Assessment"
            description="Distraction-minimised timed coding assessment with minimal starter code, per-question isolated sessions, autosave recovery, and monitoring controls."
            actionLabel="Enter Assessment"
            to="/assessment"
            buttonClassName="bg-blue-600 hover:bg-blue-500 text-white"
            accentBorderClassName="hover:border-blue-500/60"
            isDark={isDark}
          />

          <PortalCard
            icon={<Lock className="w-5 h-5 text-amber-400" />}
            badge="Recruiter Console"
            badgeClassName="bg-amber-600/20 text-amber-400"
            title="Recruiter Dashboard"
            description="Author and validate questions from scratch or copy/paste, build immutable assessments, manage candidate invitations, and review submitted code evidence."
            actionLabel="Open Recruiter Dashboard"
            to="/recruiter"
            buttonClassName={
              isDark
                ? 'border border-[#3f3f46] bg-[#1f2026] hover:bg-[#2a2c34] text-white'
                : 'border border-gray-300 bg-gray-50 hover:bg-gray-100 text-gray-900'
            }
            accentBorderClassName="hover:border-amber-500/60"
            isDark={isDark}
          />
        </div>
      </div>
    </main>
  );
}
