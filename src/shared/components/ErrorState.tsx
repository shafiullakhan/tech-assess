import { AlertCircle } from 'lucide-react';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

/**
 * Accessible error banner with optional recovery retry button.
 */
export function ErrorState({ title = 'Action Required', message, onRetry }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-300 flex items-start justify-between gap-3"
    >
      <div className="flex items-start gap-2">
        <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
        <div>
          <div className="font-semibold">{title}</div>
          <div className="opacity-90 mt-0.5">{message}</div>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-2.5 py-1 rounded border border-rose-400/40 hover:bg-rose-500/15 text-xs shrink-0 cursor-pointer"
        >
          Retry
        </button>
      )}
    </div>
  );
}
