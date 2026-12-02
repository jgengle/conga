import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { records } = JSON.parse(readFileSync(new URL('../../renderer/fixtures/records.json', import.meta.url), 'utf8'));

test('all record and account ids are 18 characters', () => {
  for (const r of records) {
    assert.equal(r.id.length, 18, r.id);
    assert.equal(r.account.id.length, 18, r.account.id);
    assert.equal(r.contact.id.length, 18, r.contact.id);
  }
});

test('ids are unique', () => {
  assert.equal(new Set(records.map((r) => r.id)).size, records.length);
});

test('seed-matched fixtures exist with 0, 1 and 40 line items', () => {
  const byName = (n) => records.find((r) => r.opportunity.name === n);
  assert.equal(byName('[DocGen Demo] No line items').lines.length, 0);
  assert.equal(byName('[DocGen Demo] Single line item').lines.length, 1);
  assert.equal(byName('[DocGen Demo] Pagination sample — a long opportunity name for wrapping').lines.length, 40);
});

test('seed account and contact match the starter script', () => {
  assert.equal(records[0].account.name, '[DocGen Demo] Juniper & Finch Supply');
  assert.equal(records[0].contact.name, 'Casey O’Flynn');
});

test('edge-case fixtures cover special characters, denial, failure simulation and missing data', () => {
  assert.ok(records.some((r) => /[<>&"'Ñé]/.test(r.opportunity.name)));
  assert.ok(records.some((r) => r.access === 'denied'));
  assert.ok(records.some((r) => (r.simulate?.fileServiceFailures ?? 0) > 0));
  assert.ok(records.some((r) => r.opportunity.closeDate === null));
  assert.ok(records.some((r) => r.showDiscountSection === true));
  assert.ok(records.some((r) => r.showDiscountSection === false));
});

test('all fixtures are marked synthetic', () => {
  const raw = readFileSync(new URL('../../renderer/fixtures/records.json', import.meta.url), 'utf8');
  assert.match(raw, /Synthetic fixtures only/);
  for (const r of records) assert.match(r.contact.email, /\.invalid$/);
});
