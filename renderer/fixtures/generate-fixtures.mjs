// Generates renderer/fixtures/records.json. All data is synthetic.
// Names and the 0/1/40 line-item shapes mirror config/ + scripts/apex/seed-demo.apex so the
// local demo and the scratch org show the same fixtures.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

// Synthetic 18-character IDs: 3-char key prefix + "SYN" + 9-digit counter + "AAA".
const sfId = (prefix, n) => `${prefix}SYN${String(n).padStart(9, '0')}AAA`;

const PRODUCTS = [
  { productCode: 'DOCGEN-DEMO-FLT-001', productName: 'Precision filter & mounting kit', unitPrice: 24.5 },
  { productCode: 'SYN-SUP-200', productName: 'Premium support plan', unitPrice: 480 },
  { productCode: 'SYN-TRN-300', productName: 'Onsite training day', unitPrice: 1950.5 },
  { productCode: 'SYN-STG-500', productName: 'Storage block 500 GB', unitPrice: 75.25 },
];

function makeLines(count, { longNames = false, specialChars = false, discounts = true } = {}) {
  return Array.from({ length: count }, (_, i) => {
    const p = PRODUCTS[i % PRODUCTS.length];
    const suffix = String(i + 1).padStart(2, '0');
    return {
      sortOrder: i + 1,
      productCode: `${p.productCode}-${suffix}`,
      productName: longNames
        ? `${p.productName} – extended scope package ${i + 1} with regional coverage and onsite handover`
        : p.productName,
      description:
        specialChars && i === 0
          ? 'Café "Ñandú" <b>bold</b> & more, O’Flynn’s order'
          : `Sample line ${i + 1} — installation & mounting`,
      quantity: 1 + (i % 5),
      unitPrice: p.unitPrice,
      discountPct: discounts && i % 4 === 0 ? 10 : 0,
    };
  });
}

const CONTACT = { name: 'Casey O’Flynn', email: 'casey@example.invalid', phone: '555-0100' };
const ACCOUNT_BASE = {
  name: '[DocGen Demo] Juniper & Finch Supply',
  billingStreet: '100 Sample Way',
  billingCity: 'Sampleton',
  billingPostalCode: '00000',
  billingCountry: 'US',
};
const OWNER = 'Demo Owner (synthetic)';
const CLOSE = '2027-03-31';

// Index drives IDs. 1-3 mirror the seed script exactly.
const records = [
  {
    id: sfId('006', 1), label: 'seed: no line items',
    opportunity: { name: '[DocGen Demo] No line items', stageName: 'Prospecting', closeDate: CLOSE, ownerName: OWNER },
    lines: [], showDiscountSection: false,
  },
  {
    id: sfId('006', 2), label: 'seed: single line item',
    opportunity: { name: '[DocGen Demo] Single line item', stageName: 'Prospecting', closeDate: CLOSE, ownerName: OWNER },
    lines: makeLines(1), showDiscountSection: false,
  },
  {
    id: sfId('006', 3), label: 'seed: 40 line items (pagination)',
    opportunity: {
      name: '[DocGen Demo] Pagination sample — a long opportunity name for wrapping',
      stageName: 'Prospecting', closeDate: CLOSE, ownerName: OWNER,
    },
    lines: makeLines(40), showDiscountSection: false,
  },
  {
    id: sfId('006', 4), label: 'edge: special characters + conditional section on',
    opportunity: {
      name: 'O’Brien & Sons <Ltd> "Pilot" Café Ñandú',
      stageName: 'Negotiation', closeDate: CLOSE, ownerName: OWNER,
    },
    lines: makeLines(3, { specialChars: true }), showDiscountSection: true,
  },
  {
    id: sfId('006', 5), label: 'edge: very long names and descriptions',
    opportunity: {
      name: 'Synthetic enterprise renewal and expansion program for the northern regional distribution network 2027',
      stageName: 'Negotiation', closeDate: CLOSE, ownerName: OWNER,
    },
    lines: makeLines(12, { longNames: true }), showDiscountSection: false,
  },
  {
    id: sfId('006', 6), label: 'edge: permission denied (reads as not found to user)',
    opportunity: { name: '[DocGen Demo] Restricted', stageName: 'Prospecting', closeDate: CLOSE, ownerName: OWNER },
    lines: makeLines(2), showDiscountSection: false, access: 'denied',
  },
  {
    id: sfId('006', 7), label: 'edge: file service fails twice, then succeeds',
    opportunity: { name: '[DocGen Demo] File service retry', stageName: 'Prospecting', closeDate: CLOSE, ownerName: OWNER },
    lines: makeLines(2), showDiscountSection: false, simulate: { fileServiceFailures: 2 },
  },
  {
    id: sfId('006', 8), label: 'edge: conditional section off, discounts off',
    opportunity: { name: '[DocGen Demo] No discounts', stageName: 'Closed Won', closeDate: CLOSE, ownerName: OWNER },
    lines: makeLines(5, { discounts: false }), showDiscountSection: false,
  },
  {
    id: sfId('006', 9), label: 'edge: required close date is blank',
    opportunity: { name: '[DocGen Demo] Missing close date', stageName: 'Prospecting', closeDate: null, ownerName: OWNER },
    lines: makeLines(1), showDiscountSection: false,
  },
];

const fixtures = records.map((r, i) => ({
  ...r,
  currencyIsoCode: 'USD',
  account: { ...ACCOUNT_BASE, id: sfId('001', i + 1) },
  contact: { ...CONTACT, id: sfId('003', i + 1) },
  opportunity: { ...r.opportunity, id: r.id },
}));

const out = {
  _notice: 'Synthetic fixtures only. Names mirror scripts/apex/seed-demo.apex. Regenerate with: npm run fixtures',
  contractVersion: '1.0.0',
  records: fixtures,
};

mkdirSync(here, { recursive: true });
writeFileSync(join(here, 'records.json'), `${JSON.stringify(out, null, 2)}\n`);
console.log(`Wrote ${fixtures.length} synthetic records to renderer/fixtures/records.json`);
