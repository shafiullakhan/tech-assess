import { AssessmentConfig } from '../../assessment/domain/entities';
import { QuestionDefinition } from '../domain/entities';

export interface ConfigValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Validates that an AssessmentConfig and its referenced QuestionDefinitions are internally consistent.
 */
export function validateAssessmentConfiguration(
  config: AssessmentConfig,
  questions: QuestionDefinition[]
): ConfigValidationResult {
  const errors: string[] = [];
  const byId = new Map(questions.map((q) => [q.id, q]));

  if (!config.id.trim()) errors.push('Assessment config id must not be empty.');
  if (config.totalDurationMinutes <= 0) {
    errors.push(`Assessment "${config.id}" totalDurationMinutes must be positive.`);
  }
  if (config.questionIds.length === 0) {
    errors.push(`Assessment "${config.id}" must reference at least one question.`);
  }

  const seen = new Set<string>();
  for (const qId of config.questionIds) {
    if (seen.has(qId)) {
      errors.push(`Duplicate question id "${qId}" in assessment "${config.id}".`);
    }
    seen.add(qId);

    const question = byId.get(qId);
    if (!question) {
      errors.push(`Missing question definition "${qId}" for assessment "${config.id}".`);
      continue;
    }

    if (question.questionType === 'attention-detail') {
      if (!question.attentionComparison || question.attentionComparison.options.length < 2) {
        errors.push(`Attention-detail question "${qId}" must define comparison options.`);
      }
    } else {
      if (!question.starterFiles[question.entryFile]) {
        errors.push(
          `Coding question "${qId}" entryFile "${question.entryFile}" is missing from starterFiles.`
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
