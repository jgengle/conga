# Salesforce test status

Legend: **Passed** / **Failed** / **Pending** (not run). Only record **Passed** with evidence from a real run.

## Local (passed, with evidence)

| Suite | Result | Evidence |
| --- | --- | --- |
| Unit: merge, format, filename, validation, fixtures (25 tests) | Passed | `npm run test:unit` |
| Browser end to end on the local adapter (15 tests) | Passed | `npm run test:e2e`. Label: **LOCAL ADAPTER** |
| PDF checks: 7 renders, valid PDF, totals, repeated header, leakage, text baseline | Passed | `npm run test:pdf`, `output/pdf-checks/` |
| Two runs of PDF checks give the same text | Passed | Determinism check, two runs |

The PDF baseline is a layout **text** snapshot (`tests/pdf/baseline/*.txt`). It is not a visual image comparison. Visual diff against the reference Conga PDF is pending.

## Salesforce (all pending)

| Check | Status | Blocker / next step |
| --- | --- | --- |
| Metadata validate against scratch org | **Pending** | Dev Hub not authenticated. Run `docs/salesforce/deploy-and-seed.md` |
| Apex compile | **Pending** | Same |
| Apex tests: `DocGenContractTest` | **Pending** | Written, not run |
| Apex tests: `DocGenRecordServiceTest` (totals 75,834.00, access) | **Pending** | Written, not run. Currency format `format()` output needs checking |
| Apex tests: `DocGenFileServiceTest` (idempotency, retry, conflict) | **Pending** | Written, not run. `ContentVersion.Description` filter support needs checking |
| Apex tests: `DocGenControllerTest` (preview writes nothing, JSON errors) | **Pending** | Written, not run |
| Seed: 0, 1, 40 line items, rerun unchanged | **Pending** | Starter seed reviewed, not run |
| LWC: record action renders and runs | **Pending** | Not compiled |
| LWC: blob-URL preview in iframe under Lightning security | **Pending** | Fallback if blocked: open the blob in a new tab for preview, or preview via a saved file after save |
| Files: one ContentVersion linked to record after save | **Pending** | |
| Permission: restricted user sees denial message | **Pending** | Exact code (ACCESS_DENIED or RECORD_NOT_FOUND) to confirm |
| Visualforce PDF: tables, header repeat, page count | **Pending** | Renders in the org only |

## Known gaps in the Salesforce source

- Apex cannot normalise Unicode the way the local filename rule does. Accents are folded with an explicit map (A-13).
- The idempotency guard is a unique `Request_Key__c` on `Document_Request__c` plus a Description marker. See `save-idempotency.md` for the residual race.
- Preview uses `getContentAsPDF`, which is not available inside Apex tests. Tests inject a fake renderer, so the real Visualforce render is covered only by the sandbox check.
