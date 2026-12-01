import { useEffect, useState } from 'react';
import { MonitoringEventType, MonitoringPolicyConfig } from '../../../core/api/platformContracts';

export interface BrowserCompatibilityCheck {
  fullscreenSupported: boolean;
  storageAvailable: boolean;
  ready: boolean;
}

export function checkBrowserCompatibility(): BrowserCompatibilityCheck {
  const fullscreenSupported =
    typeof document !== 'undefined' &&
    Boolean(
      document.fullscreenEnabled ||
      typeof document.documentElement?.requestFullscreen === 'function'
    );

  let storageAvailable = false;
  try {
    storageAvailable = typeof window !== 'undefined' && Boolean(window.localStorage);
  } catch {
    storageAvailable = false;
  }

  return {
    fullscreenSupported,
    storageAvailable,
    ready: fullscreenSupported && storageAvailable,
  };
}

/**
 * Requests browser fullscreen directly from a user click event and waits
 * for fullscreen verification or error rejection.
 */
export async function requestAndVerifyFullscreen(): Promise<{
  entered: boolean;
  error?: string;
}> {
  if (typeof document === 'undefined' || !document.documentElement?.requestFullscreen) {
    return { entered: false, error: 'Browser Fullscreen API is unavailable.' };
  }

  if (document.fullscreenElement) {
    return { entered: true };
  }

  return new Promise((resolve) => {
    let settled = false;

    const cleanup = () => {
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('fullscreenerror', onError);
    };

    const finish = (entered: boolean, error?: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({ entered, error });
    };

    const onChange = () => {
      if (document.fullscreenElement) {
        finish(true);
      }
    };

    const onError = () => {
      finish(false, 'Fullscreen request was denied or blocked by the browser.');
    };

    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('fullscreenerror', onError);

    document.documentElement
      .requestFullscreen()
      .then(() => {
        if (document.fullscreenElement) {
          finish(true);
        } else {
          window.setTimeout(() => {
            finish(Boolean(document.fullscreenElement), 'Fullscreen could not be confirmed.');
          }, 250);
        }
      })
      .catch((err) => {
        finish(false, err instanceof Error ? err.message : 'Fullscreen permission was rejected.');
      });
  });
}

interface UseAssessmentMonitorOptions {
  enabled: boolean;
  policy: MonitoringPolicyConfig;
  onEvent: (eventType: MonitoringEventType, details: string) => void;
}

/**
 * Monitors supported browser deviation events (fullscreen exit, tab visibility,
 * sustained window focus loss, navigation/unload attempts) during active assessments.
 */
export function useAssessmentMonitor({ enabled, policy, onEvent }: UseAssessmentMonitorOptions) {
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;

    let blurTimer: number | null = null;

    const handleFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (!active && policy.strictFullscreen) {
        onEvent('fullscreen-exit', 'Candidate exited fullscreen during active assessment');
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        onEvent('tab-switch', 'Browser tab became hidden or switched');
      }
    };

    const handleBlur = () => {
      if (blurTimer !== null) window.clearTimeout(blurTimer);
      // Grace period prevents false positives from brief browser permission dialogs
      blurTimer = window.setTimeout(() => {
        if (document.visibilityState === 'visible' && !document.hasFocus()) {
          onEvent('window-blur', 'Window lost focus beyond configured grace threshold');
        }
      }, policy.blurGraceMs);
    };

    const handleFocus = () => {
      if (blurTimer !== null) {
        window.clearTimeout(blurTimer);
        blurTimer = null;
      }
    };

    const handlePageHide = () => {
      onEvent('navigation-attempt', 'Candidate navigated away or closed assessment page');
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      onEvent('page-reload', 'Reload or window close attempted during active assessment');
      e.preventDefault();
      e.returnValue = '';
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      if (blurTimer !== null) window.clearTimeout(blurTimer);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [enabled, policy, onEvent]);

  return { isFullscreen, isOnline };
}
