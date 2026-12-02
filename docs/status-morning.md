# Morning status: Salesforce document generation (overnight slice)

## Summary

| Item | Status | Evidence |
| --- | --- | --- |
| **Local demo** (record, template, generate, preview, download, explicit save, retry) | **Passed** | 25 unit, 15 end-to-end, 7 PDF renders. Labelled **LOCAL ADAPTER** |
| **Salesforce sandbox validation** (scratch org, Apex, LWC, Files, permissions) | **Pending (blocked)** | Dev Hub not authenticated; `sf` CLI not installed. Source written, never compiled or run |
| **Actual template parity** with Composer PDFs | **Pending** | No templates, reference PDFs, or Composer exports supplied |

Do not read the local pass as Salesforce or parity evidence.

## What ran tonight

- Shared contract v1.0.0 (`docs/contract/docgen-contract-v1.md`).
- Merge engine, two synthetic templates (default and variant), real PDF renders (Chromium print).
- Local server implementing the contract, with idempotent save, structured logs, and simulated file failure.
- Browser UI for the full click path with all required states.
- Apex services, Visualforce PDF pages, LWC record action, custom object, permission set, quick action. Written, not run.
- Starter scratch-org project and seed copied in. Seed reviewed; not run.

## Where to find it

- Run tests: `npm test` (unit, end to end, PDF checks).
- Run demo: `npm run serve`, then the URL in `docs/demo-script.md`.
- Sample PDFs: `docs/samples/`. Regenerated outputs: `output/` (git-ignored).
- Board, owners and evidence: `docs/overnight-board.md`.
- Decisions: `docs/architecture/ADR-0001-architecture.md`. Assumptions: `docs/migration/assumptions.md`.
- Agent roles: `.claude/agents/`.

## Decisions made for the demo

- **Master object:** Opportunity, with OpportunityLineItem lines and the primary OpportunityContactRole contact (D-01).
- **Renderer:** Chromium print from HTML locally (D-02). Visualforce `renderAs="application/pdf"` in Salesforce (D-03). DOCX deferred.
- **Save** regenerates from the record, so no client bytes are trusted (D-05, A-03).
- **Persistence:** Salesforce Files plus a `Document_Request__c` idempotency row (D-06).

## Not done, and why

- Scratch org create, deploy, seed, and Apex test run: blocked on Dev Hub login and the `sf` CLI. Steps in `docs/salesforce/deploy-and-seed.md`.
- Visual page-image comparison against a reference PDF: no reference exists yet.
- Composer parity for every feature: not claimed. See `docs/migration/feature-matrix.md`.
- Email, e-signature, writeback, Box, batch, and packets: pending, and each needs separate authorization or inputs.

## Asset list to complete source parity

See `docs/migration/asset-manifest.md`. In short: the live templates (DOCX or Composer source), a redacted Conga reference PDF per template, the launch-path configuration, the Solution or button parameters, linked SOQL or reports, safe fixture data, and an optional View Data workbook. Plus the Dev Hub login.

## Rollout and rollback

- Rollout: feature-flagged by the `Document_Generation_User` permission set, added to a named pilot group. Composer stays live until cutover (`docs/migration/first-workflow-plan.md`).
- Rollback: unassign the permission set or hide the quick action. Composer is unchanged, so rollback takes effect immediately.
- Saved files carry the template id and version, so they can be separated from Composer outputs.

## Risks to review first

1. The Apex and metadata have never been compiled. Expect a first-deploy fix cycle.
2. The LWC blob-URL preview may be blocked by Lightning security.
3. The Files idempotency race is a documented residual risk until the sandbox proves otherwise.
4. Renderer fidelity versus Composer is unknown until a real template and reference PDF are provided.

## Owners

- PM and contract: this session (PM). Re-assign to the operator for sandbox work.
- Analyst (inputs and matrix): needs the asset list.
- Platform, UX, PDF and QA: each has a written scope in the board. The Salesforce owner must run the deploy and tests first.
