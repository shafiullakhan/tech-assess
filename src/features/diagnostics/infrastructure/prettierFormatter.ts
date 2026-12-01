import * as prettier from 'prettier/standalone';
import pluginBabel from 'prettier/plugins/babel';
import pluginEstree from 'prettier/plugins/estree';
import pluginTypeScript from 'prettier/plugins/typescript';
import pluginPostcss from 'prettier/plugins/postcss';
import pluginHtml from 'prettier/plugins/html';

function getPrettierParser(filePath: string): string | null {
  if (filePath.endsWith('.ts') || filePath.endsWith('.tsx')) return 'typescript';
  if (filePath.endsWith('.js') || filePath.endsWith('.jsx')) return 'babel';
  if (filePath.endsWith('.json')) return 'json';
  if (filePath.endsWith('.css')) return 'css';
  if (filePath.endsWith('.html')) return 'html';
  return null;
}

export async function formatCodeWithPrettier(
  code: string,
  filePath: string,
  tabWidth = 2
): Promise<{ formatted: string; changed: boolean; error?: string }> {
  const parser = getPrettierParser(filePath);
  if (!parser) {
    return { formatted: code, changed: false };
  }

  try {
    const formatted = await prettier.format(code, {
      parser,
      plugins: [pluginBabel, pluginEstree, pluginTypeScript, pluginPostcss, pluginHtml],
      tabWidth,
      semi: true,
      singleQuote: true,
      trailingComma: 'es5',
      printWidth: 100,
    });

    return {
      formatted,
      changed: formatted !== code,
    };
  } catch (err) {
    return {
      formatted: code,
      changed: false,
      error: err instanceof Error ? err.message : 'Prettier formatting error',
    };
  }
}
