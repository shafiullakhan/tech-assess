import { ResultAvailabilityPolicy, RecruiterReport } from '../domain/entities';

/**
 * Repository contract for retrieving recruiter-only evaluation reports.
 * In production, an authenticated backend service implements this interface.
 */
export interface RecruiterReportRepository {
  getDemonstrationReport(policy: ResultAvailabilityPolicy): Promise<RecruiterReport>;
}
