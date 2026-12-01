import { describe, expect, it } from 'vitest';
import { AuthoringQuestionRecord } from '../../src/core/api/platformContracts';
import { QuestionClipboardManager } from '../../src/features/code-editor/domain/clipboardGuard';
import {
  DEFAULT_STRICT_MONITORING_POLICY,
  RELAXED_MONITORING_POLICY,
  evaluateMonitoringPolicy,
} from '../../src/features/monitoring/domain/monitoringPolicy';
import { validateAuthoringQuestion } from '../../src/features/question-authoring/domain/questionValidator';

function makeValidQuestion(
  overrides: Partial<AuthoringQuestionRecord> = {}
): AuthoringQuestionRecord {
  const now = Date.now();
  return {
    id: 'custom-rn-orders',
    version: 1,
    status: 'draft',
    isImmutable: false,
    partId: 'part-2',
    order: 1,
    title: 'Build Paginated Orders Screen',
    description: 'Implement a paged FlatList component with cursor deduplication and retry.',
    instructions: ['Load first page on mount', 'Show retry button on failure'],
    questionType: 'pagination-infinite-scroll',
    difficulty: 'senior',
    framework: 'react-native',
    language: 'typescript',
    suggestedDurationMinutes: 20,
    points: 30,
    entryFile: '/App.tsx',
    starterFiles: {
      '/App.tsx': `import { View, Text } from 'react-native';\nexport default function Orders() { return <View><Text>Orders</Text></View>; }\n`,
    },
    dependencies: {
      react: '18.3.1',
      'react-dom': '18.3.1',
      'react-native-web': '0.19.13',
    },
    testFiles: {
      '/App.test.tsx': `describe('Orders', () => { it('works', () => { expect(true).toBe(true); }); });`,
    },
    expectedBehavior: 'Renders orders cleanly with pull-to-refresh.',
    evaluationCriteria: ['Handles cursor deduplication', 'Clean TypeScript types'],
    visibility: 'assessment',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('Monitoring Policy Engine', () => {
  it('immediately invalidates strict assessment sessions on fullscreen exit, tab switch, or reload', () => {
    const fsExit = evaluateMonitoringPolicy(DEFAULT_STRICT_MONITORING_POLICY, 'fullscreen-exit', 0);
    expect(fsExit.actionApplied).toBe('invalidate');
    expect(fsExit.shouldInvalidate).toBe(true);

    const tabSwitch = evaluateMonitoringPolicy(DEFAULT_STRICT_MONITORING_POLICY, 'tab-switch', 0);
    expect(tabSwitch.shouldInvalidate).toBe(true);

    const reload = evaluateMonitoringPolicy(DEFAULT_STRICT_MONITORING_POLICY, 'page-reload', 0);
    expect(reload.shouldInvalidate).toBe(true);
  });

  it('counts warnings on blur under strict policy and invalidates once maxWarnings is exceeded', () => {
    const w1 = evaluateMonitoringPolicy(DEFAULT_STRICT_MONITORING_POLICY, 'window-blur', 0);
    expect(w1.actionApplied).toBe('warn');
    expect(w1.shouldInvalidate).toBe(false);
    expect(w1.nextWarningCount).toBe(1);

    const w4 = evaluateMonitoringPolicy(
      DEFAULT_STRICT_MONITORING_POLICY,
      'window-blur',
      DEFAULT_STRICT_MONITORING_POLICY.maxWarnings
    );
    expect(w4.actionApplied).toBe('invalidate');
    expect(w4.shouldInvalidate).toBe(true);
  });

  it('logs reload and blur events under relaxed monitoring policy', () => {
    const reload = evaluateMonitoringPolicy(RELAXED_MONITORING_POLICY, 'page-reload', 0);
    expect(reload.actionApplied).toBe('log');
    expect(reload.shouldInvalidate).toBe(false);
  });
});

describe('Question-Scoped Clipboard Manager', () => {
  it('allows copy and paste inside the same question', () => {
    const mgr = new QuestionClipboardManager();
    mgr.copy('q-1', 'const items = [];');

    const result = mgr.checkPaste('q-1');
    expect(result.allowed).toBe(true);
    if (result.allowed) {
      expect(result.text).toBe('const items = [];');
      expect(result.actionType).toBe('internal-paste');
    }
  });

  it('blocks external paste when nothing was copied inside the question', () => {
    const mgr = new QuestionClipboardManager();
    const result = mgr.checkPaste('q-1', 'external stolen snippet');
    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.actionType).toBe('external-paste-blocked');
    }
  });

  it('blocks paste when OS clipboard text differs from internal buffer', () => {
    const mgr = new QuestionClipboardManager();
    mgr.copy('q-1', 'internal snippet');
    const result = mgr.checkPaste('q-1', 'different external text');
    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.actionType).toBe('external-paste-blocked');
    }
  });

  it('clears buffer on question switch and blocks cross-question paste', () => {
    const mgr = new QuestionClipboardManager();
    mgr.copy('q-1', 'helperFn()');

    // Without clearing, direct target mismatch is blocked
    const directMismatch = mgr.checkPaste('q-2');
    expect(directMismatch.allowed).toBe(false);
    if (!directMismatch.allowed) {
      expect(directMismatch.actionType).toBe('cross-question-paste-blocked');
      expect(directMismatch.sourceQuestionId).toBe('q-1');
    }

    // After switching questions, buffer is cleared and cross-question paste remains blocked
    mgr.onQuestionSwitch();
    const afterSwitch = mgr.checkPaste('q-2');
    expect(afterSwitch.allowed).toBe(false);
    if (!afterSwitch.allowed) {
      expect(afterSwitch.actionType).toBe('cross-question-paste-blocked');
    }
  });
});

describe('Question Authoring Validator', () => {
  it('accepts a valid TypeScript React Native authoring question', () => {
    const report = validateAuthoringQuestion(makeValidQuestion(), new Set(['other-id']), true);
    expect(report.valid).toBe(true);
    expect(report.issues.filter((i) => i.severity === 'error')).toHaveLength(0);
  });

  it('rejects duplicate IDs, syntax errors, unsupported browser packages, bad paths, and missing criteria', () => {
    const broken = makeValidQuestion({
      id: 'existing-q',
      title: 'Hi',
      description: 'Short',
      suggestedDurationMinutes: 0,
      points: 0,
      entryFile: 'App.tsx',
      starterFiles: {
        '/App.tsx': 'export function Broken( { return <div>; }',
        'relative/../evil.ts': 'export const x = 1;',
      },
      dependencies: {
        'react-native-fs': '2.20.0',
      },
      testFiles: {
        '/wrongname.ts': '',
      },
      evaluationCriteria: [],
    });

    const report = validateAuthoringQuestion(broken, new Set(['existing-q']), true);
    expect(report.valid).toBe(false);

    const fields = new Set(report.issues.map((i) => i.field));
    expect(fields.has('id')).toBe(true);
    expect(fields.has('title')).toBe(true);
    expect(fields.has('description')).toBe(true);
    expect(fields.has('suggestedDurationMinutes')).toBe(true);
    expect(fields.has('points')).toBe(true);
    expect(fields.has('entryFile')).toBe(true);
    expect(fields.has('starterFiles')).toBe(true);
    expect(fields.has('dependencies')).toBe(true);
    expect(fields.has('testFiles')).toBe(true);
    expect(fields.has('evaluationCriteria')).toBe(true);
  });

  it('rejects rubric criteria whose weights do not sum to 100% and JS/TS file mismatches', () => {
    const mismatch = makeValidQuestion({
      language: 'javascript',
      entryFile: '/App.tsx',
      rubricCriteria: [
        {
          id: 'c1',
          name: 'Correctness',
          description: 'Core behavior',
          weight: 50,
          expectedBehavior: 'Works',
          requiredEdgeCases: [],
          evaluationGuidance: 'Run tests',
          mode: 'automated',
        },
        {
          id: 'c2',
          name: 'Quality',
          description: 'Code style',
          weight: 25,
          expectedBehavior: 'Clean',
          requiredEdgeCases: [],
          evaluationGuidance: 'Review',
          mode: 'human',
        },
      ],
    });

    const report = validateAuthoringQuestion(mismatch, new Set(), true);
    expect(report.valid).toBe(false);
    expect(report.byField.rubricCriteria).toBeDefined();
    expect(report.byField.framework).toBeDefined();
  });
});
