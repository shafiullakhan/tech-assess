import { CheckCircle2 } from 'lucide-react';

interface SaveStatusProps {
  lastSavedAt?: number;
  label?: string;
}

/**
 * Displays deterministic persistence timestamp or active autosave indicator.
 */
export function SaveStatus({ lastSavedAt, label }: SaveStatusProps) {
  const text = label
    ? label
    : lastSavedAt
      ? `Saved ${new Date(lastSavedAt).toLocaleTimeString([], {
          hour: 'numeric',
          minute: '2-digit',
        })}`
      : 'Autosave active';

  return (
    <span className="inline-flex items-center gap-1 text-[11px] opacity-75">
      <CheckCircle2 className="w-3 h-3 text-emerald-500" />
      <span>{text}</span>
    </span>
  );
}
