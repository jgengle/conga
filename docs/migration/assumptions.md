# Assumptions log

Every assumption made to keep the overnight run moving, with its impact and how to retire it.

| ID | Assumption | Impact if wrong | Retire by |
| --- | --- | --- | --- |
| A-01 | The demo renderer is Chromium HTML print, not DOCX. No DOCX source or Word converter exists. | Layout fidelity to Composer PDFs is not proven | Real template and reference PDF |
| A-02 | Opportunity is the master object; line items are OpportunityLineItem; the primary contact is the OpportunityContactRole with IsPrimary. | Wrong master object or contact rule breaks merge mapping | Composer template object and data source |
| A-03 | Save regenerates the PDF from the record instead of reusing preview bytes. | Preview and saved file can differ if data changed between them | Product decision; timestamps may differ |
| A-04 | Restricted records return ACCESS_DENIED (via UserRecordAccess); missing records return RECORD_NOT_FOUND. | UX message wording | Sandbox test |
| A-05 | No tax. Totals are subtotal less line discounts. | Totals wrong for taxed templates | Composer tax configuration |
| A-06 | Filename is `<Name>_<template>_<yyyymmdd>.pdf`. | Filename convention differs from Composer | Composer naming rule or user requirement |
| A-07 | Discount section shows when any line has a discount (Salesforce). Local fixtures use an explicit flag. | Conditional section differs | Composer condition |
| A-08 | Currency is USD in the local demo. The Salesforce version uses the org currency. | Symbols differ for other currencies | Currency requirement |
| A-09 | The local store stands in for Salesforce Files and records. Saved PDFs go to `output/demo/saved/`. | None for the demo; not a Salesforce proof | Sandbox validation |
| A-10 | The LWC uses a blob-URL `iframe` for preview. | Preview may be blocked by Lightning security | Sandbox test; fallback in `docs/salesforce/test-status.md` |
| A-11 | `sourceApiVersion` 65.0 from the starter. Newer API versions may be current. | Deploy warnings | `sf` deploy against the scratch org |
| A-12 | Quick-action metadata: `type=LightningComponent`, `lightningComponent=c:docGenerateDocuments`. | Deploy failure | `sf project deploy validate` |
| A-13 | Apex filename folds Latin accents with an explicit map, because Apex has no NFKD. | Non-Latin or rare accents differ from the local rule | Test parity on real names |
| A-14 | The Opportunity `Discount` field is the line discount percentage. | Wrong totals if the org uses another field | Sandbox check |
| A-15 | Playwright is pinned to 1.63.0 to match the preinstalled Chromium. | Browser mismatch on another machine | Run `npm install` on the same image |
| A-16 | Starter seed names are the canonical demo fixtures. | Scratch-org and local names differ if the seed changes | Keep fixtures generated from the seed names |
