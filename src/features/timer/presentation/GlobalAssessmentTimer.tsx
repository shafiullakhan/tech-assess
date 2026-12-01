import { useEffect, useRef, useState } from 'react';
import { Clock } from 'lucide-react';
import {
  computeRemainingMs,
  formatRemainingClock,
  getTimerWarningLevel,
  isDeadlineExpired,
  TimerWarningThresholds,
} from '../domain/timerRules';

interface GlobalAssessmentTimerProps {
  deadlineAt: number;
  thresholds: TimerWarningThresholds;
  isActive: boolean;
  onExpire: () => void;
}

/**
 * Displays the global assessment countdown derived from an absolute deadline timestamp.
 * Switching questions or refreshing does not reset the deadline.
 */
export function GlobalAssessmentTimer({
  deadlineAt,
  thresholds,
  isActive,
  onExpire,
}: GlobalAssessmentTimerProps) {
  const [remainingMs, setRemainingMs] = useState<number>(() => computeRemainingMs(deadlineAt));
  const expiredFiredRef = useRef(false);

  useEffect(() => {
    expiredFiredRef.current = false;
    setRemainingMs(computeRemainingMs(deadlineAt));
  }, [deadlineAt]);

  useEffect(() => {
    if (!isActive) return;

    const tick = () => {
      const now = Date.now();
      const next = computeRemainingMs(deadlineAt, now);
      setRemainingMs(next);
      if (isDeadlineExpired(deadlineAt, now) && !expiredFiredRef.current) {
        expiredFiredRef.current = true;
        onExpire();
      }
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [deadlineAt, isActive, onExpire]);

  const warningLevel = getTimerWarningLevel(remainingMs, thresholds);
  const clockText = formatRemainingClock(remainingMs);

  const badgeStyle =
    warningLevel === 'critical' || warningLevel === 'expired'
      ? 'text-rose-600 bg-rose-500/10 border-rose-500/30'
      : warningLevel === 'warning'
        ? 'text-amber-600 bg-amber-500/10 border-amber-500/30'
        : 'text-gray-900 bg-transparent border-transparent';

  return (
    <div
      role="timer"
      aria-live="polite"
      aria-label={`Remaining assessment time ${clockText}`}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${badgeStyle}`}
    >
      <Clock className="w-4 h-4 opacity-70" />
      <span className="font-mono text-xl font-bold tracking-tight tabular-nums leading-none">
        {clockText}
      </span>
      {warningLevel === 'warning' && (
        <span className="text-[11px] font-semibold uppercase tracking-wide">Low</span>
      )}
      {warningLevel === 'critical' && (
        <span className="text-[11px] font-semibold uppercase tracking-wide">Final min</span>
      )}
    </div>
  );
}
