// PDF checks on real renders of synthetic fixtures.
// Checks: valid PDF, page count, exact totals from an independent calculation, repeated table headers,
// special characters preserved, no template leakage (undefined/NaN/{{), and a layout text baseline.
// Usage: node scripts/check-pdf.mjs            (compare against baseline)
//        node scripts/check-pdf.mjs --update   (rewrite baseline after an accepted layout change)
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateDocument } from '../renderer/src/generate.mjs';
import { closeRenderer } from '../renderer/src/render.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASELINE = join(ROOT, 'tests', 'pdf', 'baseline');
const OUT = join(ROOT, 'output', 'pdf-checks');
const update = process.argv.includes('--update');
const { records } = JSON.parse(readFileSync(join(ROOT, 'renderer', 'fixtures', 'records.json'), 'utf8'));

// Independent expected totals, computed here from raw fixture values, not from merge.mjs.
function expectedTotals(lines) {
  let gross = 0;
  let discount = 0;
  for (const l of lines) {
    const g = Math.round(l.quantity * Math.round(l.unitPrice * 100));
    gross += g;
    discount += Math.round((g * l.discountPct) / 100);
  }
  return { gross, discount, total: gross - discount };
}
const money = (cents) => `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const CASES = [
  { index: 2, template: 'proposal-standard', name: 'single-line' },
  { index: 1, template: 'proposal-standard', name: 'zero-lines' },
  { index: 3, template: 'proposal-standard', name: 'forty-lines' },
  { index: 4, template: 'proposal-standard', name: 'special-characters' },
  { index: 5, template: 'proposal-standard', name: 'long-names' },
  { index: 8, template: 'proposal-standard', name: 'discounts-off' },
  { index: 3, template: 'proposal-summary', name: 'summary-forty-lines' },
];

const failures = [];
const fail = (name, msg) => failures.push(`[${name}] ${msg}`);
const pdftotext = (path, page) =>
  execFileSync('pdftotext', ['-layout', ...(page ? ['-f', String(page), '-l', String(page)] : []), path, '-'], { encoding: 'utf8' });
const pdfPages = (path) => Number(/Pages:\s+(\d+)/.exec(execFileSync('pdfinfo', [path], { encoding: 'utf8' }))[1]);

mkdirSync(OUT, { recursive: true });
mkdirSync(BASELINE, { recursive: true });

for (const c of CASES) {
  // c.index is 1-based, matching the CLI and the fixture order.
  const record = records[c.index - 1];
  const doc = await generateDocument({ record, templateId: c.template, generatedDate: '2027-01-15', requestId: `check-${c.name}` });
  const path = join(OUT, `${c.name}.pdf`);
  writeFileSync(path, doc.bytes);

  if (doc.bytes.subarray(0, 5).toString('latin1') !== '%PDF-') fail(c.name, 'not a PDF');
  const pages = pdfPages(path);
  if (pages !== doc.pageCount) fail(c.name, `pdfinfo pages ${pages} != renderer count ${doc.pageCount}`);

  const text = pdftotext(path);
  for (const bad of ['undefined', 'NaN', '{{', '}}', '[object']) {
    if (text.includes(bad)) fail(c.name, `template leakage: "${bad}" appears in output`);
  }

  if (c.template === 'proposal-standard') {
    const t = expectedTotals(record.lines);
    const expectedLines = [`Subtotal`, money(t.gross), `Total`, money(t.total)];
    for (const token of expectedLines) {
      if (!text.includes(token)) fail(c.name, `missing expected token "${token}"`);
    }
    if (!text.includes(money(t.total))) fail(c.name, `total ${money(t.total)} not found`);
    // Repeated header on every page of a multi-page table.
    if (pages > 1) {
      for (let p = 1; p <= pages; p += 1) {
        if (!pdftotext(path, p).includes('Product code')) fail(c.name, `table header missing on page ${p}`);
      }
    }
    if (c.index === 4) {
      if (!text.includes('O’Flynn')) fail(c.name, 'curly apostrophe contact name not preserved');
      if (!text.toUpperCase().includes('CAFÉ')) fail(c.name, 'accented description not preserved');
      if (!text.includes('<Ltd>')) fail(c.name, 'angle brackets in account/opportunity name not preserved');
    }
  } else {
    const t = expectedTotals(record.lines);
    if (!text.includes(money(t.total))) fail(c.name, `summary total ${money(t.total)} not found`);
    if (text.includes('Product code')) fail(c.name, 'summary template must not contain a line table');
  }

  const baselinePath = join(BASELINE, `${c.name}.txt`);
  const layoutText = pdftotext(path);
  if (update || !existsSync(baselinePath)) {
    writeFileSync(baselinePath, layoutText);
    console.log(`baseline ${update ? 'updated' : 'created'}: tests/pdf/baseline/${c.name}.txt`);
  } else if (readFileSync(baselinePath, 'utf8') !== layoutText) {
    fail(c.name, 'layout text differs from baseline (run with --update only if the change is accepted)');
  }
  console.log(`${c.name}: ${pages} page(s), total ${money(expectedTotals(record.lines).total)}`);
}

await closeRenderer();

if (failures.length) {
  console.error(`\nPDF checks FAILED:\n${failures.join('\n')}`);
  process.exit(1);
}
console.log(`\nPDF checks passed (${CASES.length} renders). Outputs: ${OUT}`);
