/**
 * Short 3-5 minute guided practice items for candidate onboarding.
 * Practice mode never triggers monitoring or writes to assessment/recruiter stores.
 */
export interface PracticeStepQuestion {
  id: string;
  order: number;
  title: string;
  goal: string;
  tip: string;
  starterFiles: Record<string, string>;
  entryFile: string;
}

export const PRACTICE_QUESTIONS: PracticeStepQuestion[] = [
  {
    id: 'practice-1',
    order: 1,
    title: '1. Edit, Check Syntax & Run',
    goal: 'Fix the syntax/value below or increment the step to +2, then click Run Preview to see live output.',
    tip: 'Notice how syntax errors appear inline without blocking editing. Clipboard copy/paste is unrestricted in Practice Mode.',
    entryFile: '/App.jsx',
    starterFiles: {
      '/index.jsx': `import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
`,
      '/App.jsx': `import { useState } from 'react';

export default function App() {
  const [count, setCount] = useState(0);

  // Try introducing a typo (e.g. remove a semicolon or use "var") to view diagnostics,
  // or change + 1 to + 2 and click Run Preview.
  return (
    <main style={{ padding: 24, fontFamily: 'sans-serif', color: '#f8fafc', background: '#0f172a', minHeight: '100vh' }}>
      <h2>Practice Exercise 1: Counter</h2>
      <p>Current value: <strong>{count}</strong></p>
      <button
        onClick={() => setCount((c) => c + 1)}
        style={{ padding: '8px 16px', borderRadius: 8, background: '#2563eb', color: '#fff', border: 'none', cursor: 'pointer' }}
      >
        Increment
      </button>
    </main>
  );
}
`,
    },
  },
  {
    id: 'practice-2',
    order: 2,
    title: '2. Question Navigation & Finish',
    goal: 'Switch back and forth between Exercise 1 and Exercise 2 to see how each question keeps its own code, then finish the walkthrough.',
    tip: 'In an actual assessment, a global countdown timer continues across switches and answers are autosaved.',
    entryFile: '/App.jsx',
    starterFiles: {
      '/index.jsx': `import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
`,
      '/App.jsx': `import { useState } from 'react';

export default function App() {
  const [name, setName] = useState('Developer');

  return (
    <main style={{ padding: 24, fontFamily: 'sans-serif', color: '#f8fafc', background: '#0f172a', minHeight: '100vh' }}>
      <h2>Practice Exercise 2: Greeting</h2>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Your name"
        style={{ padding: '8px 12px', borderRadius: 6, border: '1px solid #334155', background: '#1e293b', color: '#fff' }}
      />
      <p style={{ marginTop: 12 }}>Welcome to CodeBench, {name || 'Guest'}!</p>
    </main>
  );
}
`,
    },
  },
];
