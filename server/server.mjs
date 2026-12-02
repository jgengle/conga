// Local demo server. Implements contract v1 over HTTP for the browser demo and the e2e tests.
// Stands in for the Apex service layer; the Salesforce adapter must behave the same way.
// Run: npm run serve   (PORT=8080 by default)
import { createServer } from 'node:http';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { DocGenError, ERROR, validateGenerateRequest, validateRequestId, CONTRACT_VERSION } from '../renderer/src/contract.mjs';
import { generateDocument } from '../renderer/src/generate.mjs';
import { listTemplates, getTemplate, defaultTemplate } from '../renderer/src/templates.mjs';
import { closeRenderer } from '../renderer/src/render.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, '..');
const WEB = join(ROOT, 'web');
const FIXTURES = join(ROOT, 'renderer', 'fixtures', 'records.json');

const HTTP_STATUS = {
  BAD_REQUEST: 400,
  TEMPLATE_UNKNOWN: 400,
  RECORD_NOT_FOUND: 404,
  ACCESS_DENIED: 403,
  MISSING_REQUIRED: 422,
  UNSUPPORTED_TOKEN: 422,
  RENDER_FAILED: 503,
  FILE_SERVICE_FAILED: 503,
};

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json' };

export function createApp({ outputDir = join(ROOT, 'output', 'demo'), fixturesPath = FIXTURES } = {}) {
  const records = new Map(JSON.parse(readFileSync(fixturesPath, 'utf8')).records.map((r) => [r.id, r]));
  const savedDir = join(outputDir, 'saved');
  const logPath = join(outputDir, 'logs', 'docgen.jsonl');
  const ledgerPath = join(savedDir, 'ledger.json');
  mkdirSync(savedDir, { recursive: true });
  mkdirSync(dirname(logPath), { recursive: true });
  const ledger = existsSync(ledgerPath) ? JSON.parse(readFileSync(ledgerPath, 'utf8')) : {};
  const failuresLeft = new Map(); // recordId -> remaining simulated file-service failures
  const inFlight = new Map(); // requestId -> Promise, serialises duplicate concurrent saves

  // Structured diagnostics: record id, template version, request id, outcome. No merged content.
  function log(entry) {
    appendFileSync(logPath, `${JSON.stringify({ ts: new Date().toISOString(), ...entry })}\n`);
  }

  function loadRecord(recordId) {
    const record = records.get(recordId);
    if (!record) throw new DocGenError(ERROR.RECORD_NOT_FOUND, 'Record not found');
    if (record.access === 'denied') {
      throw new DocGenError(ERROR.ACCESS_DENIED, "You don't have access to generate documents for this record.");
    }
    return record;
  }

  async function handleGenerate(body) {
    validateGenerateRequest(body);
    const requestId = body.requestId ?? randomUUID();
    const generatedDate = body.generatedDate ?? new Date().toISOString().slice(0, 10);
    const base = { event: 'generate', recordId: body.recordId, templateId: body.templateId, requestId };
    try {
      const record = loadRecord(body.recordId);
      const doc = await generateDocument({ record, templateId: body.templateId, generatedDate, requestId });
      log({ ...base, templateVersion: doc.templateVersion, outcome: 'ok', pages: doc.pageCount, lines: doc.lineCount });
      return {
        requestId,
        generatedDate,
        filename: doc.filename,
        templateVersion: doc.templateVersion,
        pageCount: doc.pageCount,
        lineCount: doc.lineCount,
        pdfBase64: doc.bytes.toString('base64'),
      };
    } catch (err) {
      log({ ...base, outcome: 'error', code: err.code ?? 'INTERNAL' });
      throw err;
    }
  }

  // Save regenerates from the record and template (no client-supplied bytes), then writes once per requestId.
  async function handleSave(body) {
    validateGenerateRequest(body);
    validateRequestId(body.requestId);
    const { requestId, recordId, templateId } = body;
    const generatedDate = body.generatedDate ?? new Date().toISOString().slice(0, 10);
    const base = { event: 'save', recordId, templateId, requestId };

    if (ledger[requestId]) {
      if (ledger[requestId].recordId !== recordId || ledger[requestId].templateId !== templateId) {
        throw new DocGenError(ERROR.BAD_REQUEST, 'requestId was already used for a different record or template', { details: { field: 'requestId' } });
      }
      log({ ...base, outcome: 'replay' });
      return { status: 'saved', replay: true, ...ledger[requestId] };
    }
    if (inFlight.has(requestId)) {
      // Concurrent duplicate: wait for the first attempt and return its result.
      const first = await inFlight.get(requestId);
      log({ ...base, outcome: 'concurrent-duplicate-joined' });
      return { status: 'saved', replay: true, ...first };
    }

    const attempt = (async () => {
      const record = loadRecord(recordId);
      const doc = await generateDocument({ record, templateId, generatedDate, requestId });
      const left = failuresLeft.get(recordId) ?? record.simulate?.fileServiceFailures ?? 0;
      if (left > 0) {
        failuresLeft.set(recordId, left - 1);
        throw new DocGenError(ERROR.FILE_SERVICE_FAILED, 'The file service did not respond. Nothing was saved. Retry the save.', { retryable: true });
      }
      const dir = join(savedDir, recordId);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, doc.filename), doc.bytes);
      const result = {
        contentDocumentId: `069SYN${randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase()}`,
        filename: doc.filename,
        recordId,
        templateId,
        templateVersion: doc.templateVersion,
      };
      ledger[requestId] = result;
      writeFileSync(ledgerPath, JSON.stringify(ledger, null, 2));
      log({ ...base, templateVersion: doc.templateVersion, outcome: 'saved' });
      return result;
    })();

    inFlight.set(requestId, attempt);
    try {
      const result = await attempt;
      return { status: 'saved', replay: false, ...result };
    } catch (err) {
      log({ ...base, outcome: 'error', code: err.code ?? 'INTERNAL' });
      throw err;
    } finally {
      inFlight.delete(requestId);
    }
  }

  function listRecords() {
    return [...records.values()].map((r) => ({
      id: r.id,
      name: r.opportunity.name,
      accountName: r.account.name,
      lineCount: r.lines.length,
      access: r.access ?? 'allowed',
    }));
  }

  async function readBody(req) {
    const chunks = [];
    let size = 0;
    for await (const c of req) {
      size += c.length;
      if (size > 64 * 1024) throw new DocGenError(ERROR.BAD_REQUEST, 'Request body too large', { details: { field: 'body' } });
      chunks.push(c);
    }
    try {
      return chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {};
    } catch {
      throw new DocGenError(ERROR.BAD_REQUEST, 'Body must be JSON', { details: { field: 'body' } });
    }
  }

  function send(res, status, payload) {
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify(payload));
  }

  function sendError(res, err) {
    const code = err.code ?? ERROR.RENDER_FAILED;
    const status = err instanceof DocGenError ? HTTP_STATUS[code] ?? 500 : 500;
    const payload = {
      error: {
        code: err instanceof DocGenError ? code : 'INTERNAL',
        message: err instanceof DocGenError ? err.message : 'Unexpected error. Details were logged.',
        retryable: Boolean(err.retryable),
      },
    };
    if (!(err instanceof DocGenError)) log({ event: 'internal-error', outcome: 'error', message: String(err.message).slice(0, 200) });
    send(res, status, payload);
  }

  function serveStatic(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
    const file = normalize(join(WEB, rel));
    if (!file.startsWith(WEB) || !existsSync(file)) {
      res.writeHead(404, { 'content-type': 'text/plain' });
      return res.end('Not found');
    }
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(readFileSync(file));
  }

  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      if (req.method === 'GET' && url.pathname === '/api/health') {
        return send(res, 200, { ok: true, contractVersion: CONTRACT_VERSION });
      }
      if (req.method === 'GET' && url.pathname === '/api/records') {
        return send(res, 200, { records: listRecords() });
      }
      if (req.method === 'GET' && url.pathname === '/api/templates') {
        return send(res, 200, { contractVersion: CONTRACT_VERSION, defaultTemplateId: defaultTemplate().id, templates: listTemplates() });
      }
      if (req.method === 'GET' && url.pathname.startsWith('/api/records/')) {
        const record = loadRecord(decodeURIComponent(url.pathname.split('/')[3]));
        return send(res, 200, {
          id: record.id,
          name: record.opportunity.name,
          accountName: record.account.name,
          lineCount: record.lines.length,
        });
      }
      if (req.method === 'POST' && url.pathname === '/api/generate') {
        return send(res, 200, await handleGenerate(await readBody(req)));
      }
      if (req.method === 'POST' && url.pathname === '/api/save') {
        return send(res, 200, await handleSave(await readBody(req)));
      }
      if (req.method === 'GET' || req.method === 'HEAD') return serveStatic(req, res);
      return send(res, 405, { error: { code: 'BAD_REQUEST', message: 'Method not allowed', retryable: false } });
    } catch (err) {
      return sendError(res, err);
    }
  });

  server.on('close', () => closeRenderer());
  return server;
}

// Start when run directly: node server/server.mjs
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port = Number(process.env.PORT ?? 8080);
  createApp().listen(port, () => console.log(`DocGen demo: http://localhost:${port}/`));
}
