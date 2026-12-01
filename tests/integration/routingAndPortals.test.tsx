import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CodeBenchRoutes } from '../../src/app/router/AppRoutes';
import { DEFAULT_PREFERENCES } from '../../src/shared/services/preferencesStorage';

vi.mock('../../src/features/code-editor/presentation/MonacoCodeEditor', () => ({
  MonacoCodeEditor: ({
    files,
    activeFile,
    onUpdateFile,
  }: {
    files: Record<string, string>;
    activeFile: string;
    onUpdateFile: (filePath: string, content: string) => void;
  }) => (
    <textarea
      aria-label="Mock Code Editor"
      value={files[activeFile] ?? ''}
      onChange={(e) => onUpdateFile(activeFile, e.target.value)}
    />
  ),
}));

vi.mock('../../src/features/code-execution/presentation/ExecutionOutputPanel', () => ({
  ExecutionOutputPanel: () => <div data-testid="mock-preview-panel">Preview</div>,
}));

function renderAtRoute(initialPath: string) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <CodeBenchRoutes isDark={true} preferences={DEFAULT_PREFERENCES} onToggleTheme={vi.fn()} />
    </MemoryRouter>
  );
}

describe('Route Navigation, Direct Route Loading & Portal Layouts', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders main portal landing page at / and navigates to Practice Portal', () => {
    renderAtRoute('/');
    expect(screen.getByText(/Choose Your Workspace Experience/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Start Guided Practice/i })).toHaveAttribute(
      'href',
      '/practice'
    );
    expect(screen.getByRole('link', { name: /Enter Assessment/i })).toHaveAttribute(
      'href',
      '/assessment'
    );
    expect(screen.getByRole('link', { name: /Open Recruiter Dashboard/i })).toHaveAttribute(
      'href',
      '/recruiter'
    );

    fireEvent.click(screen.getByRole('link', { name: /Start Guided Practice/i }));
    expect(screen.getByText(/CodeBench Environment Walkthrough/i)).toBeInTheDocument();
  });

  it('supports direct route loading for /practice and /assessment', async () => {
    const { unmount } = renderAtRoute('/practice');
    expect(screen.getByText(/CodeBench Environment Walkthrough/i)).toBeInTheDocument();
    unmount();

    renderAtRoute('/assessment');
    expect(await screen.findByText(/No Published Assessments Available/i)).toBeInTheDocument();
  });

  it('renders persistent sidebar and contextual pages across all /recruiter/* routes', async () => {
    const routesToCheck: Array<{ path: string; expectedText: RegExp }> = [
      { path: '/recruiter', expectedText: /Welcome to Your Recruiter Workspace/i },
      { path: '/recruiter/questions', expectedText: /Question Bank is empty/i },
      { path: '/recruiter/questions/new', expectedText: /Create Question/i },
      { path: '/recruiter/assessments', expectedText: /No Assessments Yet/i },
      { path: '/recruiter/assessments/new', expectedText: /Configure Assessment/i },
      { path: '/recruiter/candidates', expectedText: /No Candidate Sessions Recorded/i },
      { path: '/recruiter/results', expectedText: /No Candidate Submissions to Evaluate/i },
    ];

    for (const entry of routesToCheck) {
      const { unmount } = renderAtRoute(entry.path);
      const matches = await screen.findAllByText(entry.expectedText);
      expect(matches.length).toBeGreaterThan(0);
      // Persistent sidebar links remain mounted across recruiter sub-routes
      const nav = screen.getByRole('navigation', { name: /Recruiter navigation/i });
      expect(within(nav).getByRole('link', { name: /^Dashboard$/i })).toBeInTheDocument();
      expect(within(nav).getByRole('link', { name: /^Question Bank$/i })).toBeInTheDocument();
      expect(within(nav).getByRole('link', { name: /^Assessments$/i })).toBeInTheDocument();
      expect(within(nav).getByRole('link', { name: /^Candidates$/i })).toBeInTheDocument();
      expect(within(nav).getByRole('link', { name: /^Results$/i })).toBeInTheDocument();
      unmount();
    }
  });
});
