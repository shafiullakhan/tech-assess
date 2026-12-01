import { AssessmentConfig } from '../../features/assessment/domain/entities';

/**
 * CodeBench intentionally ships with zero predefined assessment packages.
 * All assessments are created and published manually by recruiters via the Recruiter Dashboard.
 */
export const ASSESSMENT_CONFIGS: AssessmentConfig[] = [];

export function findAssessmentConfigById(configId: string): AssessmentConfig | undefined {
  return ASSESSMENT_CONFIGS.find((c) => c.id === configId);
}
