# DocGen contract v1.0.0

Owner: project manager (PM). Changes need a short diff and acknowledgment from the renderer, Apex, LWC and QA owners.
Code that implements this: `renderer/src/contract.mjs` (local), `force-app/main/default/classes/DocGenContract.cls` (Salesforce).

## Template

```json
{ "id": "proposal-standard", "version": "1.0.0", "label": "...", "isDefault": true,
  "file": "proposal-standard.html", "required": ["opportunity.name", "opportunity.closeDate", "account.name"] }
```

Exactly one template is the default. Templates are admin configuration. Submitted user input never changes them.

## GenerateRequest

| Field | Rule |
| --- | --- |
| `recordId` | 15 or 18 alphanumeric characters (an Opportunity) |
| `templateId` | `[a-z0-9-]{3,40}`, must exist in the registry |
| `generatedDate` | optional `YYYY-MM-DD`; default today. Used for the filename and the date line |
| `requestId` | save only. `[A-Za-z0-9-]{8,64}`. One value per save intent, reused on every retry |

## Context (validated record)

Money is integer cents in the merge context. Apex uses `Decimal` scaled to 2 places with HALF_UP rounding. Both produce the same totals for the fixtures (verified in `tests/unit` and `scripts/check-pdf.mjs`).

Ordered `lines` are sorted by `sortOrder` and then `productName`. Each line has `productCode`, `productName`, `description`, `quantity`, `discountPct`, `unitPriceCents`, `lineTotalCents`.

Totals: `subtotalCents`, `discountTotalCents`, `totalCents` (no tax; assumption A-08). Also `lineCount`, `hasLines`, `showDiscountSection`.

## Merge syntax

| Syntax | Meaning |
| --- | --- |
| `{{ path }}` | HTML-escaped value |
| `{{ path \| money }}` | integer cents to currency text |
| `{{ path \| number }}`, `\| percent`, `\| date`, `\| text` | formatting |
| `{{#name}}…{{/name}}` | truthy section, or iterate an array |
| `{{^name}}…{{/name}}` | inverted section (renders when empty or false) |

Unknown paths, unknown filters, unclosed sections and malformed tags raise `UNSUPPORTED_TOKEN`. Nothing is silently dropped. Blank optional values render as empty text. Missing required fields raise `MISSING_REQUIRED` before rendering.

## Output

```json
{ "requestId": "…", "filename": "Single_line_item_proposal-standard_20270115.pdf",
  "templateVersion": "1.0.0", "pageCount": 1, "lineCount": 1, "pdfBase64": "…" }
```

Filename rule: `<OpportunityName sanitised>_<templateId>_<yyyymmdd>.pdf`. Sanitising keeps `[A-Za-z0-9_.-]` after accent folding, turns whitespace into `_`, and caps the base at 60 characters. Assumption A-06: Composer's real rule is unknown.

## Save result

```json
{ "status": "saved", "replay": false, "contentDocumentId": "069…", "filename": "…" }
```

A repeated `requestId` returns `replay: true` with the same ids and writes no second file. A `requestId` reused for a different record or template returns `BAD_REQUEST`.

## Errors

| Code | HTTP (local) | Retryable | Meaning |
| --- | --- | --- | --- |
| `BAD_REQUEST` | 400 | no | invalid input, or requestId reused for another target |
| `TEMPLATE_UNKNOWN` | 400 | no | template id not in the registry |
| `RECORD_NOT_FOUND` | 404 | no | no such record, or not visible |
| `ACCESS_DENIED` | 403 | no | record exists but the user cannot read it |
| `MISSING_REQUIRED` | 422 | no | required field blank |
| `UNSUPPORTED_TOKEN` | 422 | no | template uses unsupported syntax or an unknown field |
| `RENDER_FAILED` | 503 | yes | PDF engine error |
| `FILE_SERVICE_FAILED` | 503 | yes | file write failed. Nothing was saved |

Across the Aura boundary, errors arrive as JSON in the `AuraHandledException` message: `{code, message, retryable}`.

## Logging

Structured diagnostics carry record id, template id and version, request id, and outcome. Merged business content, PDF bytes, and credentials never go into logs (`output/logs/docgen.jsonl` locally).
