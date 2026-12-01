import { ReactNode } from 'react';
import { X } from 'lucide-react';

interface ConfirmationDialogProps {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  confirmClassName?: string;
  isDark?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Accessible confirmation modal dialog for irreversible actions such as publishing or submitting.
 */
export function ConfirmationDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = 'Cancel',
  confirmClassName = 'bg-emerald-600 hover:bg-emerald-500 text-white',
  isDark = true,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
    >
      <div
        className={`w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border p-5 space-y-4 text-xs ${
          isDark
            ? 'bg-[#17181c] border-[#2e3038] text-[#e4e4e7]'
            : 'bg-white border-gray-200 text-gray-900'
        }`}
      >
        <div className="flex items-center justify-between border-b border-current/10 pb-2.5">
          <h3 className="text-sm font-bold">{title}</h3>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={onCancel}
            className="p-1 rounded hover:bg-current/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2 leading-relaxed">{children}</div>

        <div className="flex justify-end gap-2 pt-2 border-t border-current/10">
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 rounded-lg border border-current/20 hover:bg-current/10 cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-1.5 rounded-lg font-semibold cursor-pointer ${confirmClassName}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
