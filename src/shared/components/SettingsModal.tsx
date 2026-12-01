import { RotateCcw, X } from 'lucide-react';
import { EditorPreferences } from '../../core/types/common';

interface SettingsModalProps {
  open: boolean;
  preferences: EditorPreferences;
  onUpdatePreferences: (patch: Partial<EditorPreferences>) => void;
  onResetSession?: () => Promise<void>;
  onClose: () => void;
}

/**
 * Editor preference configuration and session reset modal.
 */
export function SettingsModal({
  open,
  preferences,
  onUpdatePreferences,
  onResetSession,
  onClose,
}: SettingsModalProps) {
  if (!open) return null;

  const isDark = preferences.theme === 'dark';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="editor-settings-title"
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
    >
      <div
        className={`w-full max-w-md rounded-xl border shadow-2xl overflow-hidden ${
          isDark
            ? 'bg-[#17181c] border-[#2e3038] text-[#e4e4e7]'
            : 'bg-white border-gray-200 text-gray-900'
        }`}
      >
        <div className="px-4 py-3 border-b border-current/10 flex items-center justify-between">
          <h2 id="editor-settings-title" className="font-semibold text-sm">
            Editor Preferences
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1 rounded hover:bg-current/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="block opacity-75">Theme</span>
              <select
                value={preferences.theme}
                onChange={(e) => onUpdatePreferences({ theme: e.target.value as 'dark' | 'light' })}
                className={`w-full px-2 py-1.5 rounded border outline-none ${
                  isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                }`}
              >
                <option value="dark">Dark</option>
                <option value="light">Light</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="block opacity-75">Font Size (px)</span>
              <input
                type="number"
                min={11}
                max={22}
                value={preferences.fontSize}
                onChange={(e) =>
                  onUpdatePreferences({
                    fontSize: Math.max(11, Math.min(22, Number(e.target.value))),
                  })
                }
                className={`w-full px-2 py-1.5 rounded border outline-none ${
                  isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                }`}
              />
            </label>

            <label className="space-y-1">
              <span className="block opacity-75">Tab Size</span>
              <select
                value={preferences.tabSize}
                onChange={(e) => onUpdatePreferences({ tabSize: Number(e.target.value) })}
                className={`w-full px-2 py-1.5 rounded border outline-none ${
                  isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                }`}
              >
                <option value={2}>2 spaces</option>
                <option value={4}>4 spaces</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="block opacity-75">Word Wrap</span>
              <select
                value={preferences.wordWrap}
                onChange={(e) => onUpdatePreferences({ wordWrap: e.target.value as 'on' | 'off' })}
                className={`w-full px-2 py-1.5 rounded border outline-none ${
                  isDark ? 'bg-[#111215] border-[#2e3038]' : 'bg-gray-50 border-gray-300'
                }`}
              >
                <option value="on">On</option>
                <option value="off">Off</option>
              </select>
            </label>
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center justify-between cursor-pointer">
              <span>Show Editor Minimap</span>
              <input
                type="checkbox"
                checked={preferences.minimap}
                onChange={(e) => onUpdatePreferences({ minimap: e.target.checked })}
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span>Auto-Format with Prettier on Save</span>
              <input
                type="checkbox"
                checked={preferences.autoFormatOnSave}
                onChange={(e) => onUpdatePreferences({ autoFormatOnSave: e.target.checked })}
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span>Auto-Insert Imports on Snippet Expansion</span>
              <input
                type="checkbox"
                checked={preferences.autoImportOnSnippet}
                onChange={(e) => onUpdatePreferences({ autoImportOnSnippet: e.target.checked })}
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span>Enable Real-Time ESLint Diagnostics</span>
              <input
                type="checkbox"
                checked={preferences.eslintEnabled}
                onChange={(e) => onUpdatePreferences({ eslintEnabled: e.target.checked })}
              />
            </label>
          </div>

          {onResetSession && (
            <div className="pt-3 border-t border-current/10 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  void onResetSession().then(onClose);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600/15 hover:bg-rose-600/25 text-rose-400 border border-rose-500/30 font-medium cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Abandon & Reset Session</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
