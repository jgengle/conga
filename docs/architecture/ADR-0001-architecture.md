# ADR-0001: Generate Documents replacement architecture (overnight slice)

Status: accepted for the synthetic overnight slice. Revisit before any real Composer parity work.

## Context

We are replacing Conga Composer entry points with a native Lightning record action. Tonight's inputs are synthetic. No templates, reference PDFs, Composer exports, or Dev Hub login were supplied. The Developer scratch-org starter was supplied (`docs/salesforce/starter-README.md`).

## Decisions

| ID | Decision | Why | Reversible? |
| --- | --- | --- | --- |
| D-01 | Master object is **Opportunity** with **OpportunityLineItem** lines | Matches the brief and the starter seed | yes |
| D-02 | Local demo renderer is **headless Chromium print to PDF** (`page.pdf`), HTML templates | Produces a real PDF with no external service. DOCX tooling is not available here, and no DOCX source was supplied | yes |
| D-03 | Production PDF path is a **Visualforce page with `renderAs="application/pdf"`**, rendered through `PageReference.getContentAsPDF()` | Supported Salesforce-hosted renderer for print templates. No callout, no Conga | yes |
| D-04 | Record action is an **LWC `lightning__RecordAction` (ScreenAction)** | Brief requirement | yes |
| D-05 | Preview generates in memory and writes **no Salesforce File**. Save regenerates from the record, so the server never trusts client bytes | Preview has no side effects. Save cannot write arbitrary content | yes (A-03) |
| D-06 | Persistence is **Salesforce Files** (ContentVersion first-published to the record). Idempotency uses a **`Document_Request__c` row with a unique external `Request_Key__c`**, plus a Description marker on ContentVersion | Concurrency and retry safety need a database-enforced key | yes |
| D-07 | Salesforce `showDiscountSection` = any line has a discount. Local fixtures use an explicit flag | The source of this flag in Composer is unknown | yes (contract v1.1 candidate) |
| D-08 | Access checks: `UserRecordAccess.HasReadAccess` first, then `WITH USER_MODE` queries. Restricted records return `ACCESS_DENIED`, missing ones `RECORD_NOT_FOUND` | Explicit denial is needed for the UX message. Sharing and FLS are enforced by the platform | yes (A-04) |
| D-09 | Apex file writes and renderers sit behind **interfaces** (`DocGenRenderer`, `DocGenFileWriter`) | Tests inject fakes. The local renderer is substitutable | yes |
| D-10 | Totals use **integer cents** locally and **Decimal HALF_UP** in Apex | Avoids float drift. Verified equal for fixtures | yes |
| D-11 | Filenames use `<name>_<template>_<yyyymmdd>.pdf`. Apex folds accents with an explicit map because Apex has no NFKD | Composer's real rule is unknown (A-06, A-13) | yes |
| D-12 | No Conga calls, managed-package dependency, or external renderer in the default path | Brief requirement | n/a |

## Consequences

- The local demo proves the flow and contract, not Salesforce behaviour. Labels in the status report keep these apart.
- The Apex code is written but not compiled or deployed. See `docs/salesforce/test-status.md`.
- DOCX fidelity and page-image parity with real Composer PDFs are separate requirements, tracked as pending.

## Alternatives considered

- **DOCX + LibreOffice/docx templates:** best if source templates are DOCX and layout fidelity matters. Rejected tonight because no DOCX source exists and no Word-compatible converter is installed here. Revisit with real templates.
- **Named-credential callout to an external renderer:** rejected for tonight. It needs data egress approval, and a scratch org cannot reach localhost. Keep as a later option with its size and time limits documented.
- **Client-side PDF generation (for example pdf-lib):** rejected. It cannot reproduce the print layout and creates a second rendering path to keep in sync.
