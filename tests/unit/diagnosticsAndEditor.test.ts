import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { prepareSandpackFiles } from '../../src/features/code-execution/infrastructure/sandpackAdapter';
import {
  analyzeImportDiagnostics,
  applyImportRequirements,
  organizeImports,
  parseImports,
  removeUnusedImports,
} from '../../src/features/diagnostics/infrastructure/astImportAnalyzer';
import { runEslintOnFile } from '../../src/features/diagnostics/infrastructure/browserEslintRunner';
import { formatCodeWithPrettier } from '../../src/features/diagnostics/infrastructure/prettierFormatter';
import { PRACTICE_EXERCISES } from '../../src/features/practice/domain/practiceScenarios';
import { runWorkspaceTests } from '../../src/features/unit-testing/infrastructure/browserTestRunner';
import { TEST_RUNNER_TYPING_LIB } from '../../src/shared/data/packageTypings';
import { BUILTIN_SNIPPETS, formatSnippetPreview } from '../../src/shared/data/snippets';

describe('Diagnostics, Snippets, Execution Adapter, and Unit Test Runner', () => {
  it('enforces camelCase setters on useState snippets and flags invalid setter casing', () => {
    const stateSnippet = BUILTIN_SNIPPETS.find((s) => s.trigger === 'state')!;
    expect(formatSnippetPreview(stateSnippet.body)).toBe(
      'const [value, setValue] = useState(initialValue);'
    );

    const diags = runEslintOnFile(
      `import { useState } from 'react';\nexport function Demo() {\n  const [userName, setusername] = useState('');\n  return <div>{userName}{setusername ? '' : ''}</div>;\n}\n`,
      '/App.tsx'
    );
    expect(diags.some((d) => d.code === 'camelcase-setter')).toBe(true);
  });

  it('prevents duplicate imports and organizes imports accurately', () => {
    const code = `import { useState } from 'react';\nexport function A() { return null; }\n`;
    const merged = applyImportRequirements(
      code,
      [{ module: 'react', named: ['useState', 'useEffect'] }],
      'react',
      '/App.tsx'
    );
    expect(parseImports(merged, '/App.tsx').filter((i) => i.module === 'react')).toHaveLength(1);

    const messy = `import axios from 'axios';\nimport { Text, ScrollView } from 'react-native';\nimport { useState } from 'react';\nexport function Screen() {\n  const [v] = useState(0);\n  return <Text>{String(Boolean(axios))}{v}</Text>;\n}\n`;
    const cleaned = removeUnusedImports(messy, '/App.tsx');
    expect(cleaned).not.toContain('ScrollView');

    const organized = organizeImports(cleaned, '/App.tsx');
    expect(organized.split('\n')[0]).toBe("import { useState } from 'react';");
  });

  it('detects missing React Native imports and runs Prettier + browser test runner', async () => {
    const code = `export function Screen() { return <FlatList data={[]} renderItem={() => <Text>Hi</Text>} />; }\n`;
    const missing = analyzeImportDiagnostics(
      code,
      '/App.tsx',
      'react-native',
      { react: '18.3.1', 'react-native-web': '0.19.13' },
      { '/App.tsx': code }
    );
    expect(missing.some((d) => d.message.includes('FlatList'))).toBe(true);

    const fmt = await formatCodeWithPrettier('const x:number=1', '/App.ts', 2);
    expect(fmt.formatted).toBe('const x: number = 1;\n');

    const sandpackFiles = prepareSandpackFiles(
      {
        '/App.tsx': `import { View } from 'react-native';`,
        '/App.test.tsx': 'describe("x", () => {})',
      },
      'react-native'
    );
    expect(sandpackFiles['/App.tsx']).toContain("from 'react-native-web'");
    expect(sandpackFiles['/App.test.tsx']).toBeUndefined();

    const testResults = await runWorkspaceTests({
      '/math.ts': 'export const add = (a: number, b: number) => a + b;',
      '/math.test.ts': `import { add } from './math';\ndescribe('add', () => { it('sums', () => { expect(add(2, 3)).toBe(5); }); });`,
    });
    expect(testResults).toHaveLength(1);
    expect(testResults[0].status).toBe('passed');
  });

  it('provides global test runner typings without TS2582 and showcases shortcuts in Practice Exercise 1', () => {
    const testSource = `${TEST_RUNNER_TYPING_LIB}\n${PRACTICE_EXERCISES[0].starterFiles['/App.test.tsx']}`;
    const host = ts.createCompilerHost({ noEmit: true, jsx: ts.JsxEmit.ReactJSX });
    const origGetSourceFile = host.getSourceFile.bind(host);
    host.getSourceFile = (fileName, languageVersion) => {
      if (fileName === '/virtual-app.test.tsx') {
        return ts.createSourceFile(fileName, testSource, languageVersion, true, ts.ScriptKind.TSX);
      }
      if (fileName === '/App.tsx' || fileName === './App') {
        return ts.createSourceFile(
          fileName,
          'export default function App() { return null; }',
          languageVersion,
          true,
          ts.ScriptKind.TSX
        );
      }
      return origGetSourceFile(fileName, languageVersion);
    };
    host.fileExists = (f) =>
      f === '/virtual-app.test.tsx' || f === '/App.tsx' || f === './App' || ts.sys.fileExists(f);

    const program = ts.createProgram(
      ['/virtual-app.test.tsx'],
      {
        noEmit: true,
        strict: true,
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2020,
        module: ts.ModuleKind.ESNext,
        skipLibCheck: true,
      },
      host
    );

    const sourceFile = program.getSourceFile('/virtual-app.test.tsx');
    const diags = program.getSemanticDiagnostics(sourceFile);
    const unresolvedTestNames = diags.filter((d) => d.code === 2582 || d.code === 2304);
    expect(unresolvedTestNames).toHaveLength(0);

    const practiceStarter = PRACTICE_EXERCISES[0].starterFiles['/App.tsx'];
    expect(practiceStarter).toContain('state');
    expect(practiceStarter).toContain('rnf');
  });
});
