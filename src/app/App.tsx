import { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { useAssessmentStore } from '../features/assessment/application/useAssessmentStore';
import { LoadingState } from '../shared/components/LoadingState';
import { CodeBenchRoutes } from './router/AppRoutes';

const BASENAME = (import.meta.env.BASE_URL || '/tech-assess/').replace(/\/$/, '') || '/tech-assess';

/**
 * Root application shell hydrating persisted local state and mounting the single BrowserRouter
 * configured for GitHub Pages subpath (/tech-assess/).
 */
export default function App() {
  const hydrated = useAssessmentStore((s) => s.hydrated);
  const preferences = useAssessmentStore((s) => s.preferences);
  const hydrate = useAssessmentStore((s) => s.hydrate);
  const updatePreferences = useAssessmentStore((s) => s.updatePreferences);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', preferences.theme === 'dark');
  }, [preferences.theme]);

  const isDark = preferences.theme === 'dark';

  if (!hydrated) {
    return (
      <div
        className={`h-screen w-screen flex items-center justify-center ${
          isDark ? 'bg-[#111215]' : 'bg-[#f1f5f9]'
        }`}
      >
        <LoadingState message="Restoring CodeBench session..." isDark={isDark} />
      </div>
    );
  }

  return (
    <BrowserRouter basename={BASENAME}>
      <CodeBenchRoutes
        isDark={isDark}
        preferences={preferences}
        onToggleTheme={() => updatePreferences({ theme: isDark ? 'light' : 'dark' })}
      />
    </BrowserRouter>
  );
}
