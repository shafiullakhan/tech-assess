import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const REQUIRED_DOCS = [
  { path: 'README.md', minChars: 500 },
  { path: 'CONTRIBUTING.md', minChars: 200 },
  { path: 'docs/ARCHITECTURE.md', minChars: 400 },
  { path: 'docs/ASSESSMENT_FLOW.md', minChars: 400 },
  { path: 'docs/DECISIONS.md', minChars: 400 },
  { path: 'docs/SECURITY.md', minChars: 400 },
  { path: 'docs/QUESTION_AUTHORING.md', minChars: 400 },
  { path: 'docs/DEPLOYMENT.md', minChars: 400 },
];

const failures = [];

for (const doc of REQUIRED_DOCS) {
  const fullPath = resolve(process.cwd(), doc.path);
  if (!existsSync(fullPath)) {
    failures.push(`Missing required documentation file: ${doc.path}`);
    continue;
  }
  const content = readFileSync(fullPath, 'utf8').trim();
  if (content.length < doc.minChars) {
    failures.push(
      `Documentation file ${doc.path} is too short (${content.length} chars < ${doc.minChars}).`
    );
  }
}

if (failures.length > 0) {
  console.error('Documentation validation failed:');
  for (const msg of failures) {
    console.error(`  - ${msg}`);
  }
  process.exit(1);
}

console.log(`Documentation check passed (${REQUIRED_DOCS.length} files verified).`);
