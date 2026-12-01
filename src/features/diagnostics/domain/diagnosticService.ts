import { Diagnostic, Framework, InstalledPackageMap } from '../../../core/types/common';
import { analyzeImportDiagnostics } from '../infrastructure/astImportAnalyzer';
import { runEslintOnFile } from '../infrastructure/browserEslintRunner';

/**
 * Runs static import and ESLint checks across all code files in a question session.
 */
export function analyzeQuestionFiles(
  files: Record<string, string>,
  framework: Framework,
  dependencies: InstalledPackageMap,
  eslintEnabled: boolean
): {
  importByFile: Record<string, Diagnostic[]>;
  eslintByFile: Record<string, Diagnostic[]>;
  combined: Diagnostic[];
} {
  const importByFile: Record<string, Diagnostic[]> = {};
  const eslintByFile: Record<string, Diagnostic[]> = {};
  const combined: Diagnostic[] = [];

  for (const [filePath, content] of Object.entries(files)) {
    if (!/\.(tsx?|jsx?)$/.test(filePath)) continue;

    const imports = analyzeImportDiagnostics(content, filePath, framework, dependencies, files);
    const eslint = eslintEnabled ? runEslintOnFile(content, filePath) : [];

    importByFile[filePath] = imports;
    eslintByFile[filePath] = eslint;
    combined.push(...imports, ...eslint);
  }

  return { importByFile, eslintByFile, combined };
}
