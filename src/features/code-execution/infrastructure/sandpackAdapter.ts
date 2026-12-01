import { Framework, InstalledPackageMap } from '../../../core/types/common';
import { ExecutionErrorCategory, ExecutionErrorInfo } from '../domain/executionTypes';

/**
 * Translates React Native imports to react-native-web for browser execution in Sandpack,
 * while keeping the candidate's source code unmodified in the editor.
 */
export function prepareSandpackFiles(
  files: Record<string, string>,
  framework: Framework
): Record<string, string> {
  const mapped: Record<string, string> = {};
  for (const [path, content] of Object.entries(files)) {
    if (/\.test\.(tsx?|jsx?)$/.test(path)) continue;
    if (framework === 'react-native' && /\.(tsx?|jsx?)$/.test(path)) {
      mapped[path] = content.replace(/(from\s+['"])react-native(['"])/g, '$1react-native-web$2');
    } else {
      mapped[path] = content;
    }
  }
  return mapped;
}

/**
 * Resolves browser-compatible Sandpack dependencies for the active question environment.
 */
export function prepareSandpackDependencies(
  dependencies: InstalledPackageMap,
  framework: Framework
): Record<string, string> {
  const out: Record<string, string> = {
    react: dependencies.react || '18.3.1',
    'react-dom': dependencies['react-dom'] || '18.3.1',
  };

  if (framework === 'react-native') {
    out['react-native-web'] = dependencies['react-native-web'] || '0.19.13';
  }

  for (const [name, version] of Object.entries(dependencies)) {
    if (name === 'typescript' || name === 'prettier') continue;
    out[name] = version;
  }
  return out;
}

/**
 * Categorizes Sandpack bundler/runtime error messages into clear execution error categories.
 */
export function categorizeExecutionError(message: string): ExecutionErrorInfo {
  const lower = message.toLowerCase();
  let category: ExecutionErrorCategory = 'runtime';

  if (
    lower.includes('could not find module') ||
    lower.includes('dependency') ||
    lower.includes('cannot find package')
  ) {
    category = 'dependency';
  } else if (
    lower.includes('syntaxerror') ||
    lower.includes('unexpected token') ||
    lower.includes('compile')
  ) {
    category = 'compilation';
  } else if (lower.includes('timeout') || lower.includes('timed out')) {
    category = 'timeout';
  }

  return {
    category,
    message,
  };
}
