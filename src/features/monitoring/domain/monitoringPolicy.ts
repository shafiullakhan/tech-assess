import {
  MonitoringAction,
  MonitoringEventType,
  MonitoringPolicyConfig,
} from '../../../core/api/platformContracts';

export const DEFAULT_STRICT_MONITORING_POLICY: MonitoringPolicyConfig = {
  strictFullscreen: true,
  reloadPolicy: 'invalidate',
  blurPolicy: 'warn',
  blurGraceMs: 1200,
  maxWarnings: 3,
  eventActions: {
    'fullscreen-entered': 'log',
    'rules-acknowledged': 'log',
    'fullscreen-exit': 'invalidate',
    'tab-switch': 'invalidate',
    'page-hidden': 'invalidate',
    'navigation-attempt': 'invalidate',
    'page-close': 'invalidate',
    'page-reload': 'invalidate',
    'window-blur': 'warn',
    'external-copy': 'warn',
    'external-paste': 'warn',
    'cross-question-paste': 'warn',
    'external-drop': 'warn',
  },
};

export const RELAXED_MONITORING_POLICY: MonitoringPolicyConfig = {
  strictFullscreen: false,
  reloadPolicy: 'recover',
  blurPolicy: 'log',
  blurGraceMs: 2500,
  maxWarnings: 10,
  eventActions: {
    'fullscreen-entered': 'log',
    'rules-acknowledged': 'log',
    'fullscreen-exit': 'warn',
    'tab-switch': 'warn',
    'page-hidden': 'warn',
    'navigation-attempt': 'warn',
    'page-close': 'log',
    'page-reload': 'log',
    'window-blur': 'log',
    'external-copy': 'warn',
    'external-paste': 'warn',
    'cross-question-paste': 'warn',
    'external-drop': 'warn',
  },
};

/**
 * Evaluates a browser monitoring event against the assessment's configured policy.
 */
export function evaluateMonitoringPolicy(
  policy: MonitoringPolicyConfig,
  eventType: MonitoringEventType,
  currentWarningCount: number
): {
  actionApplied: MonitoringAction;
  shouldInvalidate: boolean;
  nextWarningCount: number;
} {
  let action: MonitoringAction = policy.eventActions[eventType] ?? 'log';

  if (eventType === 'page-reload') {
    action = policy.reloadPolicy === 'invalidate' ? 'invalidate' : 'log';
  } else if (eventType === 'window-blur') {
    action = policy.blurPolicy;
  }

  let nextWarningCount = currentWarningCount;
  if (action === 'warn') {
    nextWarningCount += 1;
    if (policy.maxWarnings > 0 && nextWarningCount > policy.maxWarnings) {
      action = 'invalidate';
    }
  }

  const shouldInvalidate = action === 'invalidate' || action === 'terminate';
  return {
    actionApplied: action,
    shouldInvalidate,
    nextWarningCount,
  };
}
