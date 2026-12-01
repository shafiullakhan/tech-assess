import { useState } from 'react';
import { Menu, Moon, Plus, Sun } from 'lucide-react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { DashboardSidebar } from '../../shared/components/DashboardSidebar';
import { BreadcrumbItem, PageHeader } from '../../shared/components/PageHeader';

interface RecruiterLayoutProps {
  isDark: boolean;
  onToggleTheme: () => void;
}

function getRouteHeaderMeta(pathname: string): {
  title: string;
  subtitle: string;
  breadcrumbs: BreadcrumbItem[];
  primaryAction?: { label: string; to: string };
} {
  if (pathname.endsWith('/questions/new')) {
    return {
      title: 'Create Question',
      subtitle: 'Author from scratch or copy and paste existing question specifications.',
      breadcrumbs: [
        { label: 'Recruiter', to: '/recruiter' },
        { label: 'Question Bank', to: '/recruiter/questions' },
        { label: 'Create Question' },
      ],
    };
  }
  if (pathname.includes('/questions')) {
    return {
      title: 'Question Bank',
      subtitle:
        'Recruiter-authored coding and attention-to-detail questions with weighted rubrics.',
      breadcrumbs: [{ label: 'Recruiter', to: '/recruiter' }, { label: 'Question Bank' }],
      primaryAction: { label: 'Create Question', to: '/recruiter/questions/new' },
    };
  }
  if (pathname.endsWith('/assessments/new')) {
    return {
      title: 'Create Assessment',
      subtitle: 'Select validated/published questions, weights, durations, and assessment rules.',
      breadcrumbs: [
        { label: 'Recruiter', to: '/recruiter' },
        { label: 'Assessments', to: '/recruiter/assessments' },
        { label: 'Create Assessment' },
      ],
    };
  }
  if (pathname.includes('/assessments')) {
    return {
      title: 'Assessment Management',
      subtitle: 'Manage draft, published immutable, paused, and archived assessments.',
      breadcrumbs: [{ label: 'Recruiter', to: '/recruiter' }, { label: 'Assessments' }],
      primaryAction: { label: 'Create Assessment', to: '/recruiter/assessments/new' },
    };
  }
  if (pathname.includes('/candidates')) {
    return {
      title: 'Candidate Management',
      subtitle: 'Track local candidate invitations and assessment session lifecycle.',
      breadcrumbs: [{ label: 'Recruiter', to: '/recruiter' }, { label: 'Candidates' }],
    };
  }
  if (pathname.includes('/results')) {
    return {
      title: 'Candidate Evaluation & Results',
      subtitle:
        'Inspect immutable submitted source files, automated test output, and evidence-backed rubric scores.',
      breadcrumbs: [{ label: 'Recruiter', to: '/recruiter' }, { label: 'Results' }],
    };
  }
  return {
    title: 'Recruiter Dashboard',
    subtitle: 'Overview of recruiter-authored assessments, question bank, and candidate sessions.',
    breadcrumbs: [{ label: 'Recruiter' }],
    primaryAction: { label: 'Create Assessment', to: '/recruiter/assessments/new' },
  };
}

/**
 * Dedicated Recruiter layout with persistent responsive sidebar, breadcrumbs, and route outlet.
 */
export function RecruiterLayout({ isDark, onToggleTheme }: RecruiterLayoutProps) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const location = useLocation();
  const meta = getRouteHeaderMeta(location.pathname);

  return (
    <div
      className={`min-h-screen flex ${
        isDark ? 'bg-[#111215] text-[#e4e4e7]' : 'bg-[#f1f5f9] text-gray-900'
      }`}
    >
      <DashboardSidebar
        isDark={isDark}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <PageHeader
          title={meta.title}
          subtitle={meta.subtitle}
          breadcrumbs={meta.breadcrumbs}
          isDark={isDark}
          actions={
            <>
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2 rounded-lg border border-current/20 hover:bg-current/10 cursor-pointer"
              >
                <Menu className="w-4 h-4" />
              </button>

              {meta.primaryAction && (
                <Link
                  to={meta.primaryAction.to}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{meta.primaryAction.label}</span>
                </Link>
              )}

              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                className="p-2 rounded-lg hover:bg-current/10 transition cursor-pointer"
              >
                {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>
            </>
          }
        />

        <main className="flex-1 max-w-6xl w-full mx-auto p-5 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
