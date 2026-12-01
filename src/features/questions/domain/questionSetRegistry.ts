import { QuestionDefinition } from './entities';

/**
 * CodeBench intentionally contains zero preloaded assessment questions.
 * Recruiters author or copy-paste every question in the Question Bank.
 */
export const QUESTION_REGISTRY: QuestionDefinition[] = [];

export function getQuestionsByIds(
  ids: readonly string[],
  sourceQuestions: readonly QuestionDefinition[] = QUESTION_REGISTRY
): QuestionDefinition[] {
  const byId = new Map(sourceQuestions.map((q) => [q.id, q]));
  return ids.map((id) => byId.get(id)).filter((q): q is QuestionDefinition => Boolean(q));
}
