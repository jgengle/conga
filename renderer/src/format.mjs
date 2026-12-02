// Value formatting for merge filters. All money is integer cents until formatted here.
import { DocGenError, ERROR } from './contract.mjs';

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

export function formatMoney(cents, currency = 'USD', locale = 'en-US') {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(Number(cents) / 100);
}

export function formatNumber(value, locale = 'en-US') {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(Number(value));
}

// Expects YYYY-MM-DD. Formatted in UTC so the output never shifts with the server time zone.
export function formatDate(iso, locale = 'en-US') {
  if (!iso) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso));
  if (!m) return String(iso);
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(date);
}

// Applies one filter. Unknown filters fail loudly rather than being dropped.
export function applyFilter(name, value, { currency = 'USD' } = {}) {
  if (value === null || value === undefined) return '';
  switch (name) {
    case 'text':
      return String(value);
    case 'money':
      return formatMoney(value, currency);
    case 'number':
      return formatNumber(value);
    case 'percent':
      return `${formatNumber(value)}%`;
    case 'date':
      return formatDate(value);
    default:
      throw new DocGenError(ERROR.UNSUPPORTED_TOKEN, `Unsupported filter "${name}"`, { details: { filter: name } });
  }
}
