/**
 * Core shared types across CodeBench features.
 */

export type Framework = 'react' | 'react-native';
export type Language = 'javascript' | 'typescript';

export type DiagnosticSeverity = 'error' | 'warning' | 'info';
export type DiagnosticSource = 'typescript' | 'eslint' | 'import' | 'runtime';

export interface DiagnosticQuickFix {
  title: string;
  symbol?: string;
  module?: string;
  defaultImport?: string;
}

export interface Diagnostic {
  id: string;
  filePath: string;
  line: number;
  column: number;
  endLine: number;
  endColumn: number;
  message: string;
  severity: DiagnosticSeverity;
  source: DiagnosticSource;
  code?: string;
  quickFix?: DiagnosticQuickFix;
}

export interface TestResult {
  id: string;
  filePath: string;
  suite: string;
  name: string;
  status: 'passed' | 'failed';
  durationMs: number;
  error?: string;
}

export interface ConsoleEntry {
  id: string;
  level: 'log' | 'warn' | 'error' | 'info';
  message: string;
  timestamp: number;
}

export type InstalledPackageMap = Record<string, string>;

export interface EditorPreferences {
  theme: 'dark' | 'light';
  fontSize: number;
  tabSize: number;
  wordWrap: 'on' | 'off';
  minimap: boolean;
  autoFormatOnSave: boolean;
  autoImportOnSnippet: boolean;
  eslintEnabled: boolean;
}

export type SnippetCategory =
  | 'Hooks'
  | 'Components'
  | 'Lists'
  | 'Networking'
  | 'Pagination'
  | 'TypeScript'
  | 'State Management'
  | 'Error Handling'
  | 'Utilities'
  | 'Custom';

export interface ImportRequirement {
  module: string;
  named?: string[];
  defaultImport?: string;
  namespaceImport?: string;
  typeOnly?: boolean;
  frameworkModules?: Partial<Record<Framework, string>>;
}

export interface SnippetVariant {
  id: string;
  label: string;
  description: string;
  body: string;
  requiredImports?: ImportRequirement[];
}

export interface SnippetDefinition {
  id: string;
  trigger: string;
  title: string;
  description: string;
  category: SnippetCategory;
  frameworks: Framework[];
  languages: Language[];
  body: string;
  requiredImports: ImportRequirement[];
  variants?: SnippetVariant[];
  isCustom?: boolean;
}
