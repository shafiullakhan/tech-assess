import { ArrowRight, BookOpen, Code2, Lock, Moon, ShieldCheck, Sun } from 'lucide-react';

interface AssessmentStartScreenProps {
  isDark: boolean;
  onEnterPractice: () => void;
  onEnterAssessment: () => void;
  onEnterRecruiter: () => void;
  onToggleTheme: () => void;
}

/**
 * Role-based entry portal cleanly separating Practice Mode, Candidate Assessment Portal,
 * and Recruiter Dashboard.
 */
export function AssessmentStartScreen({
  isDark,
  onEnterPractice,
  onEnterAssessment,
  onEnterRecruiter,
  onToggleTheme,
}: AssessmentStartScreenProps) {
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
              React & React Native Technical Assessment Platform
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
            CodeBench separates unrestricted candidate onboarding practice, monitored timed
            assessments, and local recruiter authoring &amp; review workflows.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* 1. Practice Portal */}
          <article
            className={`rounded-2xl border p-6 flex flex-col justify-between gap-5 ${
              isDark
                ? 'bg-[#17181c] border-[#26272d] hover:border-emerald-500/60'
                : 'bg-white border-gray-200 hover:border-emerald-400 shadow-xs'
            }`}
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <BookOpen className="w-5 h-5 text-emerald-400" />
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-600/20 text-emerald-400">
                  ~3–5 min
                </span>
              </div>
              <h2 className="text-base font-bold">Practice Portal</h2>
              <p className="text-xs opacity-75 leading-relaxed">
                Short guided walkthrough to test editing, live code execution, syntax diagnostics,
                and question switching. Unrestricted clipboard; never recorded.
              </p>
            </div>
            <button
              type="button"
              onClick={onEnterPractice}
              className="inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
            >
              <span>Start Guided Practice</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </article>

          {/* 2. Candidate Assessment Portal */}
          <article
            className={`rounded-2xl border p-6 flex flex-col justify-between gap-5 ${
              isDark
                ? 'bg-[#17181c] border-[#26272d] hover:border-blue-500/60'
                : 'bg-white border-gray-200 hover:border-blue-400 shadow-xs'
            }`}
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <ShieldCheck className="w-5 h-5 text-blue-400" />
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-600/20 text-blue-400">
                  Controlled
                </span>
              </div>
              <h2 className="text-base font-bold">Candidate Assessment</h2>
              <p className="text-xs opacity-75 leading-relaxed">
                Timed coding assessment with minimal starter code, fullscreen verification, visible
                deviation monitoring, and question-scoped clipboard isolation.
              </p>
            </div>
            <button
              type="button"
              onClick={onEnterAssessment}
              className="inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white cursor-pointer"
            >
              <span>Enter Assessment</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </article>

          {/* 3. Recruiter Dashboard */}
          <article
            className={`rounded-2xl border p-6 flex flex-col justify-between gap-5 ${
              isDark
                ? 'bg-[#17181c] border-[#26272d] hover:border-amber-500/60'
                : 'bg-white border-gray-200 hover:border-amber-400 shadow-xs'
            }`}
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <Lock className="w-5 h-5 text-amber-400" />
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-600/20 text-amber-400">
                  Recruiter Only
                </span>
              </div>
              <h2 className="text-base font-bold">Recruiter Dashboard</h2>
              <p className="text-xs opacity-75 leading-relaxed">
                Manage assessments, author/copy-paste/validate immutable question versions, inspect
                candidate timelines, and complete rubric evaluations.
              </p>
            </div>
            <button
              type="button"
              onClick={onEnterRecruiter}
              className={`inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                isDark
                  ? 'border-[#3f3f46] bg-[#1f2026] hover:bg-[#2a2c34] text-white'
                  : 'border-gray-300 bg-gray-50 hover:bg-gray-100 text-gray-900'
              }`}
            >
              <span>Open Recruiter Dashboard</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </article>
        </div>
      </div>
    </main>
  );
}
