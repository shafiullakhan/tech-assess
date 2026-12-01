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

describe('Practice Portal Tutorial, Execution, Reset & Question Authoring', () => {
  it('walks through the 5-step Greeting tutorial, runs failing then passing tests, resets, skips, and exits cleanly', async () => {
    const onExit = vi.fn();
    render(<PracticePortal preferences={TEST_PREFERENCES} onExit={onExit} />);

    expect(screen.getByText(/CodeBench Environment Walkthrough/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Start Guided Practice/i }));

    expect(screen.getByText(/Practice Mode \(Unrestricted · Not Recorded\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Tutorial: Step 1 of 5/i)).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Create a Greeting Component/i })
    ).toBeInTheDocument();

    // Advance through tutorial steps 1 -> 4
    fireEvent.click(screen.getByRole('button', { name: /Next Step/i }));
    expect(screen.getByText(/Tutorial: Step 2 of 5/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Next Step/i }));
    expect(screen.getByText(/Tutorial: Step 3 of 5/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Run Code/i }));
    expect(screen.getByTestId('mock-preview-panel')).toBeInTheDocument();

    // Step 4: Run tests on untouched starter -> fails, then implement Greeting -> passes
    fireEvent.click(screen.getByRole('button', { name: /Next Step/i }));
    expect(screen.getByText(/Tutorial: Step 4 of 5/i)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /Run Tests/i })[0]);
    expect(await screen.findByText(/1 failed/i)).toBeInTheDocument();

    const editor = screen.getByLabelText('Mock Code Editor');
    fireEvent.change(editor, {
      target: {
        value: `import React from 'react';
import { View, Text } from 'react-native';
interface GreetingProps { name: string; }
function Greeting({ name }: GreetingProps) {
  return <View><Text>Hello, {name}!</Text></View>;
}
export default function App() {
  return <Greeting name="CodeBench" />;
}`,
      },
    });
    fireEvent.click(screen.getAllByRole('button', { name: /Run Tests/i })[0]);
    expect(await screen.findByText(/1 passed/i)).toBeInTheDocument();

    // Reset Code restores minimal starter
    fireEvent.click(screen.getByRole('button', { name: /Reset Code/i }));
    expect((screen.getByLabelText('Mock Code Editor') as HTMLTextAreaElement).value).toContain(
      '// Implement the greeting'
    );

    // Step 5 & Skip Tutorial
    fireEvent.click(screen.getByRole('button', { name: /Next Step/i }));
    expect(screen.getByText(/Tutorial: Step 5 of 5/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Skip Tutorial/i }));
    expect(screen.queryByText(/Tutorial: Step/i)).not.toBeInTheDocument();

    // Submit & Restart & Exit
    fireEvent.click(screen.getByRole('button', { name: /Submit Practice/i }));
    expect(screen.getByText(/Practice Complete/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Restart Practice/i }));
    expect(screen.getByText(/Tutorial: Step 1 of 5/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Exit Practice/i }));
    expect(onExit).toHaveBeenCalledTimes(1);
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

  it('validates unmappable paste content, supports copy/paste authoring, 100% rubric weights, candidate preview, and publish', async () => {
    const savedQuestions: AuthoringQuestionRecord[] = [];
    const onSave = vi.fn(async (question: AuthoringQuestionRecord) => {
      savedQuestions.push(question);
    });

    render(<QuestionAuthoringPanel questions={[]} isDark={true} onSaveQuestion={onSave} />);
    expect(screen.getByText(/Question Bank is empty/i)).toBeInTheDocument();

    // Invalid empty paste reports clear error
    fireEvent.click(screen.getByRole('button', { name: /Copy & Paste Question/i }));
    fireEvent.click(screen.getByRole('button', { name: /Apply to Question/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Paste question details/i);

    // Valid paste populates fields cleanly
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

    fireEvent.change(screen.getByLabelText(/Question Type/i), {
      target: { value: 'react-component' },
    });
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
