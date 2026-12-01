import { useEffect, useRef } from 'react';
import Editor, { OnMount } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import { FileCode2 } from 'lucide-react';
import { ClipboardEventRecord, ClipboardPolicy } from '../../../core/api/platformContracts';
import {
  Diagnostic,
  EditorPreferences,
  Framework,
  InstalledPackageMap,
  Language,
  SnippetDefinition,
} from '../../../core/types/common';
import { QuestionClipboardManager } from '../domain/clipboardGuard';
import {
  applyCustomMarkersToModel,
  extractTypeScriptMarkersForFile,
  getModelUriForFile,
  getMonacoLanguageForFile,
  initMonacoEnvironment,
  registerCodeBenchProviders,
  syncPackageTypings,
  syncWorkspaceModels,
} from '../infrastructure/monacoService';
import { PendingCursorJump } from '../../assessment/application/useAssessmentStore';

initMonacoEnvironment();

interface MonacoCodeEditorProps {
  questionId: string;
  framework: Framework;
  language: Language;
  files: Record<string, string>;
  activeFile: string;
  dependencies: InstalledPackageMap;
  preferences: EditorPreferences;
  snippets: SnippetDefinition[];
  importDiagnosticsByFile: Record<string, Diagnostic[]>;
  eslintDiagnosticsByFile: Record<string, Diagnostic[]>;
  pendingCursorJump: PendingCursorJump | null;
  readOnly?: boolean;
  clipboardPolicy?: ClipboardPolicy;
  onClipboardEvent?: (
    actionType: ClipboardEventRecord['actionType'],
    sourceQuestionId?: string
  ) => void;
  onSelectFile: (filePath: string) => void;
  onUpdateFile: (filePath: string, content: string) => void;
  onTsDiagnosticsChange: (filePath: string, items: Diagnostic[]) => void;
  onJumpToLocation: (filePath: string, line: number, column?: number) => void;
  onSaveShortcut: () => void;
  onFormatShortcut: () => void;
  onOrganizeImportsShortcut: () => void;
  onRunShortcut: () => void;
  getLiveContext: () => {
    framework: Framework;
    language: Language;
    dependencies: InstalledPackageMap;
    files: Record<string, string>;
    snippets: SnippetDefinition[];
    autoImportOnSnippet: boolean;
  };
}

/**
 * Isolated Monaco Editor presentation component.
 * Renders the active question's file tabs and editor document without owning question-switching logic.
 */
export function MonacoCodeEditor({
  questionId,
  framework,
  language,
  files,
  activeFile,
  dependencies,
  preferences,
  snippets,
  importDiagnosticsByFile,
  eslintDiagnosticsByFile,
  pendingCursorJump,
  readOnly = false,
  clipboardPolicy = 'unrestricted',
  onClipboardEvent,
  onSelectFile,
  onUpdateFile,
  onTsDiagnosticsChange,
  onJumpToLocation,
  onSaveShortcut,
  onFormatShortcut,
  onOrganizeImportsShortcut,
  onRunShortcut,
  getLiveContext,
}: MonacoCodeEditorProps) {
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const clipboardManagerRef = useRef(new QuestionClipboardManager());
  const liveCtxRef = useRef(getLiveContext);
  liveCtxRef.current = getLiveContext;

  const handlersRef = useRef({
    onJumpToLocation,
    onTsDiagnosticsChange,
    onSaveShortcut,
    onFormatShortcut,
    onOrganizeImportsShortcut,
    onRunShortcut,
  });
  handlersRef.current = {
    onJumpToLocation,
    onTsDiagnosticsChange,
    onSaveShortcut,
    onFormatShortcut,
    onOrganizeImportsShortcut,
    onRunShortcut,
  };

  const isDark = preferences.theme === 'dark';

  useEffect(() => {
    const dispose = registerCodeBenchProviders({
      getFramework: () => liveCtxRef.current().framework,
      getLanguage: () => liveCtxRef.current().language,
      getDependencies: () => liveCtxRef.current().dependencies,
      getFiles: () => liveCtxRef.current().files,
      getSnippets: () => liveCtxRef.current().snippets,
      getAutoImportOnSnippet: () => liveCtxRef.current().autoImportOnSnippet,
      onJumpToLocation: (filePath, line, column) => {
        handlersRef.current.onJumpToLocation(filePath, line, column);
      },
    });
    return dispose;
  }, []);

  useEffect(() => {
    syncPackageTypings(framework, dependencies);
  }, [framework, dependencies, snippets, language]);

  // Namespace model URIs per questionId via file:///<questionId>/... or clear previous question models cleanly
  useEffect(() => {
    syncWorkspaceModels(files, activeFile);
  }, [questionId, files, activeFile]);

  // Clear internal clipboard buffer on question switch to prevent cross-question paste
  useEffect(() => {
    clipboardManagerRef.current.onQuestionSwitch();
  }, [questionId]);

  useEffect(() => {
    if (!activeFile) return;
    const combined = [
      ...(importDiagnosticsByFile[activeFile] ?? []),
      ...(eslintDiagnosticsByFile[activeFile] ?? []),
    ];
    applyCustomMarkersToModel(activeFile, combined);
  }, [activeFile, importDiagnosticsByFile, eslintDiagnosticsByFile]);

  useEffect(() => {
    if (!pendingCursorJump || !editorRef.current) return;
    if (pendingCursorJump.filePath !== activeFile) return;
    const editor = editorRef.current;
    window.requestAnimationFrame(() => {
      editor.setPosition({
        lineNumber: pendingCursorJump.line,
        column: pendingCursorJump.column,
      });
      editor.revealLineInCenter(pendingCursorJump.line);
      editor.focus();
    });
  }, [pendingCursorJump, activeFile]);

  const handleMount: OnMount = (editor, monacoInstance) => {
    editorRef.current = editor;

    editor.addCommand(monacoInstance.KeyMod.CtrlCmd | monacoInstance.KeyCode.KeyS, () => {
      handlersRef.current.onSaveShortcut();
    });
    editor.addCommand(
      monacoInstance.KeyMod.Shift | monacoInstance.KeyMod.Alt | monacoInstance.KeyCode.KeyF,
      () => {
        handlersRef.current.onFormatShortcut();
      }
    );
    editor.addCommand(
      monacoInstance.KeyMod.Shift | monacoInstance.KeyMod.Alt | monacoInstance.KeyCode.KeyO,
      () => {
        handlersRef.current.onOrganizeImportsShortcut();
      }
    );
    editor.addCommand(monacoInstance.KeyMod.CtrlCmd | monacoInstance.KeyCode.Enter, () => {
      handlersRef.current.onRunShortcut();
    });

    monacoInstance.editor.onDidChangeMarkers((uris: readonly monaco.Uri[]) => {
      const currentFiles = liveCtxRef.current().files;
      for (const uri of uris) {
        const path = uri.path;
        if (currentFiles[path] !== undefined) {
          handlersRef.current.onTsDiagnosticsChange(path, extractTypeScriptMarkersForFile(path));
        }
      }
    });

    if (activeFile) {
      handlersRef.current.onTsDiagnosticsChange(
        activeFile,
        extractTypeScriptMarkersForFile(activeFile)
      );
    }
  };

  const fileList = Object.keys(files).filter((p) => p !== '/package.json');
  const activeContent = files[activeFile] ?? '';
  const activeUri = activeFile ? getModelUriForFile(activeFile).toString() : undefined;

  return (
    <section
      aria-label="Code editor"
      className={`flex-1 min-w-0 flex flex-col overflow-hidden rounded-xl border ${
        isDark ? 'bg-[#1e1e1e] border-[#26272d]' : 'bg-white border-gray-200'
      }`}
    >
      {/* Question file tabs */}
      <div
        role="tablist"
        aria-label="Question files"
        className={`h-9 flex items-center overflow-x-auto border-b select-none shrink-0 ${
          isDark
            ? 'bg-[#17181c] border-[#26272d] text-[#a1a1aa]'
            : 'bg-gray-50 border-gray-200 text-gray-600'
        }`}
      >
        {fileList.map((filePath) => {
          const isActive = filePath === activeFile;
          const label = filePath.replace(/^\//, '');
          return (
            <button
              key={filePath}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectFile(filePath)}
              className={`h-full px-3 flex items-center gap-1.5 text-xs border-r shrink-0 cursor-pointer transition focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500 ${
                isDark ? 'border-[#26272d]' : 'border-gray-200'
              } ${
                isActive
                  ? isDark
                    ? 'bg-[#1e1e1e] text-white font-medium'
                    : 'bg-white text-gray-900 font-medium'
                  : 'opacity-70 hover:opacity-100'
              }`}
            >
              <FileCode2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Monaco Editor Surface */}
      <div
        className="flex-1 min-h-0"
        onCopyCapture={(e) => {
          if (clipboardPolicy !== 'strict-question-scoped') return;
          e.preventDefault();
          e.stopPropagation();
          const editor = editorRef.current;
          const model = editor?.getModel();
          const selection = editor?.getSelection();
          if (!model || !selection || selection.isEmpty()) return;
          const text = model.getValueInRange(selection);
          clipboardManagerRef.current.copy(questionId, text);
          onClipboardEvent?.('internal-copy');
        }}
        onCutCapture={(e) => {
          if (clipboardPolicy !== 'strict-question-scoped') return;
          e.preventDefault();
          e.stopPropagation();
          const editor = editorRef.current;
          const model = editor?.getModel();
          const selection = editor?.getSelection();
          if (!editor || !model || !selection || selection.isEmpty() || readOnly) return;
          const text = model.getValueInRange(selection);
          clipboardManagerRef.current.copy(questionId, text);
          editor.executeEdits('internal-cut', [{ range: selection, text: '' }]);
          onClipboardEvent?.('internal-copy');
        }}
        onPasteCapture={(e) => {
          if (clipboardPolicy !== 'strict-question-scoped') return;
          e.preventDefault();
          e.stopPropagation();
          const editor = editorRef.current;
          const selection = editor?.getSelection();
          if (!editor || !selection || readOnly) return;
          const externalText = e.clipboardData?.getData('text/plain');
          const check = clipboardManagerRef.current.checkPaste(questionId, externalText);
          if (check.allowed) {
            editor.executeEdits('internal-paste', [
              { range: selection, text: check.text, forceMoveMarkers: true },
            ]);
            onClipboardEvent?.('internal-paste');
          } else {
            onClipboardEvent?.(check.actionType, check.sourceQuestionId);
          }
        }}
        onDropCapture={(e) => {
          if (clipboardPolicy !== 'strict-question-scoped') return;
          e.preventDefault();
          e.stopPropagation();
          onClipboardEvent?.('drop-blocked');
        }}
      >
        {activeFile ? (
          <Editor
            path={activeUri}
            defaultLanguage={getMonacoLanguageForFile(activeFile)}
            language={getMonacoLanguageForFile(activeFile)}
            value={activeContent}
            theme={isDark ? 'vs-dark' : 'light'}
            onMount={handleMount}
            onChange={(val) => {
              if (val !== undefined && activeFile) {
                onUpdateFile(activeFile, val);
              }
            }}
            options={{
              readOnly,
              fontSize: preferences.fontSize,
              tabSize: preferences.tabSize,
              wordWrap: preferences.wordWrap,
              minimap: { enabled: preferences.minimap },
              automaticLayout: true,
              scrollBeyondLastLine: false,
              smoothScrolling: true,
              suggestOnTriggerCharacters: true,
              quickSuggestions: { other: true, comments: false, strings: true },
              snippetSuggestions: 'top',
              parameterHints: { enabled: true },
              tabCompletion: 'on',
              formatOnPaste: true,
              bracketPairColorization: { enabled: true },
              lightbulb: { enabled: monaco.editor.ShowLightbulbIconMode.On },
              padding: { top: 10 },
            }}
          />
        ) : (
          <div className="h-full flex items-center justify-center text-xs opacity-60">
            No file selected.
          </div>
        )}
      </div>
    </section>
  );
}
