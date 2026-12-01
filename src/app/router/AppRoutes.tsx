import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { AssessmentDefinitionRecord } from '../../core/api/platformContracts';
import { EditorPreferences } from '../../core/types/common';
import { useAssessmentStore } from '../../features/assessment/application/useAssessmentStore';
import { AssessmentStartScreen } from '../../features/assessment/presentation/AssessmentStartScreen';
import { AssessmentWorkspace } from '../../features/assessment/presentation/AssessmentWorkspace';
import { PreAssessmentFlow } from '../../features/assessment/presentation/PreAssessmentFlow';
import { SessionTerminatedScreen } from '../../features/monitoring/presentation/SessionTerminatedScreen';
import { PracticePortal } from '../../features/practice/presentation/PracticePortal';
import { RecruiterDashboard } from '../../features/recruiter-dashboard/presentation/RecruiterDashboard';
import { CandidateConfirmationScreen } from '../../features/submissions/presentation/CandidateConfirmationScreen';
import { platformClient } from '../../infrastructure/api/platformClient';
import { LoadingState } from '../../shared/components/LoadingState';
import { RecruiterLayout } from '../layouts/RecruiterLayout';

interface CodeBenchRoutesProps {
  isDark: boolean;
  preferences: EditorPreferences;
  onToggleTheme: () => void;
}

function CandidateAssessmentRoute({ isDark }: { isDark: boolean }) {
  const navigate = useNavigate();
  const session = useAssessmentStore((s) => s.session);
  const confirmation = useAssessmentStore((s) => s.confirmation);
  const terminatedInfo = useAssessmentStore((s) => s.terminatedInfo);
  const startAuthorizedAssessment = useAssessmentStore((s) => s.startAuthorizedAssessment);
  const clearConfirmationToHome = useAssessmentStore((s) => s.clearConfirmationToHome);

  const [loading, setLoading] = useState(true);
  const [availableAssessments, setAvailableAssessments] = useState<AssessmentDefinitionRecord[]>(
    []
  );

  useEffect(() => {
    let active = true;
    void platformClient
      .listAssessments(false)
      .then((list) => {
        if (active) setAvailableAssessments(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (terminatedInfo) {
    return (
      <SessionTerminatedScreen
        reason={terminatedInfo.reason}
        candidateReference={terminatedInfo.candidateReference}
        isDark={isDark}
        onReturnHome={() => {
          clearConfirmationToHome();
          navigate('/');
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
          navigate('/');
        }}
      />
    );
  }

  if (session && session.status === 'in-progress') {
    return <AssessmentWorkspace />;
  }

  if (loading) {
    return <LoadingState message="Loading available assessments..." isDark={isDark} />;
  }

  return (
    <PreAssessmentFlow
      assessments={availableAssessments}
      isDark={isDark}
      onCancel={() => navigate('/')}
      onStartAuthorizedSession={async (payload) => {
        await startAuthorizedAssessment(payload);
      }}
    />
  );
}

/**
 * Single React Router route tree for CodeBench under /tech-assess/.
 */
export function CodeBenchRoutes({ isDark, preferences, onToggleTheme }: CodeBenchRoutesProps) {
  const navigate = useNavigate();

  return (
    <Routes>
      <Route
        path="/"
        element={<AssessmentStartScreen isDark={isDark} onToggleTheme={onToggleTheme} />}
      />
      <Route
        path="/practice"
        element={<PracticePortal preferences={preferences} onExit={() => navigate('/')} />}
      />
      <Route path="/assessment" element={<CandidateAssessmentRoute isDark={isDark} />} />
      <Route
        path="/recruiter"
        element={<RecruiterLayout isDark={isDark} onToggleTheme={onToggleTheme} />}
      >
        <Route index element={<RecruiterDashboard section="overview" isDark={isDark} />} />
        <Route
          path="questions"
          element={<RecruiterDashboard section="questions" isDark={isDark} />}
        />
        <Route
          path="questions/new"
          element={<RecruiterDashboard section="questions-new" isDark={isDark} />}
        />
        <Route
          path="assessments"
          element={<RecruiterDashboard section="assessments" isDark={isDark} />}
        />
        <Route
          path="assessments/new"
          element={<RecruiterDashboard section="assessments-new" isDark={isDark} />}
        />
        <Route
          path="candidates"
          element={<RecruiterDashboard section="candidates" isDark={isDark} />}
        />
        <Route path="results" element={<RecruiterDashboard section="results" isDark={isDark} />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
