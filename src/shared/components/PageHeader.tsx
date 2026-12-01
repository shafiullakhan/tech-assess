import { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  breadcrumbs?: BreadcrumbItem[];
  actions?: ReactNode;
  isDark?: boolean;
}

/**
 * Reusable developer-tool page header with optional breadcrumbs and contextual actions.
 */
export function PageHeader({
  title,
  subtitle,
  breadcrumbs,
  actions,
  isDark = true,
}: PageHeaderProps) {
  return (
    <header
      className={`px-5 py-3 border-b flex items-center justify-between gap-4 flex-wrap shrink-0 ${
        isDark
          ? 'bg-[#17181c] border-[#26272d] text-[#e4e4e7]'
          : 'bg-white border-gray-200 text-gray-900'
      }`}
    >
      <div className="min-w-0 space-y-0.5">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-[11px] opacity-70">
            {breadcrumbs.map((crumb, idx) => (
              <span key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1">
                {idx > 0 && <ChevronRight className="w-3 h-3 opacity-60" />}
                {crumb.to ? (
                  <Link to={crumb.to} className="hover:underline hover:opacity-100">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="font-medium opacity-95">{crumb.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        <h1 className="text-sm font-bold tracking-tight truncate">{title}</h1>
        {subtitle && <p className="text-[11px] opacity-65 truncate">{subtitle}</p>}
      </div>

      {actions && <div className="flex items-center gap-2 shrink-0 flex-wrap">{actions}</div>}
    </header>
  );
}
