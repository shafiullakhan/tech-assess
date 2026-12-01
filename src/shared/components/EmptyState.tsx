import { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
  isDark?: boolean;
}

/**
 * Reusable empty-state panel without fabricated placeholder records.
 */
export function EmptyState({ title, description, action, icon, isDark = true }: EmptyStateProps) {
  return (
    <div
      className={`rounded-xl border border-dashed p-7 text-center space-y-3 ${
        isDark
          ? 'bg-[#17181c] border-[#2e3038] text-[#e4e4e7]'
          : 'bg-white border-gray-300 text-gray-800'
      }`}
    >
      {icon && <div className="flex justify-center opacity-80">{icon}</div>}
      <div className="space-y-1">
        <h3 className="text-sm font-bold">{title}</h3>
        <p className="text-xs opacity-75 max-w-lg mx-auto leading-relaxed">{description}</p>
      </div>
      {action && <div className="pt-1 flex justify-center gap-2 flex-wrap">{action}</div>}
    </div>
  );
}
