import { Eye, Maximize2, ShieldAlert, Wifi, WifiOff } from 'lucide-react';

interface MonitoringStatusBadgeProps {
  isFullscreen: boolean;
  isOnline: boolean;
  warningCount: number;
  strictMode: boolean;
}

/**
 * Small, persistent visible indicator communicating monitoring, fullscreen,
 * session validity, and connection status cleanly without deceptive styling.
 */
export function MonitoringStatusBadge({
  isFullscreen,
  isOnline,
  warningCount,
  strictMode,
}: MonitoringStatusBadgeProps) {
  return (
    <div
      aria-label="Assessment monitoring status"
      className="hidden xl:inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border border-black/10 bg-white text-[11px] text-gray-700"
    >
      <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
        <Eye className="w-3 h-3" />
        Monitoring Active
      </span>
      <span className="opacity-30">|</span>
      <span
        className={`inline-flex items-center gap-1 font-medium ${
          isFullscreen || !strictMode ? 'text-gray-700' : 'text-rose-600'
        }`}
      >
        <Maximize2 className="w-3 h-3" />
        {isFullscreen ? 'Fullscreen' : strictMode ? 'No Fullscreen' : 'Windowed'}
      </span>
      {warningCount > 0 && (
        <>
          <span className="opacity-30">|</span>
          <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
            <ShieldAlert className="w-3 h-3" />
            {warningCount} warning{warningCount > 1 ? 's' : ''}
          </span>
        </>
      )}
      <span className="opacity-30">|</span>
      <span className="inline-flex items-center gap-1 opacity-75">
        {isOnline ? (
          <Wifi className="w-3 h-3 text-emerald-600" />
        ) : (
          <WifiOff className="w-3 h-3 text-rose-600" />
        )}
        {isOnline ? 'Online' : 'Offline'}
      </span>
    </div>
  );
}
