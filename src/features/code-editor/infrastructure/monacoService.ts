import * as monaco from 'monaco-editor';
import { loader } from '@monaco-editor/react';
import editorWorker from 'monaco-editor/editor/editor.worker?worker';
import jsonWorker from 'monaco-editor/language/json/json.worker?worker';
import cssWorker from 'monaco-editor/language/css/css.worker?worker';
import htmlWorker from 'monaco-editor/language/html/html.worker?worker';
import tsWorker from 'monaco-editor/language/typescript/ts.worker?worker';

import {
  PACKAGE_TYPINGS,
  REACT_DOM_TYPING_LIB,
  REACT_NATIVE_TYPING_LIB,
  REACT_TYPING_LIB,
  TEST_RUNNER_TYPING_LIB,
} from '../../../shared/data/packageTypings';
import { formatSnippetPreview } from '../../../shared/data/snippets';
import {
  applyImportRequirements,
  getAvailableImportSymbols,
  organizeImports,
  parseImports,
  removeUnusedImports,
  scanLocalExports,
  computeRelativeImportPath,
} from '../../diagnostics/infrastructure/astImportAnalyzer';
import {
  Diagnostic,
  Framework,
  ImportRequirement,
  InstalledPackageMap,
  Language,
  SnippetDefinition,
} from '../../../core/types/common';

let monacoConfigured = false;
let extraLibDisposables: monaco.IDisposable[] = [];
let providerDisposables: monaco.IDisposable[] = [];
let openerRegistered = false;

export interface MonacoRuntimeContext {
  getFramework: () => Framework;
  getLanguage: () => Language;
  getDependencies: () => InstalledPackageMap;
  getFiles: () => Record<string, string>;
  getSnippets: () => SnippetDefinition[];
  getAutoImportOnSnippet: () => boolean;
  onJumpToLocation: (filePath: string, line: number, column: number) => void;
}

export function initMonacoEnvironment(): void {
  if (monacoConfigured) return;
  monacoConfigured = true;

  (self as unknown as { MonacoEnvironment: monaco.Environment }).MonacoEnvironment = {
    getWorker(_workerId: string, label: string) {
      if (label === 'json') return new jsonWorker();
      if (label === 'css' || label === 'scss' || label === 'less') return new cssWorker();
      if (label === 'html' || label === 'handlebars' || label === 'razor') return new htmlWorker();
      if (label === 'typescript' || label === 'javascript') return new tsWorker();
      return new editorWorker();
    },
  };

  loader.config({ monaco });

  const sharedCompilerOptions: monaco.typescript.CompilerOptions = {
    target: monaco.typescript.ScriptTarget.ES2020,
    module: monaco.typescript.ModuleKind.ESNext,
    moduleResolution: monaco.typescript.ModuleResolutionKind.NodeJs,
    jsx: monaco.typescript.JsxEmit.ReactJSX,
    allowJs: true,
    checkJs: false,
    esModuleInterop: true,
    allowSyntheticDefaultImports: true,
    allowNonTsExtensions: true,
    isolatedModules: true,
    skipLibCheck: true,
    noEmit: true,
    baseUrl: 'file:///',
  };

  monaco.typescript.typescriptDefaults.setCompilerOptions({
    ...sharedCompilerOptions,
    strict: true,
  });

  monaco.typescript.javascriptDefaults.setCompilerOptions({
    ...sharedCompilerOptions,
    strict: false,
  });

  monaco.typescript.typescriptDefaults.setDiagnosticsOptions({
    noSemanticValidation: false,
    noSyntaxValidation: false,
    noSuggestionDiagnostics: false,
  });

  monaco.typescript.javascriptDefaults.setDiagnosticsOptions({
    noSemanticValidation: false,
    noSyntaxValidation: false,
    noSuggestionDiagnostics: false,
  });

  monaco.typescript.typescriptDefaults.setEagerModelSync(true);
  monaco.typescript.javascriptDefaults.setEagerModelSync(true);
}

export function getMonacoLanguageForFile(path: string): string {
  if (path.endsWith('.tsx')) return 'typescript';
  if (path.endsWith('.ts')) return 'typescript';
  if (path.endsWith('.jsx')) return 'javascript';
  if (path.endsWith('.js')) return 'javascript';
  if (path.endsWith('.json')) return 'json';
  if (path.endsWith('.css')) return 'css';
  if (path.endsWith('.html')) return 'html';
  if (path.endsWith('.md')) return 'markdown';
  return 'plaintext';
}

export function getModelUriForFile(path: string): monaco.Uri {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return monaco.Uri.parse(`file://${normalized}`);
}

export function syncPackageTypings(framework: Framework, dependencies: InstalledPackageMap): void {
  extraLibDisposables.forEach((d) => d.dispose());
  extraLibDisposables = [];

  const libs: Array<{ uri: string; content: string }> = [
    { uri: 'file:///node_modules/@types/react/index.d.ts', content: REACT_TYPING_LIB },
    { uri: 'file:///node_modules/@types/react-dom/index.d.ts', content: REACT_DOM_TYPING_LIB },
    {
      uri: 'file:///node_modules/@types/codebench-test/index.d.ts',
      content: TEST_RUNNER_TYPING_LIB,
    },
  ];

  if (framework === 'react-native' || dependencies['react-native-web']) {
    libs.push({
      uri: 'file:///node_modules/@types/react-native/index.d.ts',
      content: REACT_NATIVE_TYPING_LIB,
    });
  }

  for (const pkgName of Object.keys(dependencies)) {
    const typing = PACKAGE_TYPINGS[pkgName];
    if (typing) {
      const safeName = pkgName.replace('@', '').replace('/', '__');
      libs.push({
        uri: `file:///node_modules/@types/${safeName}/index.d.ts`,
        content: typing,
      });
    }
  }

  for (const lib of libs) {
    extraLibDisposables.push(
      monaco.typescript.typescriptDefaults.addExtraLib(lib.content, lib.uri)
    );
    extraLibDisposables.push(
      monaco.typescript.javascriptDefaults.addExtraLib(lib.content, lib.uri)
    );
  }
}

export function syncWorkspaceModels(files: Record<string, string>, activeFile: string): void {
  const expectedUris = new Set<string>();

  for (const [path, content] of Object.entries(files)) {
    const uri = getModelUriForFile(path);
    expectedUris.add(uri.toString());
    const lang = getMonacoLanguageForFile(path);
    const existing = monaco.editor.getModel(uri);
    if (!existing) {
      monaco.editor.createModel(content, lang, uri);
    } else {
      if (existing.getLanguageId() !== lang) {
        monaco.editor.setModelLanguage(existing, lang);
      }
      // Only update background models if they differ (avoid clobbering active undo stack)
      if (path !== activeFile && existing.getValue() !== content) {
        existing.setValue(content);
      }
    }
  }

  for (const model of monaco.editor.getModels()) {
    const uriStr = model.uri.toString();
    if (
      uriStr.startsWith('file:///') &&
      !uriStr.includes('/node_modules/') &&
      !expectedUris.has(uriStr)
    ) {
      model.dispose();
    }
  }
}

function buildAdditionalImportEdits(
  model: monaco.editor.ITextModel,
  requirements: ImportRequirement[],
  framework: Framework
): monaco.languages.TextEdit[] {
  if (!requirements.length) return [];
  const currentCode = model.getValue();
  const filePath = model.uri.path;
  const updatedCode = applyImportRequirements(currentCode, requirements, framework, filePath);
  if (updatedCode === currentCode) return [];

  // Replace only the top import section so cursor / snippet range stays intact
  const existingImports = parseImports(currentCode, filePath);
  if (existingImports.length === 0) {
    const firstNonImportIdx = updatedCode.indexOf(currentCode.replace(/^\n+/, ''));
    const insertedPrefix =
      firstNonImportIdx > 0
        ? updatedCode.slice(0, firstNonImportIdx)
        : updatedCode.split('\n')[0] + '\n\n';
    return [
      {
        range: new monaco.Range(1, 1, 1, 1),
        text: insertedPrefix,
      },
    ];
  }

  const firstStartOffset = existingImports[0].start;
  const lastEndOffset = existingImports[existingImports.length - 1].end;
  const startPos = model.getPositionAt(firstStartOffset);
  const endPos = model.getPositionAt(lastEndOffset);

  const nextImports = parseImports(updatedCode, filePath);
  const nextFirstStart = nextImports[0].start;
  const nextLastEnd = nextImports[nextImports.length - 1].end;
  const replacementBlock = updatedCode.slice(nextFirstStart, nextLastEnd);

  return [
    {
      range: new monaco.Range(
        startPos.lineNumber,
        startPos.column,
        endPos.lineNumber,
        endPos.column
      ),
      text: replacementBlock,
    },
  ];
}

function formatImportRequirementSummary(reqs: ImportRequirement[], framework: Framework): string {
  if (!reqs.length) return '';
  return reqs
    .map((r) => {
      const mod = r.frameworkModules?.[framework] ?? r.module;
      const items = [r.defaultImport, ...(r.named ?? [])].filter(Boolean).join(', ');
      return `import { ${items} } from '${mod}'`;
    })
    .join(' | ');
}

export function registerCodeBenchProviders(ctx: MonacoRuntimeContext): () => void {
  providerDisposables.forEach((d) => d.dispose());
  providerDisposables = [];

  if (!openerRegistered) {
    openerRegistered = true;
    monaco.editor.registerEditorOpener({
      openCodeEditor(_source, resource, selectionOrPosition) {
        const filePath = resource.path;
        if (!ctx.getFiles()[filePath]) return false;
        let line = 1;
        let column = 1;
        if (selectionOrPosition) {
          if ('lineNumber' in selectionOrPosition) {
            line = selectionOrPosition.lineNumber;
            column = selectionOrPosition.column;
          } else if ('startLineNumber' in selectionOrPosition) {
            line = selectionOrPosition.startLineNumber;
            column = selectionOrPosition.startColumn;
          }
        }
        ctx.onJumpToLocation(filePath, line, column);
        return true;
      },
    });
  }

  const targetLanguages = ['typescript', 'javascript'];

  for (const langId of targetLanguages) {
    // 1. Smart Snippets + Auto-Import Symbol Completions + Import Module/Named Specifier Completions
    const completionDisposable = monaco.languages.registerCompletionItemProvider(langId, {
      triggerCharacters: ["'", '"', '/', '{', ','],
      provideCompletionItems(model, position) {
        const framework = ctx.getFramework();
        const language = ctx.getLanguage();
        const deps = ctx.getDependencies();
        const files = ctx.getFiles();
        const filePath = model.uri.path;
        const autoImport = ctx.getAutoImportOnSnippet();

        const word = model.getWordUntilPosition(position);
        const range = new monaco.Range(
          position.lineNumber,
          word.startColumn,
          position.lineNumber,
          word.endColumn
        );

        const lineText = model.getLineContent(position.lineNumber);
        const textBeforeCursor = lineText.slice(0, position.column - 1);

        // Case A: Cursor inside `import ... from '...'`
        const fromMatch = textBeforeCursor.match(/import\s+[\s\S]*?\s+from\s+['"]([^'"]*)$/);
        if (fromMatch) {
          const typed = fromMatch[1];
          const startCol = position.column - typed.length;
          const modRange = new monaco.Range(
            position.lineNumber,
            startCol,
            position.lineNumber,
            position.column
          );

          const suggestions: monaco.languages.CompletionItem[] = [];
          const modules = new Set<string>(['react', ...Object.keys(deps)]);
          if (framework === 'react-native') modules.add('react-native');

          for (const mod of modules) {
            suggestions.push({
              label: mod,
              kind: monaco.languages.CompletionItemKind.Module,
              insertText: mod,
              detail: 'Installed package',
              range: modRange,
            });
          }

          for (const otherPath of Object.keys(files)) {
            if (
              otherPath === filePath ||
              otherPath === '/package.json' ||
              otherPath.includes('.test.')
            )
              continue;
            if (!/\.(tsx?|jsx?)$/.test(otherPath)) continue;
            const rel = computeRelativeImportPath(filePath, otherPath);
            suggestions.push({
              label: rel,
              kind: monaco.languages.CompletionItemKind.File,
              insertText: rel,
              detail: `Workspace file (${otherPath})`,
              range: modRange,
            });
          }

          return { suggestions };
        }

        // Case B: Cursor inside `import { ... } from 'module'`
        const namedMatch = lineText.match(
          /import\s+(?:type\s+)?\{[^}]*\}\s+from\s+['"]([^'"]+)['"]/
        );
        const openBraceIdx = textBeforeCursor.indexOf('{');
        const closeBraceIdx = textBeforeCursor.indexOf('}');
        if (namedMatch && openBraceIdx !== -1 && closeBraceIdx === -1) {
          const targetModule = namedMatch[1];
          const available = getAvailableImportSymbols(framework, deps, files, filePath).filter(
            (s) => s.module === targetModule && !s.isDefault
          );
          const suggestions: monaco.languages.CompletionItem[] = available.map((sym) => ({
            label: sym.symbol,
            kind: sym.isType
              ? monaco.languages.CompletionItemKind.Interface
              : monaco.languages.CompletionItemKind.Function,
            insertText: sym.symbol,
            detail: sym.description || `Export from ${targetModule}`,
            range,
          }));
          return { suggestions };
        }

        const suggestions: monaco.languages.CompletionItem[] = [];

        // Case C: Smart Snippets
        const snippets = ctx
          .getSnippets()
          .filter((s) => s.frameworks.includes(framework) && s.languages.includes(language));

        for (const snip of snippets) {
          const additionalTextEdits = autoImport
            ? buildAdditionalImportEdits(model, snip.requiredImports, framework)
            : [];
          const importSummary = formatImportRequirementSummary(snip.requiredImports, framework);

          suggestions.push({
            label: {
              label: snip.trigger,
              detail: ` ${snip.title}`,
              description: importSummary ? `auto-import` : snip.category,
            },
            filterText: `${snip.trigger} ${snip.title}`,
            kind: monaco.languages.CompletionItemKind.Snippet,
            insertText: snip.body,
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            detail: importSummary ? `${snip.title} (+ ${importSummary})` : snip.title,
            documentation: {
              value: `**${snip.title}** — ${snip.description}\n\n\`\`\`${language === 'typescript' ? 'tsx' : 'jsx'}\n${formatSnippetPreview(snip.body)}\n\`\`\``,
            },
            sortText: `0_${snip.trigger}`,
            range,
            additionalTextEdits,
          });

          for (const variant of snip.variants ?? []) {
            const variantImports = variant.requiredImports ?? snip.requiredImports;
            const variantEdits = autoImport
              ? buildAdditionalImportEdits(model, variantImports, framework)
              : [];
            const variantImportSummary = formatImportRequirementSummary(variantImports, framework);

            suggestions.push({
              label: {
                label: `${snip.trigger}:${variant.id.split('-').pop() ?? 'alt'}`,
                detail: ` ${variant.label}`,
                description: 'variant',
              },
              filterText: `${snip.trigger} ${variant.label}`,
              kind: monaco.languages.CompletionItemKind.Snippet,
              insertText: variant.body,
              insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
              detail: variantImportSummary
                ? `${variant.label} (+ ${variantImportSummary})`
                : variant.label,
              documentation: variant.description,
              sortText: `0_${snip.trigger}_z_${variant.id}`,
              range,
              additionalTextEdits: variantEdits,
            });
          }
        }

        // Case D: Auto-import symbol suggestions (when symbol not yet imported)
        const existingImports = parseImports(model.getValue(), filePath);
        const alreadyImported = new Set<string>();
        for (const imp of existingImports) {
          if (imp.defaultImport) alreadyImported.add(imp.defaultImport);
          if (imp.namespaceImport) alreadyImported.add(imp.namespaceImport);
          imp.named.forEach((n) => alreadyImported.add(n.alias ?? n.name));
        }

        const availableSymbols = getAvailableImportSymbols(framework, deps, files, filePath);
        for (const sym of availableSymbols) {
          if (alreadyImported.has(sym.symbol)) continue;
          const req: ImportRequirement = sym.isDefault
            ? { module: sym.module, defaultImport: sym.symbol }
            : { module: sym.module, named: [sym.symbol], typeOnly: sym.isType };
          const edits = buildAdditionalImportEdits(model, [req], framework);

          suggestions.push({
            label: {
              label: sym.symbol,
              detail: ` (auto-import from '${sym.module}')`,
            },
            kind: sym.isType
              ? monaco.languages.CompletionItemKind.Interface
              : monaco.languages.CompletionItemKind.Function,
            insertText: sym.symbol,
            detail: `Auto-import from '${sym.module}'`,
            documentation: sym.description,
            sortText: `1_${sym.symbol}`,
            range,
            additionalTextEdits: edits,
          });
        }

        // Also ensure local exports from workspace are offered cleanly
        void scanLocalExports;

        return { suggestions };
      },
    });

    // 2. Quick-Fix Code Actions for Missing Imports, Unused Imports, and Organize Imports
    const codeActionDisposable = monaco.languages.registerCodeActionProvider(langId, {
      provideCodeActions(model, _range, context) {
        const actions: monaco.languages.CodeAction[] = [];
        const filePath = model.uri.path;
        const framework = ctx.getFramework();
        const code = model.getValue();

        for (const marker of context.markers) {
          if (marker.code === 'missing-import' || marker.source === 'CodeBench Imports') {
            const match = marker.message.match(
              /^'([^']+)' is not imported\. Add import from '([^']+)'/
            );
            if (match) {
              const [, symbol, mod] = match;
              const available = getAvailableImportSymbols(
                framework,
                ctx.getDependencies(),
                ctx.getFiles(),
                filePath
              ).find((s) => s.symbol === symbol && s.module === mod);

              const req: ImportRequirement = available?.isDefault
                ? { module: mod, defaultImport: symbol }
                : { module: mod, named: [symbol], typeOnly: available?.isType };

              const updated = applyImportRequirements(code, [req], framework, filePath);
              if (updated !== code) {
                actions.push({
                  title: `Import '${symbol}' from '${mod}'`,
                  kind: 'quickfix',
                  isPreferred: true,
                  diagnostics: [marker],
                  edit: {
                    edits: [
                      {
                        resource: model.uri,
                        textEdit: {
                          range: model.getFullModelRange(),
                          text: updated,
                        },
                        versionId: model.getVersionId(),
                      },
                    ],
                  },
                });
              }
            }
          }

          if (marker.code === 'unused-import') {
            const cleaned = removeUnusedImports(code, filePath);
            if (cleaned !== code) {
              actions.push({
                title: 'Remove unused imports',
                kind: 'quickfix',
                diagnostics: [marker],
                edit: {
                  edits: [
                    {
                      resource: model.uri,
                      textEdit: {
                        range: model.getFullModelRange(),
                        text: cleaned,
                      },
                      versionId: model.getVersionId(),
                    },
                  ],
                },
              });
            }
          }
        }

        const organized = organizeImports(code, filePath);
        if (organized !== code) {
          actions.push({
            title: 'Organize & clean imports (CodeBench)',
            kind: 'source.organizeImports',
            edit: {
              edits: [
                {
                  resource: model.uri,
                  textEdit: {
                    range: model.getFullModelRange(),
                    text: organized,
                  },
                  versionId: model.getVersionId(),
                },
              ],
            },
          });
        }

        return {
          actions,
          dispose: () => {},
        };
      },
    });

    providerDisposables.push(completionDisposable, codeActionDisposable);
  }

  return () => {
    providerDisposables.forEach((d) => d.dispose());
    providerDisposables = [];
  };
}

export function applyCustomMarkersToModel(filePath: string, diagnostics: Diagnostic[]): void {
  const model = monaco.editor.getModel(getModelUriForFile(filePath));
  if (!model) return;

  const markers: monaco.editor.IMarkerData[] = diagnostics.map((d) => ({
    startLineNumber: d.line,
    startColumn: d.column,
    endLineNumber: d.endLine,
    endColumn: d.endColumn,
    message: d.code ? `[${d.code}] ${d.message}` : d.message,
    severity:
      d.severity === 'error'
        ? monaco.MarkerSeverity.Error
        : d.severity === 'warning'
          ? monaco.MarkerSeverity.Warning
          : monaco.MarkerSeverity.Info,
    source: d.source === 'import' ? 'CodeBench Imports' : 'ESLint',
    code: d.code,
  }));

  monaco.editor.setModelMarkers(model, 'codebench-analysis', markers);
}

export function extractTypeScriptMarkersForFile(filePath: string): Diagnostic[] {
  const uri = getModelUriForFile(filePath);
  const markers = monaco.editor
    .getModelMarkers({ resource: uri })
    .filter((m) => m.owner === 'typescript' || m.owner === 'javascript');

  return markers.map((m, idx) => ({
    id: `ts:${filePath}:${m.startLineNumber}:${m.startColumn}:${idx}`,
    filePath,
    line: m.startLineNumber,
    column: m.startColumn,
    endLine: m.endLineNumber,
    endColumn: m.endColumn,
    message: m.message,
    severity:
      m.severity === monaco.MarkerSeverity.Error
        ? 'error'
        : m.severity === monaco.MarkerSeverity.Warning
          ? 'warning'
          : 'info',
    source: 'typescript',
    code: typeof m.code === 'object' ? String(m.code.value) : m.code ? String(m.code) : undefined,
  }));
}
