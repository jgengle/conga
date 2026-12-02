// CLI: node renderer/src/cli.mjs <recordIndexOr18CharId> <templateId> [outDir]
// Writes a real PDF for a synthetic fixture. Used by the PDF checks and the demo script.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateDocument } from './generate.mjs';
import { closeRenderer } from './render.mjs';
import { defaultTemplate } from './templates.mjs';
import { DocGenError } from './contract.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const FIXTURES = join(here, '..', 'fixtures', 'records.json');

const [, , recordArg = '1', templateArg, outArg] = process.argv;
const { records } = JSON.parse(readFileSync(FIXTURES, 'utf8'));
const byIndex = /^\d+$/.test(recordArg) ? records[Number(recordArg) - 1] : records.find((r) => r.id === recordArg);
if (!byIndex) {
  console.error(`No fixture for "${recordArg}" (use 1-${records.length} or a fixture id)`);
  process.exit(2);
}
const templateId = templateArg ?? defaultTemplate().id;
const outDir = outArg ?? join(here, '..', '..', 'output', 'pdfs');
mkdirSync(outDir, { recursive: true });

try {
  const doc = await generateDocument({
    record: byIndex,
    templateId,
    generatedDate: '2027-01-15',
    requestId: `cli-${Date.now()}`,
  });
  const path = join(outDir, doc.filename);
  writeFileSync(path, doc.bytes);
  console.log(JSON.stringify({ path, pages: doc.pageCount, lines: doc.lineCount, template: `${templateId}@${doc.templateVersion}` }));
} catch (err) {
  if (err instanceof DocGenError) {
    console.error(`${err.code}: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
} finally {
  await closeRenderer();
}
