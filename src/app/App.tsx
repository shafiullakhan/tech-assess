import { useEffect, useState } from 'react';
import { AssessmentDefinitionRecord } from '../core/api/platformContracts';
import { useAssessmentStore } from '../features/assessment/application/useAssessmentStore';
import { AssessmentStartScreen } from '../features/assessment/presentation/AssessmentStartScreen';
import { AssessmentWorkspace } from '../features/assessment/presentation/AssessmentWorkspace';
import { PreAssessmentFlow } from '../features/assessment/presentation/PreAssessmentFlow';
import { SessionTerminatedScreen } from '../features/monitoring/presentation/SessionTerminatedScreen';
import { PracticePortal } from '../features/practice/presentation/PracticePortal';
import { RecruiterDashboard } from '../features/recruiter-dashboard/presentation/RecruiterDashboard';
import { CandidateConfirmationScreen } from '../features/submissions/presentation/CandidateConfirmationScreen';
import { platformClient } from '../infrastructure/api/platformClient';

type PortalRoute = 'home' | 'practice' | 'pre-assessment' | 'recruiter';

/**
 * Root application router cleanly separating Practice Mode, Candidate Assessment Portal,
 * and Recruiter Dashboard.
 */
export default function App() {
  const hydrated = useAssessmentStore((s) => s.hydrated);
  const session = useAssessmentStore((s) => s.session);
  const confirmation = useAssessmentStore((s) => s.confirmation);
  const terminatedInfo = useAssessmentStore((s) => s.terminatedInfo);
  const preferences = useAssessmentStore((s) => s.preferences);

  const hydrate = useAssessmentStore((s) => s.hydrate);
  const startAuthorizedAssessment = useAssessmentStore((s) => s.startAuthorizedAssessment);
  const clearConfirmationToHome = useAssessmentStore((s) => s.clearConfirmationToHome);
  const updatePreferences = useAssessmentStore((s) => s.updatePreferences);

  const [route, setRoute] = useState<PortalRoute>('home');
  const [availableAssessments, setAvailableAssessments] = useState<AssessmentDefinitionRecord[]>(
    []
  );

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', preferences.theme === 'dark');
  }, [preferences.theme]);

  const isDark = preferences.theme === 'dark';

  const enterPreAssessment = async () => {
    const list = await platformClient.listAssessments(false);
    setAvailableAssessments(list);
    setRoute('pre-assessment');
  };

  if (!hydrated) {
    return (
      <div
        className={`h-screen w-screen flex items-center justify-center text-sm ${
          isDark ? 'bg-[#111215] text-[#a1a1aa]' : 'bg-[#f1f5f9] text-gray-600'
        }`}
      >
        Restoring CodeBench session...
      </div>
    );
  }

  if (terminatedInfo) {
    return (
      <SessionTerminatedScreen
        reason={terminatedInfo.reason}
        candidateReference={terminatedInfo.candidateReference}
        isDark={isDark}
        onReturnHome={() => {
          clearConfirmationToHome();
          setRoute('home');
        }}
      />
    );
  }

  if (confirmation) {
    return (
      <CandidateConfirmationScreen
        confirmation={confirmation}
        isDark={isDark}
        onReturnHome={() => {
          clearConfirmationToHome();
          setRoute('home');
        }}
      />
    );
  }

  if (session && session.status === 'in-progress') {
    return <AssessmentWorkspace />;
  }

  if (route === 'practice') {
    return <PracticePortal preferences={preferences} onExit={() => setRoute('home')} />;
  }

  if (route === 'pre-assessment') {
    return (
      <PreAssessmentFlow
        assessments={availableAssessments}
        isDark={isDark}
        onCancel={() => setRoute('home')}
        onStartAuthorizedSession={async (payload) => {
          await startAuthorizedAssessment(payload);
        }}
      />
    );
  }

  if (route === 'recruiter') {
    return <RecruiterDashboard isDark={isDark} onExit={() => setRoute('home')} />;
  }

  return (
    <AssessmentStartScreen
      isDark={isDark}
      onEnterPractice={() => setRoute('practice')}
      onEnterAssessment={() => void enterPreAssessment()}
      onEnterRecruiter={() => setRoute('recruiter')}
      onToggleTheme={() => updatePreferences({ theme: isDark ? 'light' : 'dark' })}
    />
  );
}
