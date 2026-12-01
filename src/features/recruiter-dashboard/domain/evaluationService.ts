import {
  AutomatedEvaluationSummary,
  CriterionScoreRecord,
} from '../../../core/api/platformContracts';
import { Diagnostic, TestResult } from '../../../core/types/common';
import { ExecutionStatus } from '../../code-execution/domain/executionTypes';

/**
 * Extracts strictly factual automated observations from candidate code diagnostics and tests.
 * Never invents passing or failing results when tests have not been executed.
 */
export function buildAutomatedEvaluationSummary(
  diagnostics: readonly Diagnostic[],
  testResults: readonly TestResult[],
  executionStatus: ExecutionStatus,
  executionLogs: readonly string[] = []
): AutomatedEvaluationSummary {
  const compilerErrors = diagnostics.filter((d) => d.severity === 'error');
  const syntaxErrors = compilerErrors.filter(
    (d) => d.source === 'typescript' || d.source === 'eslint'
  );
  const failingTests = testResults
    .filter((t) => t.status === 'failed')
    .map((t) => ({
      name: `${t.suite} > ${t.name}`,
      filePath: t.filePath,
      error: t.error ?? 'Assertion failed',
    }));

  const runtimeErrors = diagnostics
    .filter((d) => d.source === 'runtime' && d.severity === 'error')
    .map((d) => d.message);

  return {
    compiledWithoutErrors: compilerErrors.length === 0,
    compilerErrorCount: compilerErrors.length,
    syntaxErrorCount: syntaxErrors.length,
    testsExecuted: testResults.length > 0,
    testsExecutedCount: testResults.length,
    testsPassedCount: testResults.filter((t) => t.status === 'passed').length,
    testsFailedCount: failingTests.length,
    failingTests,
    runtimeErrors,
    executionLogs: [...executionLogs],
    timedOut: executionStatus === 'timeout',
  };
}

/**
 * Computes weighted score contribution per criterion and overall normalized score (0-100).
 */
export function computeCriterionWeightedTotal(scores: readonly CriterionScoreRecord[]): {
  normalizedScore: number;
  totalWeight: number;
} {
  const totalWeight = scores.reduce((sum, s) => sum + s.weight, 0);
  if (totalWeight <= 0) {
    return { normalizedScore: 0, totalWeight: 0 };
  }
  const weightedSum = scores.reduce(
    (sum, s) => sum + (Math.max(0, Math.min(100, s.scorePercent)) * s.weight) / 100,
    0
  );
  const normalizedScore = Number((weightedSum / (totalWeight / 100) || 0).toFixed(2));
  return { normalizedScore, totalWeight };
}

/**
 * Ensures every scored criterion links to concrete candidate-code or test evidence.
 */
export function validateEvaluationEvidence(scores: readonly CriterionScoreRecord[]): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (scores.length === 0) {
    errors.push('Score at least one evaluation criterion before saving.');
  }
  for (const s of scores) {
    if (!Number.isFinite(s.scorePercent) || s.scorePercent < 0 || s.scorePercent > 100) {
      errors.push(`Criterion "${s.criterionName}" score must be between 0 and 100.`);
    }
    if (!s.evidenceReference.trim()) {
      errors.push(
        `Criterion "${s.criterionName}" requires an evidence reference (e.g. file/line or test result).`
      );
    }
    if (!s.justification.trim()) {
      errors.push(`Criterion "${s.criterionName}" requires brief scoring justification.`);
    }
  }
  return { valid: errors.length === 0, errors };
}
