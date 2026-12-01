import ts from 'typescript';
import { AuthoringQuestionRecord } from '../../../core/api/platformContracts';
import { QuestionType } from '../../questions/domain/entities';

export interface QuestionValidationIssue {
  field:
    | 'id'
    | 'title'
    | 'description'
    | 'instructions'
    | 'questionType'
    | 'framework'
    | 'entryFile'
    | 'starterFiles'
    | 'dependencies'
    | 'expectedBehavior'
    | 'rubricCriteria'
    | 'evaluationCriteria'
    | 'suggestedDurationMinutes'
    | 'points'
    | 'testFiles'
    | 'attentionComparison';
  message: string;
  severity: 'error' | 'warning';
}

export interface QuestionValidationReport {
  valid: boolean;
  issues: QuestionValidationIssue[];
  byField: Record<string, QuestionValidationIssue[]>;
}

const VALID_QUESTION_TYPES: ReadonlySet<QuestionType> = new Set([
  'attention-detail',
  'react-component',
  'hooks-state',
  'api-integration',
  'pagination-infinite-scroll',
  'list-performance',
  'form-validation',
  'typescript-modelling',
  'component-architecture',
  'react-native-web',
]);

const UNSUPPORTED_BROWSER_PACKAGES = new Set([
  'react-native-camera',
  'react-native-vision-camera',
  'react-native-fs',
  'react-native-ble-plx',
  'react-native-biometrics',
  '@react-native-async-storage/async-storage',
  'expo-camera',
  'expo-secure-store',
  'fs',
  'node:fs',
  'child_process',
  'node:child_process',
  'net',
  'node:net',
]);

function checkSyntax(path: string, code: string): boolean {
  const kind = path.endsWith('.tsx')
    ? ts.ScriptKind.TSX
    : path.endsWith('.ts')
      ? ts.ScriptKind.TS
      : path.endsWith('.jsx')
        ? ts.ScriptKind.JSX
        : ts.ScriptKind.JS;
  const sf = ts.createSourceFile(path, code, ts.ScriptTarget.Latest, true, kind);
  const parseDiagnostics = (sf as unknown as { parseDiagnostics?: ts.Diagnostic[] })
    .parseDiagnostics;
  return Boolean(parseDiagnostics && parseDiagnostics.length > 0);
}

/**
 * Validates all recruiter-authored fields without mutating question content.
 */
export function validateAuthoringQuestion(
  question: AuthoringQuestionRecord,
  existingIds: ReadonlySet<string>,
  isNewQuestion: boolean
): QuestionValidationReport {
  const issues: QuestionValidationIssue[] = [];

  if (!question.id.trim() || !/^[a-zA-Z0-9_-]+$/.test(question.id)) {
    issues.push({
      field: 'id',
      message: 'Question ID must be non-empty and contain only letters, numbers, "-" or "_".',
      severity: 'error',
    });
  } else if (isNewQuestion && existingIds.has(question.id)) {
    issues.push({
      field: 'id',
      message: `Duplicate question identifier "${question.id}". Choose a unique ID.`,
      severity: 'error',
    });
  }

  if (question.title.trim().length < 5) {
    issues.push({
      field: 'title',
      message: 'Question title must be at least 5 characters.',
      severity: 'error',
    });
  }

  if (question.description.trim().length < 15) {
    issues.push({
      field: 'description',
      message: 'Question description must be at least 15 characters.',
      severity: 'error',
    });
  }

  const nonEmptyInstructions = question.instructions.filter((i) => i.trim().length > 0);
  if (nonEmptyInstructions.length === 0) {
    issues.push({
      field: 'instructions',
      message: 'Provide at least one clear candidate instruction.',
      severity: 'error',
    });
  }

  if (!question.questionType || !VALID_QUESTION_TYPES.has(question.questionType as QuestionType)) {
    issues.push({
      field: 'questionType',
      message: 'Explicitly select a valid question type.',
      severity: 'error',
    });
  }

  if (
    (question.framework !== 'react' && question.framework !== 'react-native') ||
    (question.language !== 'javascript' && question.language !== 'typescript')
  ) {
    issues.push({
      field: 'framework',
      message: 'Framework must be react/react-native and language javascript/typescript.',
      severity: 'error',
    });
  } else if (question.questionType !== 'attention-detail' && question.entryFile) {
    const isTsFile = /\.(ts|tsx)$/.test(question.entryFile);
    const isJsFile = /\.(js|jsx)$/.test(question.entryFile);
    if (question.language === 'typescript' && !isTsFile) {
      issues.push({
        field: 'framework',
        message: `Language "typescript" requires a .ts/.tsx entry file (got "${question.entryFile}").`,
        severity: 'error',
      });
    } else if (question.language === 'javascript' && !isJsFile) {
      issues.push({
        field: 'framework',
        message: `Language "javascript" requires a .js/.jsx entry file (got "${question.entryFile}").`,
        severity: 'error',
      });
    }
  }

  if (question.expectedBehavior.trim().length < 10) {
    issues.push({
      field: 'expectedBehavior',
      message: 'Document expected behavior (at least 10 characters).',
      severity: 'error',
    });
  }

  if (
    !Number.isFinite(question.suggestedDurationMinutes) ||
    question.suggestedDurationMinutes <= 0
  ) {
    issues.push({
      field: 'suggestedDurationMinutes',
      message: 'Time allocation must be a positive number of minutes.',
      severity: 'error',
    });
  }

  if (!Number.isFinite(question.points) || question.points <= 0) {
    issues.push({
      field: 'points',
      message: 'Scoring weight / points must be greater than 0.',
      severity: 'error',
    });
  }

  // Validate weighted rubric criteria if defined, plus legacy evaluationCriteria summary
  const rubric = question.rubricCriteria ?? [];
  if (rubric.length > 0) {
    const totalWeight = rubric.reduce(
      (sum, c) => sum + (Number.isFinite(c.weight) ? c.weight : 0),
      0
    );
    if (Math.abs(totalWeight - 100) > 0.01) {
      issues.push({
        field: 'rubricCriteria',
        message: `Rubric criterion weights must total 100% (currently ${totalWeight}%).`,
        severity: 'error',
      });
    }
    for (const criterion of rubric) {
      if (!criterion.name.trim() || criterion.weight <= 0) {
        issues.push({
          field: 'rubricCriteria',
          message: 'Every rubric criterion must include a name and positive weight.',
          severity: 'error',
        });
        break;
      }
    }
  } else if (
    question.evaluationCriteria.length === 0 ||
    question.evaluationCriteria.every((c) => !c.trim())
  ) {
    issues.push({
      field: 'evaluationCriteria',
      message: 'Define evaluation criteria / weighted rubric items totaling 100%.',
      severity: 'error',
    });
  }

  // Starter code & file validation
  const starterEntries = Object.entries(question.starterFiles);
  if (starterEntries.length === 0) {
    issues.push({
      field: 'starterFiles',
      message: 'Starter code must include at least one file.',
      severity: 'error',
    });
  }

  if (!question.entryFile.startsWith('/') || !question.starterFiles[question.entryFile]) {
    issues.push({
      field: 'entryFile',
      message: `Entry file "${question.entryFile}" must start with "/" and exist in starterFiles.`,
      severity: 'error',
    });
  }

  for (const [path, code] of starterEntries) {
    if (!path.startsWith('/') || path.includes('..') || !/\.(tsx?|jsx?|json|css)$/.test(path)) {
      issues.push({
        field: 'starterFiles',
        message: `Invalid file path "${path}". Paths must start with "/" and use .ts/.tsx/.js/.jsx/.json/.css.`,
        severity: 'error',
      });
      continue;
    }

    if (/\.(tsx?|jsx?)$/.test(path) && code.trim().length > 0 && checkSyntax(path, code)) {
      issues.push({
        field: 'starterFiles',
        message: `Starter file "${path}" has syntax errors.`,
        severity: 'error',
      });
    }
  }

  // Dependencies check
  for (const [pkg, ver] of Object.entries(question.dependencies)) {
    if (!pkg.trim() || !ver.trim()) {
      issues.push({
        field: 'dependencies',
        message: `Dependency "${pkg}" must declare a valid version.`,
        severity: 'error',
      });
    }
    if (UNSUPPORTED_BROWSER_PACKAGES.has(pkg)) {
      issues.push({
        field: 'dependencies',
        message: `Dependency "${pkg}" is native/server-only and unsupported in browser preview.`,
        severity: 'error',
      });
    }
  }

  // Test files check
  if (question.questionType !== 'attention-detail') {
    const testEntries = Object.entries(question.testFiles);
    if (testEntries.length === 0) {
      issues.push({
        field: 'testFiles',
        message: 'Coding questions should define at least one test file.',
        severity: 'warning',
      });
    }
    for (const [tPath, tCode] of testEntries) {
      if (!/\.test\.(tsx?|jsx?)$/.test(tPath)) {
        issues.push({
          field: 'testFiles',
          message: `Test file "${tPath}" must end with .test.ts, .test.tsx, .test.js, or .test.jsx.`,
          severity: 'error',
        });
      }
      if (!tCode.trim()) {
        issues.push({
          field: 'testFiles',
          message: `Test file "${tPath}" must not be empty.`,
          severity: 'error',
        });
      } else if (/\.(tsx?|jsx?)$/.test(tPath) && checkSyntax(tPath, tCode)) {
        issues.push({
          field: 'testFiles',
          message: `Test file "${tPath}" contains syntax errors.`,
          severity: 'error',
        });
      }
    }
  } else if (!question.attentionComparison || question.attentionComparison.options.length < 2) {
    issues.push({
      field: 'attentionComparison',
      message:
        'Attention-to-detail questions require reference/candidate snippets and >= 2 options.',
      severity: 'error',
    });
  }

  const byField: Record<string, QuestionValidationIssue[]> = {};
  for (const issue of issues) {
    if (!byField[issue.field]) byField[issue.field] = [];
    byField[issue.field].push(issue);
  }

  return {
    valid: issues.every((i) => i.severity !== 'error'),
    issues,
    byField,
  };
}
