import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

/**
 * Configurable denylist for repository hygiene checks.
 * Scans tracked files to prevent AI/agent terminology from leaking into source or docs.
 */
const DENYLIST_PATTERNS = [
  /\bartificial intelligence\b/i,
  /\bai[\s_-]?assistant\b/i,
  /\bcoding[\s_-]?agent\b/i,
  /\bautonomous[\s_-]?agent\b/i,
  /\bprompt[\s_-]?engineering\b/i,
  /\bai[\s_-]?generated\b/i,
  /\bai[\s_-]?integration\b/i,
  /\bantigravity\b/i,
  /\bcopilot\b/i,
  /\bchatgpt\b/i,
  /\bopenai\b/i,
  /\banthropic\b/i,
  /\bclaude\b/i,
  /\bgemini\b/i,
  /\bllm\b/i,
];

const IGNORED_FILES = new Set(['scripts/check-hygiene.mjs', 'package-lock.json']);

const trackedOutput = execSync('git ls-files', { encoding: 'utf8' });
const files = trackedOutput
  .split('\n')
  .map((f) => f.trim())
  .filter((f) => f && !IGNORED_FILES.has(f) && existsSync(f));

const matches = [];

for (const file of files) {
  // Skip binary assets if any
  if (/\.(png|jpg|jpeg|gif|ico|woff2?|ttf|eot)$/i.test(file)) continue;

  const content = readFileSync(file, 'utf8');
  const lines = content.split('\n');

  lines.forEach((line, index) => {
    for (const pattern of DENYLIST_PATTERNS) {
      if (pattern.test(line)) {
        matches.push({
          file,
          line: index + 1,
          pattern: pattern.source,
          snippet: line.trim().slice(0, 120),
        });
      }
    }
  });
}

if (matches.length > 0) {
  console.error('Repository hygiene scan found prohibited terminology:');
  for (const m of matches) {
    console.error(`  - ${m.file}:${m.line} [${m.pattern}] -> ${m.snippet}`);
  }
  process.exit(1);
}

console.log(`Repository hygiene scan passed (${files.length} tracked files checked).`);
