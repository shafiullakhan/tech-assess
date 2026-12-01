import ts from 'typescript';
import { TestResult } from '../../../core/types/common';

function createExpect(actual: unknown, negated = false) {
  const check = (pass: boolean, message: string) => {
    const ok = negated ? !pass : pass;
    if (!ok) {
      throw new Error(negated ? `Expected NOT: ${message}` : message);
    }
  };

  const api = {
    toBe(expected: unknown) {
      check(
        Object.is(actual, expected),
        `Expected ${JSON.stringify(actual)} to be ${JSON.stringify(expected)}`
      );
    },
    toEqual(expected: unknown) {
      check(
        JSON.stringify(actual) === JSON.stringify(expected),
        `Expected ${JSON.stringify(actual)} to equal ${JSON.stringify(expected)}`
      );
    },
    toContain(expected: unknown) {
      const pass =
        typeof actual === 'string'
          ? actual.includes(String(expected))
          : Array.isArray(actual)
            ? actual.includes(expected)
            : false;
      check(pass, `Expected ${JSON.stringify(actual)} to contain ${JSON.stringify(expected)}`);
    },
    toHaveLength(expected: number) {
      const len = (actual as { length?: number } | null | undefined)?.length;
      check(len === expected, `Expected length ${String(len)} to be ${expected}`);
    },
    toBeTruthy() {
      check(Boolean(actual), `Expected ${JSON.stringify(actual)} to be truthy`);
    },
    toBeFalsy() {
      check(!actual, `Expected ${JSON.stringify(actual)} to be falsy`);
    },
    toBeDefined() {
      check(actual !== undefined, 'Expected value to be defined');
    },
    toBeNull() {
      check(actual === null, `Expected ${JSON.stringify(actual)} to be null`);
    },
    toBeGreaterThan(expected: number) {
      check(
        typeof actual === 'number' && actual > expected,
        `Expected ${String(actual)} > ${expected}`
      );
    },
    toBeLessThan(expected: number) {
      check(
        typeof actual === 'number' && actual < expected,
        `Expected ${String(actual)} < ${expected}`
      );
    },
    toThrow(expectedMsg?: string) {
      let threw = false;
      let errMsg = '';
      if (typeof actual === 'function') {
        try {
          (actual as () => void)();
        } catch (err) {
          threw = true;
          errMsg = err instanceof Error ? err.message : String(err);
        }
      }
      const msgMatches = !expectedMsg || errMsg.includes(expectedMsg);
      check(
        threw && msgMatches,
        `Expected function to throw${expectedMsg ? ` "${expectedMsg}"` : ''}`
      );
    },
    get not() {
      return createExpect(actual, !negated);
    },
  };

  return api;
}

export async function runWorkspaceTests(files: Record<string, string>): Promise<TestResult[]> {
  const testEntries = Object.entries(files).filter(([path]) => /\.test\.(tsx?|jsx?)$/.test(path));

  if (testEntries.length === 0) {
    return [];
  }

  const results: TestResult[] = [];

  for (const [filePath, source] of testEntries) {
    // Strip relative/local imports that might not resolve in pure unit evaluation if unused,
    // or transpile to CommonJS with a lightweight require shim for relative utility files.
    const transpiled = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
      fileName: filePath,
    });

    const suiteStack: string[] = ['Root'];
    const queue: Array<{ suite: string; name: string; fn: () => void | Promise<void> }> = [];

    const describe = (name: string, fn: () => void) => {
      suiteStack.push(name);
      try {
        fn();
      } finally {
        suiteStack.pop();
      }
    };

    const it = (name: string, fn: () => void | Promise<void>) => {
      queue.push({
        suite: suiteStack[suiteStack.length - 1] || 'Suite',
        name,
        fn,
      });
    };

    const expect = (actual: unknown) => createExpect(actual);

    const resolveRelativeModule = (specifier: string): unknown => {
      if (!specifier.startsWith('.')) {
        if (specifier === 'react/jsx-runtime' || specifier === 'react/jsx-dev-runtime') {
          const jsx = (type: unknown, props: Record<string, unknown> | null) => ({
            type,
            props: props ?? {},
          });
          return { jsx, jsxs: jsx, jsxDEV: jsx, Fragment: 'Fragment' };
        }
        if (specifier === 'react') {
          return {
            default: {
              createElement: (
                type: unknown,
                props: Record<string, unknown> | null,
                ...children: unknown[]
              ) => ({ type, props: { ...(props ?? {}), children } }),
              useState: <T>(initial: T) => [initial, () => {}],
              useMemo: <T>(fn: () => T) => fn(),
              useCallback: <T>(fn: T) => fn,
              useEffect: () => {},
              Fragment: 'Fragment',
            },
            useState: <T>(initial: T) => [initial, () => {}],
            useMemo: <T>(fn: () => T) => fn(),
            useCallback: <T>(fn: T) => fn,
            useEffect: () => {},
          };
        }
        if (specifier === 'react-native' || specifier === 'react-native-web') {
          return {
            View: 'View',
            Text: 'Text',
            Pressable: 'Pressable',
            TextInput: 'TextInput',
            FlatList: 'FlatList',
            SectionList: 'SectionList',
            ActivityIndicator: 'ActivityIndicator',
          };
        }
        return {};
      }
      const dir = filePath.split('/').slice(0, -1).join('/') || '';
      const cleanSpec = specifier.replace(/^\.\//, '');
      const candidates = [
        `${dir}/${cleanSpec}`,
        `${dir}/${cleanSpec}.ts`,
        `${dir}/${cleanSpec}.tsx`,
        `${dir}/${cleanSpec}.js`,
        `${dir}/${cleanSpec}.jsx`,
      ];
      const matchPath = candidates.find((c) => files[c] !== undefined);
      if (!matchPath) return {};

      const modTranspiled = ts.transpileModule(files[matchPath], {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2020,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
        fileName: matchPath,
      });
      const mod = { exports: {} as Record<string, unknown> };
      const fn = new Function('exports', 'module', 'require', modTranspiled.outputText);
      fn(mod.exports, mod, resolveRelativeModule);
      return mod.exports;
    };

    try {
      const moduleObj = { exports: {} };
      const runner = new Function(
        'describe',
        'it',
        'test',
        'expect',
        'require',
        'exports',
        'module',
        transpiled.outputText
      );
      runner(describe, it, it, expect, resolveRelativeModule, moduleObj.exports, moduleObj);

      for (const item of queue) {
        const start = performance.now();
        try {
          await item.fn();
          results.push({
            id: `${filePath}:${item.suite}:${item.name}`,
            filePath,
            suite: item.suite,
            name: item.name,
            status: 'passed',
            durationMs: Math.max(0.1, Number((performance.now() - start).toFixed(2))),
          });
        } catch (err) {
          results.push({
            id: `${filePath}:${item.suite}:${item.name}`,
            filePath,
            suite: item.suite,
            name: item.name,
            status: 'failed',
            durationMs: Math.max(0.1, Number((performance.now() - start).toFixed(2))),
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }
    } catch (err) {
      results.push({
        id: `${filePath}:compile-error`,
        filePath,
        suite: 'Test Loader',
        name: `Failed to evaluate ${filePath}`,
        status: 'failed',
        durationMs: 0,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return results;
}
