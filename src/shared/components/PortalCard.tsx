import { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

interface PortalCardProps {
  icon: ReactNode;
  badge: string;
  badgeClassName: string;
  title: string;
  description: string;
  actionLabel: string;
  to: string;
  buttonClassName: string;
  accentBorderClassName: string;
  isDark: boolean;
}

/**
 * Reusable portal entry card linking cleanly to a React Router route.
 */
export function PortalCard({
  icon,
  badge,
  badgeClassName,
  title,
  description,
  actionLabel,
  to,
  buttonClassName,
  accentBorderClassName,
  isDark,
}: PortalCardProps) {
  return (
    <article
      className={`rounded-xl border p-6 flex flex-col justify-between gap-5 transition ${
        isDark
          ? `bg-[#17181c] border-[#26272d] ${accentBorderClassName}`
          : `bg-white border-gray-200 ${accentBorderClassName} shadow-xs`
      }`}
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          {icon}
          <span
            className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${badgeClassName}`}
          >
            {badge}
          </span>
        </div>
        <h2 className="text-base font-bold tracking-tight">{title}</h2>
        <p className="text-xs opacity-75 leading-relaxed">{description}</p>
      </div>

      <Link
        to={to}
        className={`inline-flex items-center justify-center gap-1.5 w-full py-2.5 rounded-lg text-xs font-semibold transition ${buttonClassName}`}
      >
        <span>{actionLabel}</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </Link>
    </article>
  );
}
