import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { RecruiterDashboard } from '../../src/features/recruiter-dashboard/presentation/RecruiterDashboard';
import { CandidateConfirmationScreen } from '../../src/features/submissions/presentation/CandidateConfirmationScreen';

describe('Candidate and Recruiter Experience Separation', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders candidate confirmation without scores, pass/fail, or recruiter notes', () => {
    render(
      <CandidateConfirmationScreen
        isDark={true}
        onReturnHome={vi.fn()}
        confirmation={{
          sessionId: 'sess-123',
          assessmentTitle: 'Custom Recruiter Assessment',
          submissionReference: 'CB-20261201-ABC123',
          submittedAt: Date.now(),
          status: 'submitted',
          totalQuestions: 3,
          answeredQuestions: 3,
          message: 'Your assessment responses have been received and recorded.',
        }}
      />
    );

    expect(screen.getByText('Assessment Submitted')).toBeInTheDocument();
    expect(screen.getByText('CB-20261201-ABC123')).toBeInTheDocument();
    expect(screen.queryByText(/score/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/strong hire/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/pass|fail/i)).not.toBeInTheDocument();
  });

  it('renders empty recruiter dashboard state with zero preloaded assessments or synthetic records', async () => {
    render(
      <MemoryRouter>
        <RecruiterDashboard section="overview" isDark={true} />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Welcome to Your Recruiter Workspace/i)).toBeInTheDocument();
    expect(
      screen.getByText(/No predefined assessment sets or sample questions are loaded/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Create Question/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Create Assessment/i })).toBeInTheDocument();
  });
});
