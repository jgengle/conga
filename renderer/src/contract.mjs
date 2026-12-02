// DocGen contract v1.0.0 — shared by the local renderer, the browser demo server and tests.
// Mirrors force-app Apex contract (DocGenContract.cls). Change only through docs/contract/docgen-contract-v1.md.

export const CONTRACT_VERSION = '1.0.0';

export const ERROR = Object.freeze({
  BAD_REQUEST: 'BAD_REQUEST',
  TEMPLATE_UNKNOWN: 'TEMPLATE_UNKNOWN',
  RECORD_NOT_FOUND: 'RECORD_NOT_FOUND',
  ACCESS_DENIED: 'ACCESS_DENIED',
  MISSING_REQUIRED: 'MISSING_REQUIRED',
  UNSUPPORTED_TOKEN: 'UNSUPPORTED_TOKEN',
  RENDER_FAILED: 'RENDER_FAILED',
  FILE_SERVICE_FAILED: 'FILE_SERVICE_FAILED',
});

export class DocGenError extends Error {
  constructor(code, message, { retryable = false, details } = {}) {
    super(message);
    this.name = 'DocGenError';
    this.code = code;
    this.retryable = retryable;
    this.details = details;
  }
}

const RECORD_ID_RE = /^[a-zA-Z0-9]{15}([a-zA-Z0-9]{3})?$/;
const TEMPLATE_ID_RE = /^[a-z0-9-]{3,40}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const REQUEST_ID_RE = /^[A-Za-z0-9-]{8,64}$/;

// Validates a GenerateRequest. Throws DocGenError(BAD_REQUEST) on the first problem.
export function validateGenerateRequest(req) {
  const bad = (field) => {
    throw new DocGenError(ERROR.BAD_REQUEST, `Invalid or missing field: ${field}`, { details: { field } });
  };
  if (!req || typeof req !== 'object') bad('body');
  if (!RECORD_ID_RE.test(req.recordId ?? '')) bad('recordId');
  if (!TEMPLATE_ID_RE.test(req.templateId ?? '')) bad('templateId');
  if (req.generatedDate !== undefined && !DATE_RE.test(req.generatedDate)) bad('generatedDate');
  if (req.requestId !== undefined && !REQUEST_ID_RE.test(req.requestId)) bad('requestId');
  return true;
}

export function validateRequestId(requestId) {
  if (!REQUEST_ID_RE.test(requestId ?? '')) {
    throw new DocGenError(ERROR.BAD_REQUEST, 'requestId must be 8-64 characters of letters, digits or hyphens', {
      details: { field: 'requestId' },
    });
  }
  return true;
}
