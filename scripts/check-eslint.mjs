import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { Linter } from 'eslint-linter-browserify';
import ts from 'typescript';

const linter = new Linter();

const FLAT_CONFIG = [
  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      'no-var': 'error',
      'no-debugger': 'error',
      'no-duplicate-case': 'error',
      'no-self-assign': 'error',
      'use-isnan': 'error',
      'valid-typeof': 'error',
      'no-dupe-keys': 'error',
    },
  },
];

function stripTsSyntax(code, filePath) {
  if (!filePath.endsWith('.ts') && !filePath.endsWith('.tsx')) return code;
  const kind = filePath.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(filePath, code, ts.ScriptTarget.Latest, true, kind);
  const ranges = [];
  const blank = (start, end) => {
    if (end > start) ranges.push([start, end]);
  };

  function visit(node) {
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
      if (colonStart >= node.getStart(sf)) blank(colonStart, node.type.getEnd());
    }
    if (ts.isParameter(node) && node.questionToken) {
      blank(node.questionToken.getStart(sf), node.questionToken.getEnd());
    }
    if (
      (ts.isFunctionDeclaration(node) ||
        ts.isFunctionExpression(node) ||
        ts.isArrowFunction(node) ||
        ts.isClassDeclaration(node) ||
        ts.isMethodDeclaration(node)) &&
      node.typeParameters?.length
    ) {
      const lt = code.lastIndexOf('<', node.typeParameters[0].getStart(sf));
      const gt = code.indexOf('>', node.typeParameters[node.typeParameters.length - 1].getEnd());
      if (lt !== -1 && gt !== -1) blank(lt, gt + 1);
    }
    if (
      (ts.isCallExpression(node) ||
        ts.isNewExpression(node) ||
        ts.isJsxOpeningElement(node) ||
        ts.isJsxSelfClosingElement(node)) &&
      node.typeArguments?.length
    ) {
      const lt = code.lastIndexOf('<', node.typeArguments[0].getStart(sf));
      const gt = code.indexOf('>', node.typeArguments[node.typeArguments.length - 1].getEnd());
      if (lt !== -1 && gt !== -1) blank(lt, gt + 1);
    }
    if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isNonNullExpression(node)) {
      blank(node.expression.getEnd(), node.getEnd());
    }
    if (ts.isHeritageClause(node) && node.token === ts.SyntaxKind.ImplementsKeyword) {
      blank(node.getStart(sf), node.getEnd());
      return;
    }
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
    if (ts.isImportSpecifier(node) && node.isTypeOnly) {
      const after = code.slice(node.getEnd());
      const comma = after.match(/^\s*,/);
      blank(node.getStart(sf), node.getEnd() + (comma ? comma[0].length : 0));
      return;
    }
    ts.forEachChild(node, visit);
  }

  visit(sf);
  if (ranges.length === 0) return code;
  const chars = code.split('');
  for (const [start, end] of ranges) {
    for (let i = start; i < end && i < chars.length; i++) {
      if (chars[i] !== '\n' && chars[i] !== '\r') chars[i] = ' ';
    }
  }
  return chars.join('');
}

function collectFiles(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      collectFiles(full, out);
    } else if (/\.(ts|tsx|js|jsx)$/.test(full)) {
      out.push(full);
    }
  }
  return out;
}

const files = [...collectFiles('src'), ...collectFiles('tests')];
const errors = [];

for (const file of files) {
  const code = readFileSync(file, 'utf8');
  const jsLike = stripTsSyntax(code, file);
  const messages = linter.verify(jsLike, FLAT_CONFIG, file.replace(/\.tsx?$/, '.jsx'));
  for (const msg of messages) {
    if (!msg.fatal && msg.severity === 2) {
      errors.push(`${file}:${msg.line}:${msg.column} [${msg.ruleId}] ${msg.message}`);
    }
  }
}

if (errors.length > 0) {
  console.error('ESLint check failed:');
  errors.forEach((e) => console.error(`  - ${e}`));
  process.exit(1);
}

console.log(`ESLint check passed (${files.length} files checked).`);
