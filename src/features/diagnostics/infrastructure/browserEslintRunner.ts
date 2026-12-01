import { Linter } from 'eslint-linter-browserify';
import ts from 'typescript';
import { Diagnostic } from '../../../core/types/common';

interface EslintMessage {
  ruleId: string | null;
  severity: number;
  message: string;
  line: number;
  column: number;
  endLine?: number;
  endColumn?: number;
  fatal?: boolean;
}

const linter = new Linter();

const FLAT_CONFIG = [
  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    languageOptions: {
      ecmaVersion: 'latest' as const,
      sourceType: 'module' as const,
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
    },
    rules: {
      'no-var': 'error',
      'prefer-const': 'warn',
      eqeqeq: ['warn', 'always'],
      'no-debugger': 'error',
      'no-duplicate-case': 'error',
      'no-unreachable': 'warn',
      'no-empty': ['warn', { allowEmptyCatch: true }],
      'no-self-assign': 'error',
      'no-constant-condition': 'warn',
      'use-isnan': 'error',
      'valid-typeof': 'error',
      'no-extra-boolean-cast': 'warn',
      'no-dupe-keys': 'error',
      'no-duplicate-imports': 'warn',
    },
  },
];

/**
 * Blank out TypeScript-only syntax ranges with spaces (preserving newlines)
 * so ESLint's browser-native Espree parser lints TS/TSX with exact line & column numbers.
 */
export function stripTypeScriptSyntaxPreservingLines(code: string, filePath: string): string {
  if (!filePath.endsWith('.ts') && !filePath.endsWith('.tsx')) {
    return code;
  }

  const kind = filePath.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(filePath, code, ts.ScriptTarget.Latest, true, kind);
  const ranges: Array<[number, number]> = [];

  const blank = (start: number, end: number) => {
    if (end > start) ranges.push([start, end]);
  };

  function visit(node: ts.Node) {
    if (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) {
      blank(node.getStart(sf), node.getEnd());
      return;
    }

    if (ts.isImportDeclaration(node) && node.importClause?.isTypeOnly) {
      blank(node.getStart(sf), node.getEnd());
      return;
    }

    if (ts.isExportDeclaration(node) && node.isTypeOnly) {
      blank(node.getStart(sf), node.getEnd());
      return;
    }

    // Type annotations on variables, params, functions (`: Type`)
    if (
      (ts.isVariableDeclaration(node) ||
        ts.isParameter(node) ||
        ts.isFunctionDeclaration(node) ||
        ts.isFunctionExpression(node) ||
        ts.isArrowFunction(node) ||
        ts.isMethodDeclaration(node) ||
        ts.isPropertyDeclaration(node)) &&
      node.type
    ) {
      const colonStart = code.lastIndexOf(':', node.type.getStart(sf));
      if (colonStart >= node.getStart(sf)) {
        blank(colonStart, node.type.getEnd());
      }
    }

    // Optional `?` marker on parameters
    if (ts.isParameter(node) && node.questionToken) {
      blank(node.questionToken.getStart(sf), node.questionToken.getEnd());
    }

    // Generic type parameters `<T>` on functions/classes/arrows
    if (
      (ts.isFunctionDeclaration(node) ||
        ts.isFunctionExpression(node) ||
        ts.isArrowFunction(node) ||
        ts.isClassDeclaration(node) ||
        ts.isMethodDeclaration(node)) &&
      node.typeParameters?.length
    ) {
      const ltStart = code.lastIndexOf('<', node.typeParameters[0].getStart(sf));
      const lastParam = node.typeParameters[node.typeParameters.length - 1];
      const gtEnd = code.indexOf('>', lastParam.getEnd());
      if (ltStart !== -1 && gtEnd !== -1) {
        blank(ltStart, gtEnd + 1);
      }
    }

    // Generic type arguments on calls / JSX / new (`useState<string>(...)`)
    if (
      (ts.isCallExpression(node) ||
        ts.isNewExpression(node) ||
        ts.isJsxOpeningElement(node) ||
        ts.isJsxSelfClosingElement(node)) &&
      node.typeArguments?.length
    ) {
      const ltStart = code.lastIndexOf('<', node.typeArguments[0].getStart(sf));
      const lastArg = node.typeArguments[node.typeArguments.length - 1];
      const gtEnd = code.indexOf('>', lastArg.getEnd());
      if (ltStart !== -1 && gtEnd !== -1) {
        blank(ltStart, gtEnd + 1);
      }
    }

    // `expr as Type` or `expr satisfies Type`
    if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) {
      blank(node.expression.getEnd(), node.getEnd());
    }

    // Non-null assertion `expr!`
    if (ts.isNonNullExpression(node)) {
      blank(node.expression.getEnd(), node.getEnd());
    }

    // `implements Foo` clause
    if (ts.isHeritageClause(node) && node.token === ts.SyntaxKind.ImplementsKeyword) {
      blank(node.getStart(sf), node.getEnd());
      return;
    }

    // Parameter / class modifiers (`public`, `private`, `protected`, `readonly`, `override`)
    if (ts.canHaveModifiers(node)) {
      for (const mod of ts.getModifiers(node) ?? []) {
        if (
          mod.kind === ts.SyntaxKind.PublicKeyword ||
          mod.kind === ts.SyntaxKind.PrivateKeyword ||
          mod.kind === ts.SyntaxKind.ProtectedKeyword ||
          mod.kind === ts.SyntaxKind.ReadonlyKeyword ||
          mod.kind === ts.SyntaxKind.OverrideKeyword ||
          mod.kind === ts.SyntaxKind.DeclareKeyword
        ) {
          blank(mod.getStart(sf), mod.getEnd());
        }
      }
    }

    // `import { type Foo, Bar }`
    if (ts.isImportSpecifier(node) && node.isTypeOnly) {
      const after = code.slice(node.getEnd());
      const commaMatch = after.match(/^\s*,/);
      blank(node.getStart(sf), node.getEnd() + (commaMatch ? commaMatch[0].length : 0));
      return;
    }

    ts.forEachChild(node, visit);
  }

  visit(sf);

  if (ranges.length === 0) return code;

  const chars = code.split('');
  for (const [start, end] of ranges) {
    for (let i = start; i < end && i < chars.length; i++) {
      if (chars[i] !== '\n' && chars[i] !== '\r') {
        chars[i] = ' ';
      }
    }
  }
  return chars.join('');
}

export function runEslintOnFile(code: string, filePath: string): Diagnostic[] {
  if (!/\.(tsx?|jsx?)$/.test(filePath)) return [];

  try {
    const jsLike = stripTypeScriptSyntaxPreservingLines(code, filePath);
    const cleanPath = filePath.replace(/^\//, '').replace(/\.tsx?$/, '.jsx');
    const messages = linter.verify(
      jsLike,
      FLAT_CONFIG as unknown as Parameters<Linter['verify']>[1],
      cleanPath
    ) as EslintMessage[];

    const diagnostics: Diagnostic[] = messages
      .filter((msg) => !msg.fatal)
      .map((msg, index) => ({
        id: `eslint:${filePath}:${msg.ruleId ?? 'rule'}:${msg.line}:${msg.column}:${index}`,
        filePath,
        line: msg.line || 1,
        column: msg.column || 1,
        endLine: msg.endLine || msg.line || 1,
        endColumn: msg.endColumn || (msg.column || 1) + 1,
        message: msg.message,
        severity: msg.severity === 2 ? 'error' : 'warning',
        source: 'eslint' as const,
        code: msg.ruleId ?? undefined,
      }));

    // Enforce camelCase setter naming for [state, setState] destructuring (useState or tuple hooks)
    const sf = ts.createSourceFile(
      filePath,
      code,
      ts.ScriptTarget.Latest,
      true,
      filePath.endsWith('.tsx')
        ? ts.ScriptKind.TSX
        : filePath.endsWith('.ts')
          ? ts.ScriptKind.TS
          : ts.ScriptKind.JSX
    );

    const checkSetters = (node: ts.Node) => {
      if (
        ts.isVariableDeclaration(node) &&
        ts.isArrayBindingPattern(node.name) &&
        node.name.elements.length >= 2
      ) {
        const firstEl = node.name.elements[0];
        const secondEl = node.name.elements[1];
        if (
          ts.isBindingElement(firstEl) &&
          ts.isIdentifier(firstEl.name) &&
          ts.isBindingElement(secondEl) &&
          ts.isIdentifier(secondEl.name)
        ) {
          const setterName = secondEl.name.text;
          if (setterName.startsWith('set') && !/^set[A-Z][a-zA-Z0-9]*$/.test(setterName)) {
            const stateWords = firstEl.name.text.match(/[a-zA-Z0-9]+/g) ?? [firstEl.name.text];
            const pascalState = stateWords
              .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
              .join('');
            const expectedSetter = `set${pascalState}`;
            const start = sf.getLineAndCharacterOfPosition(secondEl.name.getStart(sf));
            const end = sf.getLineAndCharacterOfPosition(secondEl.name.getEnd());

            diagnostics.push({
              id: `eslint:${filePath}:camelcase-setter:${start.line}:${start.character}`,
              filePath,
              line: start.line + 1,
              column: start.character + 1,
              endLine: end.line + 1,
              endColumn: end.character + 1,
              message: `State setter '${setterName}' should use camelCase (e.g. '${expectedSetter}').`,
              severity: 'warning',
              source: 'eslint',
              code: 'camelcase-setter',
            });
          }
        }
      }
      ts.forEachChild(node, checkSetters);
    };
    checkSetters(sf);

    return diagnostics;
  } catch {
    return [];
  }
}
