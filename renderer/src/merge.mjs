// Merge engine for contract v1 templates.
// Syntax: {{ path | filter }}   {{#name}}...{{/name}}   {{^name}}...{{/name}}
// Rules:
//  - Unknown paths or filters throw UNSUPPORTED_TOKEN (nothing is silently dropped).
//  - Known paths with blank values render as empty text; required fields are checked first (MISSING_REQUIRED).
//  - Values are HTML-escaped after formatting. Merged text is never re-parsed as template syntax.
import { DocGenError, ERROR } from './contract.mjs';
import { applyFilter, escapeHtml } from './format.mjs';

const VAR_RE = /^\s*([A-Za-z_][\w.]*)\s*((?:\|\s*[A-Za-z]+\s*)*)$/;
const OPEN_RE = /\{\{\s*([#^])\s*([A-Za-z_][\w.]*)\s*\}\}/;
const TAG_RE = /\{\{([\s\S]*?)\}\}/g;

const unsupported = (message, details) => new DocGenError(ERROR.UNSUPPORTED_TOKEN, message, { details });

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const truthy = (v) => (Array.isArray(v) ? v.length > 0 : Boolean(v));

const isBlank = (v) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0);

function walk(obj, parts) {
  let cur = obj;
  for (const p of parts) {
    if (cur === null || typeof cur !== 'object' || !(p in cur)) return { found: false };
    cur = cur[p];
  }
  return { found: true, value: cur };
}

// Innermost scope first, then the root context.
function lookup(path, scopes) {
  const parts = path.split('.');
  for (let i = scopes.length - 1; i >= 0; i -= 1) {
    const r = walk(scopes[i], parts);
    if (r.found) return r;
  }
  return { found: false };
}

function findClose(src, from, name) {
  const re = new RegExp(`\\{\\{\\s*([#^])\\s*${escapeRe(name)}\\s*\\}\\}|\\{\\{\\s*\\/\\s*${escapeRe(name)}\\s*\\}\\}`, 'g');
  re.lastIndex = from;
  let depth = 1;
  let m = re.exec(src);
  while (m) {
    if (m[1]) {
      depth += 1;
    } else {
      depth -= 1;
      if (depth === 0) return { innerEnd: m.index, end: m.index + m[0].length };
    }
    m = re.exec(src);
  }
  throw unsupported(`Section {{${name}}} is not closed`, { section: name });
}

function renderVars(text, scopes) {
  if (text.replace(TAG_RE, '').includes('{{')) {
    throw unsupported('Malformed or unsupported template tag', { snippet: text.slice(text.indexOf('{{'), text.indexOf('{{') + 40) });
  }
  return text.replace(TAG_RE, (whole, body) => {
    const m = VAR_RE.exec(body);
    if (!m) throw unsupported(`Unsupported tag ${whole}`, { tag: whole });
    const [, path, pipes] = m;
    const r = lookup(path, scopes);
    if (!r.found) throw unsupported(`Unknown merge field "${path}"`, { field: path });
    const filters = pipes.split('|').map((s) => s.trim()).filter(Boolean);
    const currency = scopes[0].currency;
    let value = r.value;
    if (filters.length === 0) {
      value = isBlank(value) ? '' : value;
      return escapeHtml(String(value));
    }
    for (const f of filters) value = applyFilter(f, value, { currency });
    return escapeHtml(value);
  });
}

function renderString(src, scopes) {
  let out = '';
  let rest = src;
  for (;;) {
    const m = OPEN_RE.exec(rest);
    if (!m) return out + renderVars(rest, scopes);
    out += renderVars(rest.slice(0, m.index), scopes);
    const [openTag, kind, name] = m;
    const innerStart = m.index + openTag.length;
    const { innerEnd, end } = findClose(rest, innerStart, name);
    const inner = rest.slice(innerStart, innerEnd);
    const r = lookup(name, scopes);
    if (!r.found) throw unsupported(`Unknown section "${name}"`, { section: name });
    const v = r.value;
    if (kind === '#') {
      if (Array.isArray(v)) {
        for (const item of v) out += renderString(inner, [...scopes, item]);
      } else if (truthy(v)) {
        out += renderString(inner, scopes);
      }
    } else if (!truthy(v)) {
      out += renderString(inner, scopes);
    }
    rest = rest.slice(end);
  }
}

// Normalises an Opportunity record into the merge context. Money is integer cents.
export function buildContext(record, { generatedDate = '' } = {}) {
  const s = (v) => (v === null || v === undefined ? '' : String(v));
  const cents = (d) => Math.round(Number(d ?? 0) * 100);
  const currency = s(record.currencyIsoCode) || 'USD';

  const lines = (record.lines ?? [])
    .map((l, i) => ({ l, i }))
    .sort((a, b) => (Number(a.l.sortOrder ?? a.i) - Number(b.l.sortOrder ?? b.i)) || s(a.l.productName).localeCompare(s(b.l.productName)))
    .map(({ l }, idx) => {
      const quantity = Number(l.quantity ?? 0);
      const discountPct = Number(l.discountPct ?? 0);
      const unitPriceCents = cents(l.unitPrice);
      const grossCents = Math.round(quantity * unitPriceCents);
      const discountCents = Math.round((grossCents * discountPct) / 100);
      return {
        index: idx + 1,
        productCode: s(l.productCode),
        productName: s(l.productName),
        description: s(l.description),
        quantity,
        discountPct,
        unitPriceCents,
        grossCents,
        discountCents,
        lineTotalCents: grossCents - discountCents,
      };
    });

  const subtotalCents = lines.reduce((sum, l) => sum + l.grossCents, 0);
  const discountTotalCents = lines.reduce((sum, l) => sum + l.discountCents, 0);
  const totalCents = subtotalCents - discountTotalCents;

  const opp = record.opportunity ?? {};
  const acct = record.account ?? {};
  const con = record.contact ?? {};

  return {
    currency,
    generatedDate: s(generatedDate),
    opportunity: {
      id: s(record.id),
      name: s(opp.name),
      stageName: s(opp.stageName),
      closeDate: s(opp.closeDate),
      ownerName: s(opp.ownerName),
    },
    account: {
      name: s(acct.name),
      billingStreet: s(acct.billingStreet),
      billingCity: s(acct.billingCity),
      billingPostalCode: s(acct.billingPostalCode),
      billingCountry: s(acct.billingCountry),
    },
    contact: {
      name: s(con.name),
      email: s(con.email),
      phone: s(con.phone),
    },
    lines,
    hasLines: lines.length > 0,
    lineCount: lines.length,
    subtotalCents,
    discountTotalCents,
    totalCents,
    showDiscountSection: Boolean(record.showDiscountSection),
  };
}

// Returns the merged HTML. Throws MISSING_REQUIRED before any rendering starts.
export function mergeDocument({ template, source, record, generatedDate }) {
  const ctx = buildContext(record, { generatedDate });
  const missing = (template.required ?? []).filter((path) => {
    const r = walk(ctx, path.split('.'));
    return !r.found || isBlank(r.value);
  });
  if (missing.length > 0) {
    throw new DocGenError(ERROR.MISSING_REQUIRED, `Missing required fields: ${missing.join(', ')}`, {
      details: { missing },
    });
  }
  return renderString(source, [ctx]);
}
