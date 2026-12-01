import {
  ArrowLeft,
  BookOpenCheck,
  ClipboardCheck,
  Code2,
  FileCode2,
  LayoutDashboard,
  Users,
  X,
} from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';

interface DashboardSidebarProps {
  isDark: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS = [
  { to: '/recruiter', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/recruiter/questions', label: 'Question Bank', icon: FileCode2, end: false },
  { to: '/recruiter/assessments', label: 'Assessments', icon: BookOpenCheck, end: false },
  { to: '/recruiter/candidates', label: 'Candidates', icon: Users, end: false },
  { to: '/recruiter/results', label: 'Results', icon: ClipboardCheck, end: false },
];

/**
 * Persistent responsive sidebar navigation for Recruiter Dashboard routes.
 */
export function DashboardSidebar({ isDark, mobileOpen, onCloseMobile }: DashboardSidebarProps) {
  const sidebarBody = (
    <div className="h-full flex flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-2">
          <Link to="/" onClick={onCloseMobile} className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center">
              <Code2 className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-bold leading-tight">CodeBench</div>
              <div className="text-[10px] opacity-60">Recruiter Console</div>
            </div>
          </Link>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="lg:hidden p-1 rounded hover:bg-current/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav aria-label="Recruiter navigation" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition ${
                    isActive
                      ? 'bg-blue-600 text-white'
                      : isDark
                        ? 'text-[#d4d4d8] hover:bg-[#23252d]'
                        : 'text-gray-700 hover:bg-gray-100'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 border-t border-current/10 space-y-2">
        <Link
          to="/"
          onClick={onCloseMobile}
          className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs opacity-75 hover:opacity-100 transition ${
            isDark ? 'hover:bg-[#23252d]' : 'hover:bg-gray-100'
          }`}
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Main Portal</span>
        </Link>
        <p className="px-3 text-[10px] opacity-55 leading-relaxed">
          Local browser storage mode. Connect backend services for multi-user recruiter roles.
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        className={`hidden lg:block w-60 shrink-0 border-r ${
          isDark ? 'bg-[#15161a] border-[#26272d]' : 'bg-white border-gray-200'
        }`}
      >
        {sidebarBody}
      </aside>

      {/* Mobile / tablet drawer overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={onCloseMobile} />
          <aside
            className={`relative w-64 max-w-[80vw] h-full border-r z-10 ${
              isDark ? 'bg-[#15161a] border-[#26272d]' : 'bg-white border-gray-200'
            }`}
          >
            {sidebarBody}
          </aside>
        </div>
      )}
    </>
  );
}
