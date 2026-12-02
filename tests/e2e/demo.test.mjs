// End-to-end checks against the local demo server and a real Chromium browser.
// Label: LOCAL ADAPTER. These prove the demo flow and contract behaviour. They do not prove Salesforce behaviour.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { chromium } from 'playwright';
import { createApp } from '../../server/server.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const { records } = JSON.parse(readFileSync(join(ROOT, 'renderer', 'fixtures', 'records.json'), 'utf8'));
const ID = {
  zero: records[0].id,
  one: records[1].id,
  forty: records[2].id,
  special: records[3].id,
  denied: records[5].id,
  fileFail: records[6].id,
  missingDate: records[8].id,
};

let server;
let base;
let browser;
let outputDir;
const savedFiles = (recordId) => {
  const dir = join(outputDir, 'saved', recordId);
  return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.pdf')) : [];
};

async function api(path, body) {
  const res = await fetch(`${base}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

before(async () => {
  outputDir = mkdtempSync(join(tmpdir(), 'docgen-e2e-'));
  server = createApp({ outputDir });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  await new Promise((resolve) => server?.close(resolve));
  rmSync(outputDir, { recursive: true, force: true });
});

async function openRecord(page, id) {
  await page.goto(`${base}/?record=${id}`);
  await page.locator('[data-testid="record-name"], [data-testid="record-error"]').first().waitFor();
}

test('default template is preselected and the full click path produces a real PDF', async () => {
  const page = await browser.newPage();
  const generateRequests = [];
  page.on('request', (r) => r.url().endsWith('/api/generate') && generateRequests.push(r));
  await openRecord(page, ID.one);

  const checked = await page.locator('input[name="template"]:checked').getAttribute('data-template-id');
  assert.equal(checked, 'proposal-standard');
  assert.equal(await page.getByTestId('save-open').count(), 0, 'no save before a preview exists');

  await page.getByTestId('generate').dblclick();
  await page.getByTestId('preview').waitFor();
  assert.equal(generateRequests.length, 1, 'double-click must send one generate request');
  assert.match(await page.getByTestId('preview-meta').textContent(), /1 page\(s\) · 1 line item\(s\) · template v1\.0\.0/);

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download').click()]);
  const pdfPath = join(outputDir, 'downloaded.pdf');
  await download.saveAs(pdfPath);
  const head = readFileSync(pdfPath).subarray(0, 5).toString('latin1');
  assert.equal(head, '%PDF-');
  assert.match(download.suggestedFilename(), /^DocGen_Demo_Single_line_item_proposal-standard_\d{8}\.pdf$/);

  // Save is explicit: no file exists until the dialog is confirmed.
  assert.equal(savedFiles(ID.one).length, 0);
  await page.getByTestId('save-open').click();
  assert.equal(await page.locator('dialog[open]').count(), 1);
  await page.getByTestId('save-cancel').click();
  assert.equal(savedFiles(ID.one).length, 0, 'cancel must not save');

  await page.getByTestId('save-open').click();
  await page.getByTestId('save-confirm').click();
  await page.getByTestId('save-success').waitFor();
  assert.equal(await page.getByTestId('save-open').isDisabled(), true);
  assert.equal(savedFiles(ID.one).length, 1);

  await page.close();
});

test('the variant template generates a one-page summary', async () => {
  const page = await browser.newPage();
  await openRecord(page, ID.one);
  await page.locator('input[value="proposal-summary"]').check();
  await page.getByTestId('generate').click();
  await page.getByTestId('preview').waitFor();
  assert.match(await page.getByTestId('preview-meta').textContent(), /1 page\(s\).*template v1\.0\.0/);
  await page.close();
});

test('a 40-line opportunity paginates into several pages', async () => {
  const page = await browser.newPage();
  await openRecord(page, ID.forty);
  await page.getByTestId('generate').click();
  await page.getByTestId('preview').waitFor();
  const meta = await page.getByTestId('preview-meta').textContent();
  assert.match(meta, /40 line item\(s\)/);
  const pages = Number(meta.match(/(\d+) page\(s\)/)[1]);
  assert.ok(pages >= 2, `expected multiple pages, got ${pages}`);
  await page.close();
});

test('changing the template after a preview clears it and asks for a new preview', async () => {
  const page = await browser.newPage();
  await openRecord(page, ID.one);
  await page.getByTestId('generate').click();
  await page.getByTestId('preview').waitFor();
  await page.locator('input[value="proposal-summary"]').check();
  await page.getByTestId('notice').waitFor();
  assert.match(await page.getByTestId('notice').textContent(), /Generate a new preview/);
  assert.equal(await page.getByTestId('preview').count(), 0);
  assert.equal(await page.getByTestId('save-open').count(), 0);
  await page.close();
});

test('a failed save is visible, retryable, and the retry saves exactly once', async () => {
  const page = await browser.newPage();
  await openRecord(page, ID.fileFail);
  await page.getByTestId('generate').click();
  await page.getByTestId('preview').waitFor();

  await page.getByTestId('save-open').click();
  await page.getByTestId('save-confirm').click();
  await page.getByTestId('save-error').waitFor();
  assert.equal(await page.getByTestId('save-retry').count(), 1, 'file-service failure must be retryable');
  assert.equal(savedFiles(ID.fileFail).length, 0, 'failed attempt wrote nothing');

  // Fixture fails twice in total: the first attempt and one retry fail, the next retry succeeds.
  await page.getByTestId('save-retry').click();
  await page.getByTestId('save-error').waitFor();
  await page.getByTestId('save-retry').click();
  await page.getByTestId('save-success').waitFor();
  assert.equal(savedFiles(ID.fileFail).length, 1, 'retries must not create duplicate files');
  await page.close();
});

test('a restricted record shows an access message and no generation controls', async () => {
  const page = await browser.newPage();
  await openRecord(page, ID.denied);
  await page.getByTestId('record-error').waitFor();
  assert.match(await page.getByTestId('record-error').textContent(), /don't have access/);
  assert.equal(await page.getByTestId('generate').count(), 0);
  await page.close();
});

test('a missing required field shows a generation error and no preview', async () => {
  const page = await browser.newPage();
  await openRecord(page, ID.missingDate);
  await page.getByTestId('generate').click();
  await page.getByTestId('generate-error').waitFor();
  assert.match(await page.getByTestId('generate-error').textContent(), /Missing required fields: opportunity\.closeDate/);
  assert.equal(await page.getByTestId('preview').count(), 0);
  await page.close();
});

test('the zero-line fixture renders the empty-state row', async () => {
  const page = await browser.newPage();
  await openRecord(page, ID.zero);
  await page.getByTestId('generate').click();
  await page.getByTestId('preview').waitFor();
  assert.match(await page.getByTestId('preview-meta').textContent(), /0 line item\(s\)/);
  await page.close();
});

test('repeated save with the same requestId replays and creates no second file', async () => {
  const requestId = `replay-${Date.now()}`;
  const body = { recordId: ID.one, templateId: 'proposal-standard', requestId, generatedDate: '2027-01-15' };
  const first = await api('/api/save', body);
  const second = await api('/api/save', body);
  assert.equal(first.status, 200);
  assert.equal(first.body.replay, false);
  assert.equal(second.body.replay, true);
  assert.equal(second.body.contentDocumentId, first.body.contentDocumentId);
  assert.equal(savedFiles(ID.one).filter((f) => f === first.body.filename).length, 1);
});

test('concurrent duplicate saves return one result and write one file', async () => {
  const requestId = `concurrent-${Date.now()}`;
  const body = { recordId: ID.special, templateId: 'proposal-standard', requestId, generatedDate: '2027-01-15' };
  const results = await Promise.all(Array.from({ length: 5 }, () => api('/api/save', body)));
  const ids = new Set(results.map((r) => r.body.contentDocumentId));
  assert.equal(results.every((r) => r.status === 200), true);
  assert.equal(ids.size, 1, 'all concurrent attempts must resolve to one file');
  assert.equal(savedFiles(ID.special).length, 1);
});

test('requestId reused for a different record is refused', async () => {
  const requestId = `conflict-${Date.now()}`;
  await api('/api/save', { recordId: ID.one, templateId: 'proposal-standard', requestId, generatedDate: '2027-01-15' });
  const r = await api('/api/save', { recordId: ID.zero, templateId: 'proposal-standard', requestId, generatedDate: '2027-01-15' });
  assert.equal(r.status, 400);
  assert.equal(r.body.error.code, 'BAD_REQUEST');
});

test('API error codes and HTTP statuses follow the contract', async () => {
  assert.equal((await api('/api/generate', { recordId: 'bad', templateId: 'proposal-standard' })).status, 400);
  assert.equal((await api('/api/generate', { recordId: ID.one, templateId: 'nope-template' })).body.error.code, 'TEMPLATE_UNKNOWN');
  const missing = await api('/api/generate', { recordId: '006SYN000000999AAA', templateId: 'proposal-standard' });
  assert.equal(missing.status, 404);
  assert.equal(missing.body.error.code, 'RECORD_NOT_FOUND');
  const denied = await api('/api/generate', { recordId: ID.denied, templateId: 'proposal-standard' });
  assert.equal(denied.status, 403);
  assert.equal(denied.body.error.code, 'ACCESS_DENIED');
  const missingField = await api('/api/generate', { recordId: ID.missingDate, templateId: 'proposal-standard' });
  assert.equal(missingField.status, 422);
  assert.equal(missingField.body.error.code, 'MISSING_REQUIRED');
});

test('generate writes nothing to the saved folder', async () => {
  const before = savedFiles(ID.forty).length;
  const r = await api('/api/generate', { recordId: ID.forty, templateId: 'proposal-standard', generatedDate: '2027-01-15' });
  assert.equal(r.status, 200);
  assert.equal(savedFiles(ID.forty).length, before);
});

test('mobile viewport has no horizontal page scroll', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await openRecord(page, ID.forty);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 0, `horizontal overflow of ${overflow}px`);
  await context.close();
});

test('the preview iframe has an accessible title and the dialog is labelled', async () => {
  const page = await browser.newPage();
  await openRecord(page, ID.one);
  await page.getByTestId('generate').click();
  await page.getByTestId('preview').waitFor();
  assert.match(await page.getByTestId('preview').getAttribute('title'), /^Preview of .+\.pdf$/);
  await page.getByTestId('save-open').click();
  assert.equal(await page.locator('dialog[aria-labelledby="confirm-title"]').count(), 1);
  await page.getByTestId('save-cancel').click();
  await page.close();
});
