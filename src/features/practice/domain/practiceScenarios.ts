import { Framework, Language } from '../../../core/types/common';

/**
 * Defines a short guided onboarding exercise for the Practice Portal.
 * Practice exercises are isolated from Candidate Assessment monitoring and Recruiter storage.
 */
export interface PracticeExercise {
  id: string;
  order: number;
  title: string;
  description: string;
  instructions: string[];
  expectedOutput: string;
  framework: Framework;
  language: Language;
  entryFile: string;
  starterFiles: Record<string, string>;
}

export interface PracticeTutorialStep {
  step: number;
  title: string;
  summary: string;
  details: string[];
  recommendedTab?: 'preview' | 'diagnostics' | 'tests';
}

export const PRACTICE_TUTORIAL_STEPS: PracticeTutorialStep[] = [
  {
    step: 1,
    title: 'Step 1 — Understand the question',
    summary:
      'Review the task title, problem description, bullet instructions, and expected output.',
    details: [
      'The left Question Panel lists every requirement and acceptance check for the active exercise.',
      'Your goal here is to implement Greeting so App renders "Hello, CodeBench!".',
    ],
  },
  {
    step: 2,
    title: 'Step 2 — Explore the editor',
    summary:
      'Edit TypeScript starter code with syntax highlighting, snippet shortcuts, IntelliSense, formatting, and file tabs.',
    details: [
      'Use the file tabs above the editor to inspect /App.tsx and /App.test.tsx.',
      'Type snippet shortcuts like `state`, `effect`, `rnf`, or `props` (then press Tab or Enter, or Ctrl+Space) to scaffold hooks and components with auto-imports.',
      'Click Format to apply Prettier formatting, or introduce a typo to see inline diagnostics.',
    ],
    recommendedTab: 'diagnostics',
  },
  {
    step: 3,
    title: 'Step 3 — Run the code',
    summary: 'Execute your component in Output Preview and inspect compilation or runtime errors.',
    details: [
      'Click Run Code to render the implementation in the Output panel.',
      'Missing imports, TypeScript mismatches, and syntax errors appear immediately in Diagnostics.',
    ],
    recommendedTab: 'preview',
  },
  {
    step: 4,
    title: 'Step 4 — Use the test panel',
    summary: 'Run the bundled unit tests to verify behavior and inspect failing assertions.',
    details: [
      'Click Run Tests to execute /App.test.tsx against your implementation.',
      'Before implementing Greeting, the assertion fails cleanly showing what behavior is missing.',
    ],
    recommendedTab: 'tests',
  },
  {
    step: 5,
    title: 'Step 5 — Navigate and submit',
    summary:
      'Switch between practice exercises preserving your code, reset if needed, and finish practice.',
    details: [
      'Select Exercise 2 below and return to Exercise 1 to see each file session preserved.',
      'Click Submit Practice to view completion confirmation. Practice never saves to recruiter results.',
    ],
  },
];

export const PRACTICE_EXERCISES: PracticeExercise[] = [
  {
    id: 'practice-greeting',
    order: 1,
    title: 'Create a Greeting Component',
    description:
      'Create a simple React component that accepts a name and displays a personalised greeting.',
    instructions: [
      'Create a reusable Greeting component.',
      'Accept a name property.',
      'Display Hello, {name}!',
      'Use TypeScript for the component props.',
    ],
    expectedOutput: 'Hello, CodeBench!',
    framework: 'react-native',
    language: 'typescript',
    entryFile: '/App.tsx',
    starterFiles: {
      '/index.tsx': `import { AppRegistry } from 'react-native-web';
import App from './App';

AppRegistry.registerComponent('CodeBenchPractice', () => App);
AppRegistry.runApplication('CodeBenchPractice', {
  rootTag: document.getElementById('root'),
});
`,
      '/App.tsx': `import React from 'react';
import { View, Text } from 'react-native';

interface GreetingProps {
  name: string;
}

/**
 * Practice Snippet Showcase (type trigger + press Tab/Enter, or press Ctrl+Space):
 * - Hooks:      \`state\` (useState), \`effect\` (useEffect), \`memo\`, \`callback\`, \`ref\`
 * - Components: \`rnf\` (React Native Component), \`component\` (Memoized), \`props\`
 */
function Greeting({ name }: GreetingProps) {
  // Implement the greeting — render <Text>Hello, {name}!</Text> inside <View>.
  // Optional: type \`state\` or \`rnf\` on a new line below to insert a hook/component snippet with auto-imports.
  return <View />;
}

export default function App() {
  return <Greeting name="CodeBench" />;
}
`,
      '/App.test.tsx': `import App from './App';

function extractText(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractText).join('');
  if (node && typeof node === 'object') {
    const el = node as { type?: unknown; props?: { children?: unknown } };
    if (typeof el.type === 'function') {
      return extractText((el.type as (p: unknown) => unknown)(el.props));
    }
    if (el.props && el.props.children !== undefined) {
      return extractText(el.props.children);
    }
  }
  return '';
}

describe('Greeting Component', () => {
  it('renders Hello, CodeBench! using the name prop', () => {
    const text = extractText(App());
    expect(text).toContain('Hello, CodeBench!');
  });
});
`,
    },
  },
  {
    id: 'practice-navigation',
    order: 2,
    title: 'Multi-Question Switch Check',
    description:
      'Practice switching between questions while confirming each exercise preserves its own code.',
    instructions: [
      'Edit the heading text or status message below.',
      'Switch back to Exercise 1 ("Create a Greeting Component") to confirm your code is intact.',
    ],
    expectedOutput: 'Ready for Assessment',
    framework: 'react-native',
    language: 'typescript',
    entryFile: '/App.tsx',
    starterFiles: {
      '/index.tsx': `import { AppRegistry } from 'react-native-web';
import App from './App';

AppRegistry.registerComponent('CodeBenchPractice', () => App);
AppRegistry.runApplication('CodeBenchPractice', {
  rootTag: document.getElementById('root'),
});
`,
      '/App.tsx': `import React from 'react';
import { View, Text } from 'react-native';

export function getStatusLabel(ready: boolean): string {
  return ready ? 'Ready for Assessment' : 'Practicing';
}

export default function App() {
  return (
    <View style={{ padding: 20 }}>
      <Text>{getStatusLabel(true)}</Text>
    </View>
  );
}
`,
      '/App.test.tsx': `import { getStatusLabel } from './App';

describe('Status check', () => {
  it('returns Ready for Assessment when ready is true', () => {
    expect(getStatusLabel(true)).toBe('Ready for Assessment');
  });
});
`,
    },
  },
];
