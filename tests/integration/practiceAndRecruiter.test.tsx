import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  AssessmentDefinitionRecord,
  AuthoringQuestionRecord,
} from '../../src/core/api/platformContracts';
import { EditorPreferences } from '../../src/core/types/common';
import { PreAssessmentFlow } from '../../src/features/assessment/presentation/PreAssessmentFlow';
import { DEFAULT_STRICT_MONITORING_POLICY } from '../../src/features/monitoring/domain/monitoringPolicy';
import { PracticePortal } from '../../src/features/practice/presentation/PracticePortal';
import { QuestionAuthoringPanel } from '../../src/features/question-authoring/presentation/QuestionAuthoringPanel';
import { DEFAULT_TIMER_THRESHOLDS } from '../../src/features/timer/domain/timerRules';

vi.mock('../../src/features/code-editor/presentation/MonacoCodeEditor', () => ({
  MonacoCodeEditor: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <textarea
      aria-label="Mock Code Editor"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}));

vi.mock('../../src/features/code-execution/presentation/ExecutionOutputPanel', () => ({
  ExecutionOutputPanel: () => <div data-testid="mock-preview-panel">Preview Running</div>,
}));

const TEST_PREFERENCES: EditorPreferences = {
  theme: 'dark',
  fontSize: 14,
  tabSize: 2,
  wordWrap: 'on',
  minimap: false,
  autoFormatOnSave: true,
  autoImportOnSnippet: true,
  eslintEnabled: true,
};

function makeAssessmentRecord(): AssessmentDefinitionRecord {
  return {
    id: 'rec-rn-assess',
    version: 1,
    status: 'published',
    isImmutable: true,
    title: 'Senior React Native Assessment',
    roleLabel: 'Senior React Native Developer',
    description: 'Recruiter-authored React Native assessment.',
    framework: 'react-native',
    language: 'typescript',
    durationMinutes: 45,
    parts: [],
    questionIds: ['q-custom-1'],
    monitoringPolicy: DEFAULT_STRICT_MONITORING_POLICY,
    clipboardPolicy: 'strict-question-scoped',
    recoveryPolicy: 'restore-first-question-keep-timer',
    warningThresholds: DEFAULT_TIMER_THRESHOLDS,
    submissionRules: {
      allowEarlySubmission: true,
      requireConfirmation: true,
      autoSubmitOnExpiry: true,
      preventResubmitAfterInvalidation: true,
    },
    resultAvailability: 'manual',
    retentionDays: 90,
    updatedAt: Date.now(),
  };
}

describe('Practice Portal, Pre-Assessment Fullscreen Gate & Question Authoring', () => {
  it('completes short Practice Portal onboarding with clear non-recorded notice and restarts cleanly', () => {
    render(<PracticePortal preferences={TEST_PREFERENCES} onExit={vi.fn()} />);

    expect(screen.getByText(/CodeBench Environment Walkthrough/i)).toBeInTheDocument();
    expect(screen.getByText(/never affects any actual assessment/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Start Guided Practice/i }));
    expect(screen.getByText(/Practice Mode \(Unrestricted · Not Recorded\)/i)).toBeInTheDocument();
    expect(screen.getByTestId('mock-preview-panel')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Finish Practice/i }));
    expect(screen.getByText(/Practice Walkthrough Complete/i)).toBeInTheDocument();
    expect(screen.getByText(/No assessment record created/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Restart Practice/i }));
    expect(
      screen.getByRole('heading', { name: /1\. Edit, Check Syntax & Run/i })
    ).toBeInTheDocument();
  });

  it('shows empty state when zero published assessments exist, and enforces acknowledgement + fullscreen once published', () => {
    render(
      <PreAssessmentFlow
        assessments={[]}
        isDark={true}
        onCancel={vi.fn()}
        onStartAuthorizedSession={vi.fn()}
      />
    );
    expect(screen.getByText(/No Published Assessments Available/i)).toBeInTheDocument();

    render(
      <PreAssessmentFlow
        assessments={[makeAssessmentRecord()]}
        isDark={true}
        onCancel={vi.fn()}
        onStartAuthorizedSession={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Continue to Rules & Disclosure/i }));
    const continueBtn = screen.getByRole('button', { name: /Continue to System Check/i });
    expect(continueBtn).toBeDisabled();

    fireEvent.click(screen.getByRole('checkbox'));
    expect(continueBtn).not.toBeDisabled();

    fireEvent.click(continueBtn);
    expect(screen.getByText(/Browser Check & Fullscreen Start/i)).toBeInTheDocument();
  });

  it('starts with an empty Question Bank and supports copy/paste authoring, custom weighted rubric, candidate preview, and publish', async () => {
    const savedQuestions: AuthoringQuestionRecord[] = [];
    const onSave = vi.fn(async (question: AuthoringQuestionRecord) => {
      savedQuestions.push(question);
    });

    render(<QuestionAuthoringPanel questions={[]} isDark={true} onSaveQuestion={onSave} />);

    expect(screen.getByText(/Question Bank is empty/i)).toBeInTheDocument();

    // Method B: Copy & paste existing question content
    fireEvent.click(screen.getByRole('button', { name: /Copy & Paste Question/i }));
    fireEvent.change(screen.getByPlaceholderText(/Paged Transaction List/i), {
      target: {
        value:
          'Custom Pasted Coding Task\nBuild a custom pasted coding component with loading and retry.',
      },
    });
    fireEvent.change(screen.getByPlaceholderText(/Load first page on mount/i), {
      target: { value: '- Handle loading\n- Handle retry button' },
    });
    fireEvent.change(screen.getByLabelText(/^Minimal Starter Code$/i, { selector: 'textarea' }), {
      target: {
        value: `import { View } from 'react-native'; export default function App() { return <View />; }`,
      },
    });
    fireEvent.change(screen.getByLabelText(/^Test Specifications$/i, { selector: 'textarea' }), {
      target: { value: `describe('Task', () => { it('works', () => expect(true).toBe(true)); });` },
    });
    fireEvent.click(screen.getByRole('button', { name: /Apply to Question/i }));

    // Explicitly choose Question Type
    fireEvent.change(screen.getByLabelText(/Question Type/i), {
      target: { value: 'react-component' },
    });

    // Configure Expected Behavior & 100% Rubric Criterion
    fireEvent.change(screen.getByLabelText(/Expected Behaviour/i), {
      target: { value: 'Renders loading state and triggers retry cleanly on click.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Criterion/i }));
    fireEvent.change(screen.getByPlaceholderText(/Criterion name/i), {
      target: { value: 'Functional correctness' },
    });
    fireEvent.change(screen.getByDisplayValue('0'), {
      target: { value: '100' },
    });

    expect(screen.getByText('Validation Passed')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Preview Candidate View/i }));
    expect(screen.getByText(/Candidate Experience Preview/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Close Preview/i }));

    fireEvent.click(screen.getByRole('button', { name: /^Publish$/i }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(savedQuestions[0]?.status).toBe('published');
    expect(savedQuestions[0]?.isImmutable).toBe(true);
    expect(savedQuestions[0]?.creationMethod).toBe('copy-paste');
  });
});
