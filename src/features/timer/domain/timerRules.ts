/**
 * Warning severity state derived from the remaining assessment time.
 */
export type TimerWarningLevel = 'normal' | 'warning' | 'critical' | 'expired';

/**
 * Thresholds (in milliseconds) for visual timer warnings.
 */
export interface TimerWarningThresholds {
  warningMs: number;
  criticalMs: number;
}

export const DEFAULT_TIMER_THRESHOLDS: TimerWarningThresholds = {
  warningMs: 10 * 60 * 1000, // 10 minutes remaining
  criticalMs: 3 * 60 * 1000, // 3 minutes remaining
};

/**
 * Computes the absolute epoch timestamp when the assessment expires.
 */
export function computeDeadlineAt(startedAt: number, totalDurationMinutes: number): number {
  return startedAt + totalDurationMinutes * 60 * 1000;
}

/**
 * Computes remaining milliseconds against an absolute deadline timestamp.
 */
export function computeRemainingMs(deadlineAt: number, now = Date.now()): number {
  return Math.max(0, deadlineAt - now);
}

/**
 * Returns true once the global deadline has been reached or passed.
 */
export function isDeadlineExpired(deadlineAt: number, now = Date.now()): boolean {
  return now >= deadlineAt;
}

/**
 * Determines warning severity from remaining time and configured thresholds.
 */
export function getTimerWarningLevel(
  remainingMs: number,
  thresholds: TimerWarningThresholds = DEFAULT_TIMER_THRESHOLDS
): TimerWarningLevel {
  if (remainingMs <= 0) return 'expired';
  if (remainingMs <= thresholds.criticalMs) return 'critical';
  if (remainingMs <= thresholds.warningMs) return 'warning';
  return 'normal';
}

/**
 * Formats remaining milliseconds as MM:SS (or HH:MM:SS when >= 60 minutes if desired, or total MM:SS).
 */
export function formatRemainingClock(remainingMs: number): string {
  const totalSeconds = Math.ceil(Math.max(0, remainingMs) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
