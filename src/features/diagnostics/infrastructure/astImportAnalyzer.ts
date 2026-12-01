import ts from 'typescript';
import { KNOWN_SYMBOLS, KnownSymbolExport } from '../../../shared/data/packageTypings';
import {
  Diagnostic,
  Framework,
  ImportRequirement,
  InstalledPackageMap,
} from '../../../core/types/common';

export interface ParsedImport {
  module: string;
  defaultImport?: string;
  namespaceImport?: string;
  named: { name: string; alias?: string; isTypeOnly: boolean }[];
  isTypeOnly: boolean;
  isSideEffect: boolean;
  start: number;
  end: number;
}

export interface LocalExportCandidate {
  symbol: string;
  filePath: string;
  isDefault: boolean;
  isType: boolean;
}

function getScriptKind(filePath: string): ts.ScriptKind {
  if (filePath.endsWith('.tsx')) return ts.ScriptKind.TSX;
  if (filePath.endsWith('.ts')) return ts.ScriptKind.TS;
  if (filePath.endsWith('.jsx')) return ts.ScriptKind.JSX;
  return ts.ScriptKind.JS;
}

export function parseImports(code: string, filePath = '/App.tsx'): ParsedImport[] {
  const sf = ts.createSourceFile(
    filePath,
    code,
    ts.ScriptTarget.Latest,
    true,
    getScriptKind(filePath)
  );
  const imports: ParsedImport[] = [];

  for (const stmt of sf.statements) {
    if (!ts.isImportDeclaration(stmt)) continue;
    if (!ts.isStringLiteral(stmt.moduleSpecifier)) continue;

    const module = stmt.moduleSpecifier.text;
    const clause = stmt.importClause;

    if (!clause) {
      imports.push({
        module,
        named: [],
        isTypeOnly: false,
        isSideEffect: true,
        start: stmt.getStart(sf),
        end: stmt.getEnd(),
      });
      continue;
    }

    const parsed: ParsedImport = {
      module,
      defaultImport: clause.name?.text,
      named: [],
      isTypeOnly: Boolean(clause.isTypeOnly),
      isSideEffect: false,
      start: stmt.getStart(sf),
      end: stmt.getEnd(),
    };

    if (clause.namedBindings) {
      if (ts.isNamespaceImport(clause.namedBindings)) {
        parsed.namespaceImport = clause.namedBindings.name.text;
      } else if (ts.isNamedImports(clause.namedBindings)) {
        for (const el of clause.namedBindings.elements) {
          if (el.propertyName) {
            parsed.named.push({
              name: el.propertyName.text,
              alias: el.name.text,
              isTypeOnly: Boolean(el.isTypeOnly),
            });
          } else {
            parsed.named.push({
              name: el.name.text,
              isTypeOnly: Boolean(el.isTypeOnly),
            });
          }
        }
      }
    }

    imports.push(parsed);
  }

  return imports;
}

function collectLocallyDeclaredNames(sf: ts.SourceFile): Set<string> {
  const declared = new Set<string>();

  function addBindingName(name: ts.BindingName | undefined) {
    if (!name) return;
    if (ts.isIdentifier(name)) {
      declared.add(name.text);
    } else if (ts.isObjectBindingPattern(name)) {
      name.elements.forEach((el) => addBindingName(el.name));
    } else if (ts.isArrayBindingPattern(name)) {
      name.elements.forEach((el) => {
        if (ts.isBindingElement(el)) addBindingName(el.name);
      });
    }
  }

  function visit(node: ts.Node) {
    if (ts.isImportDeclaration(node)) return;

    if (
      ts.isFunctionDeclaration(node) ||
      ts.isClassDeclaration(node) ||
      ts.isInterfaceDeclaration(node) ||
      ts.isTypeAliasDeclaration(node) ||
      ts.isEnumDeclaration(node)
    ) {
      if (node.name) declared.add(node.name.text);
    } else if (ts.isVariableDeclaration(node)) {
      addBindingName(node.name);
    } else if (ts.isParameter(node)) {
      addBindingName(node.name);
    }
    ts.forEachChild(node, visit);
  }

  visit(sf);
  return declared;
}

export function collectUsedIdentifiers(
  code: string,
  filePath = '/App.tsx'
): {
  used: Map<string, { line: number; column: number; endLine: number; endColumn: number }>;
  allUsedNames: Set<string>;
} {
  const sf = ts.createSourceFile(
    filePath,
    code,
    ts.ScriptTarget.Latest,
    true,
    getScriptKind(filePath)
  );
  const used = new Map<
    string,
    { line: number; column: number; endLine: number; endColumn: number }
  >();
  const allUsedNames = new Set<string>();

  function record(node: ts.Node, name: string) {
    allUsedNames.add(name);
    if (!used.has(name)) {
      const startPos = sf.getLineAndCharacterOfPosition(node.getStart(sf));
      const endPos = sf.getLineAndCharacterOfPosition(node.getEnd());
      used.set(name, {
        line: startPos.line + 1,
        column: startPos.character + 1,
        endLine: endPos.line + 1,
        endColumn: endPos.character + 1,
      });
    }
  }

  function visit(node: ts.Node) {
    if (ts.isImportDeclaration(node)) return;

    if (ts.isIdentifier(node)) {
      const parent = node.parent;
      // Skip property access member names (obj.prop -> skip prop)
      if (ts.isPropertyAccessExpression(parent) && parent.name === node) {
        return;
      }
      // Skip qualified type names right-hand side (A.B -> skip B)
      if (ts.isQualifiedName(parent) && parent.right === node) {
        return;
      }
      // Skip non-shorthand object literal keys ({ foo: 1 } -> skip foo)
      if (ts.isPropertyAssignment(parent) && parent.name === node) {
        return;
      }
      // Skip interface/type property signatures ({ foo: string } -> skip foo)
      if (
        (ts.isPropertySignature(parent) || ts.isMethodSignature(parent)) &&
        parent.name === node
      ) {
        return;
      }
      // Skip JSX attribute names (<View style={...} /> -> skip style)
      if (ts.isJsxAttribute(parent) && parent.name === node) {
        return;
      }
      // Skip declaration names themselves
      if (
        (ts.isVariableDeclaration(parent) ||
          ts.isFunctionDeclaration(parent) ||
          ts.isParameter(parent) ||
          ts.isClassDeclaration(parent) ||
          ts.isInterfaceDeclaration(parent) ||
          ts.isTypeAliasDeclaration(parent) ||
          ts.isEnumDeclaration(parent) ||
          ts.isEnumMember(parent) ||
          ts.isMethodDeclaration(parent) ||
          ts.isPropertyDeclaration(parent)) &&
        parent.name === node
      ) {
        return;
      }
      // Skip lowercase intrinsic HTML/SVG JSX tag names (<div>, <span>)
      if (
        (ts.isJsxOpeningElement(parent) ||
          ts.isJsxSelfClosingElement(parent) ||
          ts.isJsxClosingElement(parent)) &&
        parent.tagName === node &&
        /^[a-z]/.test(node.text)
      ) {
        return;
      }

      record(node, node.text);
    }

    ts.forEachChild(node, visit);
  }

  visit(sf);
  return { used, allUsedNames };
}

export function scanLocalExports(files: Record<string, string>): LocalExportCandidate[] {
  const candidates: LocalExportCandidate[] = [];

  for (const [filePath, content] of Object.entries(files)) {
    if (!/\.(tsx?|jsx?)$/.test(filePath) || filePath.includes('.test.')) continue;
    const sf = ts.createSourceFile(
      filePath,
      content,
      ts.ScriptTarget.Latest,
      true,
      getScriptKind(filePath)
    );

    for (const stmt of sf.statements) {
      const modifiers = ts.canHaveModifiers(stmt) ? ts.getModifiers(stmt) : undefined;
      const isExport = modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
      const isDefault = modifiers?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword);
      if (!isExport) continue;

      if (ts.isFunctionDeclaration(stmt) || ts.isClassDeclaration(stmt)) {
        if (stmt.name) {
          candidates.push({
            symbol: stmt.name.text,
            filePath,
            isDefault: Boolean(isDefault),
            isType: false,
          });
        }
      } else if (
        ts.isInterfaceDeclaration(stmt) ||
        ts.isTypeAliasDeclaration(stmt) ||
        ts.isEnumDeclaration(stmt)
      ) {
        candidates.push({
          symbol: stmt.name.text,
          filePath,
          isDefault: false,
          isType: !ts.isEnumDeclaration(stmt),
        });
      } else if (ts.isVariableStatement(stmt)) {
        for (const decl of stmt.declarationList.declarations) {
          if (ts.isIdentifier(decl.name)) {
            candidates.push({
              symbol: decl.name.text,
              filePath,
              isDefault: false,
              isType: false,
            });
          }
        }
      }
    }
  }

  return candidates;
}

export function computeRelativeImportPath(fromFile: string, toFile: string): string {
  const fromParts = fromFile.replace(/^\//, '').split('/').slice(0, -1);
  const toParts = toFile.replace(/^\//, '').split('/');
  const toFileName = toParts.pop() ?? '';
  const cleanName = toFileName.replace(/\.(tsx?|jsx?)$/, '');

  let common = 0;
  while (
    common < fromParts.length &&
    common < toParts.length &&
    fromParts[common] === toParts[common]
  ) {
    common++;
  }

  const ups = fromParts.length - common;
  const prefix = ups === 0 ? './' : '../'.repeat(ups);
  const rest = [...toParts.slice(common), cleanName].join('/');
  return `${prefix}${rest}`;
}

export function getAvailableImportSymbols(
  framework: Framework,
  dependencies: InstalledPackageMap,
  files: Record<string, string>,
  currentFilePath: string
): Array<KnownSymbolExport & { relativePath?: string }> {
  const results: Array<KnownSymbolExport & { relativePath?: string }> = [];

  for (const item of KNOWN_SYMBOLS) {
    if (item.module === 'react-native') {
      if (framework === 'react-native') results.push(item);
      continue;
    }
    if (item.module === 'react' || dependencies[item.module]) {
      results.push(item);
    }
  }

  const localExports = scanLocalExports(files);
  for (const loc of localExports) {
    if (loc.filePath === currentFilePath) continue;
    const rel = computeRelativeImportPath(currentFilePath, loc.filePath);
    results.push({
      symbol: loc.symbol,
      module: rel,
      isDefault: loc.isDefault,
      isType: loc.isType,
      description: `Exported from ${loc.filePath}`,
      relativePath: rel,
    });
  }

  return results;
}

export function formatImportStatement(imp: {
  module: string;
  defaultImport?: string;
  namespaceImport?: string;
  named: { name: string; alias?: string; isTypeOnly?: boolean }[];
  isTypeOnly?: boolean;
  isSideEffect?: boolean;
}): string {
  if (imp.isSideEffect) {
    return `import '${imp.module}';`;
  }

  const typePrefix = imp.isTypeOnly ? 'import type ' : 'import ';
  const parts: string[] = [];

  if (imp.defaultImport) {
    parts.push(imp.defaultImport);
  }

  if (imp.namespaceImport) {
    parts.push(`* as ${imp.namespaceImport}`);
  }

  if (imp.named.length > 0) {
    const sorted = [...imp.named].sort((a, b) => a.name.localeCompare(b.name));
    const formattedNamed = sorted.map((n) => {
      const prefix = !imp.isTypeOnly && n.isTypeOnly ? 'type ' : '';
      return n.alias ? `${prefix}${n.name} as ${n.alias}` : `${prefix}${n.name}`;
    });
    parts.push(`{ ${formattedNamed.join(', ')} }`);
  }

  if (parts.length === 0) {
    return `import '${imp.module}';`;
  }

  return `${typePrefix}${parts.join(', ')} from '${imp.module}';`;
}

function resolveImportModule(req: ImportRequirement, framework: Framework): string {
  return req.frameworkModules?.[framework] ?? req.module;
}

/**
 * Insert required imports into source code without creating duplicates.
 * Merges named specifiers into existing module imports cleanly.
 */
export function applyImportRequirements(
  code: string,
  requirements: ImportRequirement[],
  framework: Framework,
  filePath = '/App.tsx'
): string {
  if (!requirements.length) return code;

  const isTS = filePath.endsWith('.ts') || filePath.endsWith('.tsx');
  const existing = parseImports(code, filePath);

  // Clone mutable representation
  const importList = existing.map((imp) => ({
    ...imp,
    named: [...imp.named],
  }));

  let changed = false;

  for (const req of requirements) {
    const mod = resolveImportModule(req, framework);
    if (req.typeOnly && !isTS) continue;

    // Try matching existing import for the same module and compatible type-only status
    const target = importList.find(
      (imp) =>
        !imp.isSideEffect && imp.module === mod && Boolean(imp.isTypeOnly) === Boolean(req.typeOnly)
    );

    // Also check across all imports for already-imported symbols to prevent duplicates
    const alreadyImportedNames = new Set<string>();
    for (const imp of importList) {
      if (imp.module !== mod) continue;
      if (imp.defaultImport) alreadyImportedNames.add(imp.defaultImport);
      if (imp.namespaceImport) alreadyImportedNames.add(imp.namespaceImport);
      imp.named.forEach((n) => alreadyImportedNames.add(n.alias ?? n.name));
    }

    if (target) {
      if (
        req.defaultImport &&
        !target.defaultImport &&
        !alreadyImportedNames.has(req.defaultImport)
      ) {
        target.defaultImport = req.defaultImport;
        changed = true;
      }
      if (
        req.namespaceImport &&
        !target.namespaceImport &&
        !alreadyImportedNames.has(req.namespaceImport)
      ) {
        target.namespaceImport = req.namespaceImport;
        changed = true;
      }
      for (const name of req.named ?? []) {
        if (!alreadyImportedNames.has(name)) {
          target.named.push({ name, isTypeOnly: false });
          alreadyImportedNames.add(name);
          changed = true;
        }
      }
    } else {
      const namedToAdd = (req.named ?? []).filter((n) => !alreadyImportedNames.has(n));
      const defaultToAdd =
        req.defaultImport && !alreadyImportedNames.has(req.defaultImport)
          ? req.defaultImport
          : undefined;
      const namespaceToAdd =
        req.namespaceImport && !alreadyImportedNames.has(req.namespaceImport)
          ? req.namespaceImport
          : undefined;

      if (defaultToAdd || namespaceToAdd || namedToAdd.length > 0) {
        importList.push({
          module: mod,
          defaultImport: defaultToAdd,
          namespaceImport: namespaceToAdd,
          named: namedToAdd.map((name) => ({ name, isTypeOnly: false })),
          isTypeOnly: Boolean(req.typeOnly),
          isSideEffect: false,
          start: -1,
          end: -1,
        });
        changed = true;
      }
    }
  }

  if (!changed) return code;

  return rebuildCodeWithImports(code, existing, importList);
}

function getModulePriority(module: string): number {
  if (module === 'react' || module.startsWith('react/')) return 0;
  if (module === 'react-dom' || module.startsWith('react-dom/')) return 1;
  if (module === 'react-native' || module === 'react-native-web') return 2;
  if (!module.startsWith('.')) return 3;
  return 4;
}

function rebuildCodeWithImports(
  code: string,
  originalImports: ParsedImport[],
  nextImports: ParsedImport[],
  sortImports = false
): string {
  const ordered = sortImports
    ? [...nextImports].sort((a, b) => {
        if (a.isSideEffect !== b.isSideEffect) return a.isSideEffect ? 1 : -1;
        const pa = getModulePriority(a.module);
        const pb = getModulePriority(b.module);
        if (pa !== pb) return pa - pb;
        return a.module.localeCompare(b.module);
      })
    : nextImports;

  const formattedLines = ordered
    .filter(
      (imp) =>
        imp.isSideEffect ||
        Boolean(imp.defaultImport) ||
        Boolean(imp.namespaceImport) ||
        imp.named.length > 0
    )
    .map((imp) => formatImportStatement(imp));

  const importBlock = formattedLines.join('\n');

  if (originalImports.length === 0) {
    if (!importBlock) return code;
    return `${importBlock}\n\n${code.replace(/^\n+/, '')}`;
  }

  const firstStart = originalImports[0].start;
  const lastEnd = originalImports[originalImports.length - 1].end;
  // Consume trailing semicolon/whitespace/newlines after last import
  const before = code.slice(0, firstStart);
  const afterRaw = code.slice(lastEnd).replace(/^\s*\n/, '\n');

  if (!importBlock) {
    return `${before}${afterRaw.replace(/^\n+/, '')}`;
  }
  return `${before}${importBlock}${afterRaw.startsWith('\n') ? afterRaw : `\n${afterRaw}`}`;
}

export function removeUnusedImports(code: string, filePath = '/App.tsx'): string {
  const existing = parseImports(code, filePath);
  if (existing.length === 0) return code;

  const { allUsedNames } = collectUsedIdentifiers(code, filePath);

  const pruned: ParsedImport[] = existing.map((imp) => {
    if (imp.isSideEffect) return imp;

    const keepDefault =
      imp.defaultImport && (allUsedNames.has(imp.defaultImport) || imp.defaultImport === 'React')
        ? imp.defaultImport
        : undefined;

    const keepNamespace =
      imp.namespaceImport && allUsedNames.has(imp.namespaceImport)
        ? imp.namespaceImport
        : undefined;

    const keepNamed = imp.named.filter((n) => allUsedNames.has(n.alias ?? n.name));

    return {
      ...imp,
      defaultImport: keepDefault,
      namespaceImport: keepNamespace,
      named: keepNamed,
    };
  });

  return rebuildCodeWithImports(code, existing, pruned, false);
}

export function organizeImports(code: string, filePath = '/App.tsx'): string {
  const cleaned = removeUnusedImports(code, filePath);
  const existing = parseImports(cleaned, filePath);
  if (existing.length === 0) return cleaned;

  // Merge imports sharing the same module & type-only flag
  const merged: ParsedImport[] = [];
  for (const imp of existing) {
    if (imp.isSideEffect) {
      if (!merged.some((m) => m.isSideEffect && m.module === imp.module)) {
        merged.push(imp);
      }
      continue;
    }

    const match = merged.find(
      (m) =>
        !m.isSideEffect &&
        m.module === imp.module &&
        Boolean(m.isTypeOnly) === Boolean(imp.isTypeOnly)
    );

    if (match) {
      if (!match.defaultImport && imp.defaultImport) match.defaultImport = imp.defaultImport;
      if (!match.namespaceImport && imp.namespaceImport)
        match.namespaceImport = imp.namespaceImport;
      for (const n of imp.named) {
        if (!match.named.some((x) => x.name === n.name && x.alias === n.alias)) {
          match.named.push(n);
        }
      }
    } else {
      merged.push({ ...imp, named: [...imp.named] });
    }
  }

  return rebuildCodeWithImports(cleaned, existing, merged, true);
}

export function analyzeImportDiagnostics(
  code: string,
  filePath: string,
  framework: Framework,
  dependencies: InstalledPackageMap,
  files: Record<string, string>
): Diagnostic[] {
  if (!/\.(tsx?|jsx?)$/.test(filePath)) return [];

  const sf = ts.createSourceFile(
    filePath,
    code,
    ts.ScriptTarget.Latest,
    true,
    getScriptKind(filePath)
  );
  const imports = parseImports(code, filePath);
  const declared = collectLocallyDeclaredNames(sf);
  const { used, allUsedNames } = collectUsedIdentifiers(code, filePath);

  const importedNames = new Set<string>();
  for (const imp of imports) {
    if (imp.defaultImport) importedNames.add(imp.defaultImport);
    if (imp.namespaceImport) importedNames.add(imp.namespaceImport);
    imp.named.forEach((n) => importedNames.add(n.alias ?? n.name));
  }

  const available = getAvailableImportSymbols(framework, dependencies, files, filePath);
  const availableBySymbol = new Map<string, KnownSymbolExport>();
  for (const entry of available) {
    if (!availableBySymbol.has(entry.symbol)) {
      availableBySymbol.set(entry.symbol, entry);
    }
  }

  const diagnostics: Diagnostic[] = [];

  // Missing imports
  for (const [symbol, loc] of used.entries()) {
    if (importedNames.has(symbol) || declared.has(symbol)) continue;
    const match = availableBySymbol.get(symbol);
    if (!match) continue;

    diagnostics.push({
      id: `missing-import:${filePath}:${symbol}:${loc.line}`,
      filePath,
      line: loc.line,
      column: loc.column,
      endLine: loc.endLine,
      endColumn: loc.endColumn,
      message: `'${symbol}' is not imported. Add import from '${match.module}'.`,
      severity: 'error',
      source: 'import',
      code: 'missing-import',
      quickFix: {
        title: `Import '${symbol}' from '${match.module}'`,
        symbol: match.isDefault ? undefined : symbol,
        defaultImport: match.isDefault ? symbol : undefined,
        module: match.module,
      },
    });
  }

  // Unused imports
  for (const imp of imports) {
    if (imp.isSideEffect) continue;
    const startPos = sf.getLineAndCharacterOfPosition(imp.start);
    const endPos = sf.getLineAndCharacterOfPosition(imp.end);

    if (
      imp.defaultImport &&
      imp.defaultImport !== 'React' &&
      !allUsedNames.has(imp.defaultImport)
    ) {
      diagnostics.push({
        id: `unused-import:${filePath}:${imp.defaultImport}:${startPos.line}`,
        filePath,
        line: startPos.line + 1,
        column: startPos.character + 1,
        endLine: endPos.line + 1,
        endColumn: endPos.character + 1,
        message: `Unused import '${imp.defaultImport}' from '${imp.module}'.`,
        severity: 'warning',
        source: 'import',
        code: 'unused-import',
      });
    }

    for (const named of imp.named) {
      const localName = named.alias ?? named.name;
      if (!allUsedNames.has(localName)) {
        diagnostics.push({
          id: `unused-import:${filePath}:${localName}:${startPos.line}`,
          filePath,
          line: startPos.line + 1,
          column: startPos.character + 1,
          endLine: endPos.line + 1,
          endColumn: endPos.character + 1,
          message: `Unused import '${localName}' from '${imp.module}'.`,
          severity: 'warning',
          source: 'import',
          code: 'unused-import',
        });
      }
    }
  }

  return diagnostics;
}
