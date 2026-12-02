import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mergeDocument, buildContext } from '../../renderer/src/merge.mjs';
import { buildFilename } from '../../renderer/src/filename.mjs';
import { validateGenerateRequest, DocGenError, ERROR } from '../../renderer/src/contract.mjs';
import { formatDate, formatMoney, escapeHtml } from '../../renderer/src/format.mjs';
import { loadRegistry } from '../../renderer/src/templates.mjs';

const { records } = JSON.parse(readFileSync(new URL('../../renderer/fixtures/records.json', import.meta.url), 'utf8'));
const byLines = (n) => records.find((r) => r.lines.length === n);
const std = loadRegistry().templates.find((t) => t.id === 'proposal-standard');
const sum = loadRegistry().templates.find((t) => t.id === 'proposal-summary');
const merge = (template, record, source = template.source) => mergeDocument({ template, source, record, generatedDate: '2027-01-15' });
const minimal = (overrides = {}) => ({
  id: '006SYN000000099AAA',
  currencyIsoCode: 'USD',
  opportunity: { name: 'Test', stageName: 'S', closeDate: '2027-03-31', ownerName: 'O' },
  account: { name: 'A' },
  contact: { name: 'C' },
  lines: [],
  showDiscountSection: false,
  ...overrides,
});

test('money is integer cents and totals are exact (40 lines)', () => {
  const ctx = buildContext(byLines(40), { generatedDate: '2027-01-15' });
  const expected = byLines(40).lines.reduce((sum, l) => {
    const gross = Math.round(l.quantity * Math.round(l.unitPrice * 100));
    return sum + gross - Math.round((gross * l.discountPct) / 100);
  }, 0);
  assert.equal(ctx.totalCents, expected);
  assert.equal(expected, 7583400);
  assert.equal(ctx.lineCount, 40);
});

test('lines are ordered by sortOrder then product name', () => {
  const rec = minimal({
    lines: [
      { sortOrder: 2, productName: 'B', unitPrice: 1, quantity: 1 },
      { sortOrder: 1, productName: 'Z', unitPrice: 1, quantity: 1 },
      { sortOrder: 1, productName: 'A', unitPrice: 1, quantity: 1 },
    ],
  });
  const names = buildContext(rec).lines.map((l) => l.productName);
  assert.deepEqual(names, ['A', 'Z', 'B']);
});

test('empty dataset renders the inverted section and no rows', () => {
  const html = merge(std, byLines(0));
  assert.match(html, /No line items on this opportunity\./);
  assert.doesNotMatch(html, /Sample line 1/);
});

test('single line renders once with formatted money', () => {
  const html = merge(std, byLines(1));
  assert.equal((html.match(/Sample line 1/g) ?? []).length, 1);
  assert.match(html, /\$22\.05/);
});

test('blank optional values render as empty text, not an error', () => {
  const rec = minimal({ account: { name: 'A', billingStreet: null } });
  const html = merge(std, rec);
  assert.match(html, /<div><div class="label">Customer<\/div>A<br><br>/);
});

test('missing required field throws MISSING_REQUIRED before rendering', () => {
  const rec = minimal({ opportunity: { name: 'X', closeDate: null } });
  assert.throws(
    () => merge(std, rec),
    (err) => err instanceof DocGenError && err.code === ERROR.MISSING_REQUIRED && err.details.missing.includes('opportunity.closeDate'),
  );
});

test('unknown merge field is an error, never silently dropped', () => {
  const src = '<p>{{ opportunity.doesNotExist }}</p>';
  assert.throws(() => merge(std, minimal(), src), (err) => err.code === ERROR.UNSUPPORTED_TOKEN);
});

test('unknown filter is an error', () => {
  assert.throws(() => merge(std, minimal(), '<p>{{ totalCents | shout }}</p>'), (err) => err.code === ERROR.UNSUPPORTED_TOKEN);
});

test('malformed or unsupported tag syntax is an error', () => {
  assert.throws(() => merge(std, minimal(), '<p>{{{ account.name }}}</p>'), (err) => err.code === ERROR.UNSUPPORTED_TOKEN);
  assert.throws(() => merge(std, minimal(), '<p>{{> partial}}</p>'), (err) => err.code === ERROR.UNSUPPORTED_TOKEN);
});

test('unclosed section is an error', () => {
  assert.throws(() => merge(std, minimal(), '{{#lines}}x'), (err) => err.code === ERROR.UNSUPPORTED_TOKEN);
});

test('values are HTML-escaped and merged text is not re-parsed as syntax', () => {
  const rec = minimal({ account: { name: '{{ contact.name }} <b>x</b> & "q" \'s\'' } });
  const html = merge(std, rec, '<p>{{ account.name }}</p>');
  assert.equal(html, '<p>{{ contact.name }} &lt;b&gt;x&lt;/b&gt; &amp; &quot;q&quot; &#39;s&#39;</p>');
});

test('conditional section toggles with the record flag', () => {
  const src = '[{{#showDiscountSection}}DISCOUNT{{/showDiscountSection}}]';
  assert.equal(merge(std, minimal({ showDiscountSection: true }), src), '[DISCOUNT]');
  assert.equal(merge(std, minimal({ showDiscountSection: false }), src), '[]');
});

test('nested sections resolve inner scope then root', () => {
  const rec = minimal({
    lines: [{ productName: 'P1', quantity: 2, unitPrice: 1, discountPct: 0 }],
  });
  const src = '{{#lines}}{{ productName }}/{{ opportunity.name }}{{#hasLines}}!{{/hasLines}}{{/lines}}';
  assert.equal(merge(std, rec, src), 'P1/Test!');
});

test('percent, number and date filters', () => {
  assert.equal(formatMoney(2450), '$24.50');
  assert.equal(formatMoney(195050), '$1,950.50');
  assert.equal(formatDate('2027-03-31'), 'Mar 31, 2027');
  assert.equal(formatDate('2027-01-01'), 'Jan 1, 2027');
  assert.equal(merge(std, minimal(), '{{ opportunity.name | text }}'), 'Test');
});

test('escapeHtml covers the five characters', () => {
  assert.equal(escapeHtml(`<&>"'`), '&lt;&amp;&gt;&quot;&#39;');
});

test('filename rule: sanitised name, template id, yyyymmdd', () => {
  assert.equal(
    buildFilename({ opportunityName: 'O’Brien & Sons <Ltd> "Pilot" Café Ñandú', templateId: 'proposal-standard', generatedDate: '2027-01-15' }),
    'OBrien_Sons_Ltd_Pilot_Cafe_Nandu_proposal-standard_20270115.pdf',
  );
  assert.equal(buildFilename({ opportunityName: '', templateId: 'x', generatedDate: '' }), 'Document_x.pdf');
  assert.equal(buildFilename({ opportunityName: 'a'.repeat(200), templateId: 'x', generatedDate: '2027-01-01' }).length, 60 + 1 + 1 + 1 + 8 + 4);
});

test('summary template merges without a line table', () => {
  const html = merge(sum, byLines(40));
  assert.match(html, /40 line item\(s\)/);
  assert.doesNotMatch(html, /<table/);
});

test('request validation rejects malformed input', () => {
  assert.equal(validateGenerateRequest({ recordId: '006SYN000000001AAA', templateId: 'proposal-standard' }), true);
  for (const bad of [
    { recordId: 'short', templateId: 'proposal-standard' },
    { recordId: '006SYN000000001AAA', templateId: 'Bad Template!' },
    { recordId: '006SYN000000001AAA', templateId: 'proposal-standard', generatedDate: '01/15/2027' },
    { recordId: '006SYN000000001AAA', templateId: 'proposal-standard', requestId: 'x' },
  ]) {
    assert.throws(() => validateGenerateRequest(bad), (err) => err.code === ERROR.BAD_REQUEST);
  }
});

test('registry has exactly one default template', () => {
  assert.equal(loadRegistry().templates.filter((t) => t.isDefault).length, 1);
  assert.equal(loadRegistry().templates.find((t) => t.isDefault).id, 'proposal-standard');
});
