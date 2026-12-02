# Overnight board (PM-owned)

Status key: **Done** (evidence listed), **Written** (source exists, not executed), **Blocked** (cannot proceed here), **Pending** (not started or out of tonight's scope).

Model: all work was done by one Claude Code session on `claude-haiku-5-5`. Specialist roles were executed sequentially in the same session, which the brief allows when subagents are not used. Role definitions are in `.claude/agents/` for reuse.

| # | Task | Owner | Reviewer | Status | Evidence |
| --- | --- | --- | --- | --- | --- |
| T1 | Architecture brainstorm, decisions log | PM | QA | Done | `docs/architecture/ADR-0001-architecture.md` |
| T2 | Shared contract v1.0.0 and error model | PM | Platform, UX, PDF | Done | `docs/contract/docgen-contract-v1.md`, `renderer/src/contract.mjs` |
| T3 | Workflow and feature inventory from observed inputs | Analyst | PM | Done (no Composer input supplied) | `docs/migration/feature-matrix.md`, `docs/migration/asset-manifest.md` |
| T4 | Synthetic fixtures (0/1/40 lines, edge cases) | Analyst | QA | Done | `renderer/fixtures/records.json`, `tests/unit/fixtures.test.mjs` |
| T5 | Merge engine (syntax, formatting, required fields, escaping) | PDF | QA | Done | `renderer/src/merge.mjs`, 25 unit tests pass |
| T6 | Real PDF render (Chromium print), two templates | PDF | QA | Done | `docs/samples/*.pdf`, `scripts/check-pdf.mjs` (7 renders) |
| T7 | Local demo server (contract over HTTP, idempotent save, logs) | PM | QA | Done | `server/server.mjs`, 15 e2e tests pass |
| T8 | Browser UI (click path, states, confirmation, retry) | UX | QA | Done | `web/`, e2e tests cover each state |
| T9 | Starter scratch-org project and seed (reviewed, copied as-is) | Platform | PM | Done (not executed) | `sfdx-project.json`, `config/`, `scripts/apex/seed-demo.apex` |
| T10 | Apex services, seams, Visualforce PDF pages | Platform | QA | Written | `force-app/main/default/classes`, `pages/` |
| T11 | Apex tests (access, idempotency, retry, conflicts, filename parity) | Platform | QA | Written, **not run** | `force-app/.../*Test.cls`, `docs/salesforce/test-status.md` |
| T12 | LWC record action (template, preview, download, save, retry) | UX | Platform | Written, **not compiled** | `force-app/main/default/lwc/docGenerateDocuments/` |
| T13 | Metadata: custom object, permission set, quick action | Platform | PM | Written, **not validated** | `force-app/main/default/objects`, `permissionsets`, `quickActions` |
| T14 | Dev Hub login and scratch org create, deploy, seed | Operator | Platform | **Blocked**: no Dev Hub auth; `sf` CLI not installed here | `docs/salesforce/deploy-and-seed.md` |
| T15 | Sandbox validation of LWC preview, Files, and permissions | QA | Platform | **Blocked** by T14 | `docs/salesforce/test-status.md` |
| T16 | Template parity with real Composer templates and reference PDFs | Analyst | PDF | **Pending**: no templates or reference PDFs supplied | `docs/migration/assumptions.md` |
| T17 | Migration plan for the first real Composer workflow | Analyst | PM | Done (plan only) | `docs/migration/first-workflow-plan.md` |
| T18 | Morning status, demo script, rollout and rollback plan | PM | all | Done | `docs/status-morning.md`, `docs/demo-script.md` |

## Checkpoint log

1. **Fixture agreed.** The starter seed names were adopted for local fixtures, so local and scratch-org data match.
2. **Parallel build.** Renderer, server, UI and Apex were built against the same contract version 1.0.0. No shared file was edited concurrently.
3. **Vertical slice.** `record -> template -> render -> preview -> download -> save` runs end to end locally (e2e tests). Preview is real PDF bytes, not simulated success.
4. **Verify.** Unit (25), e2e (15), and PDF checks (7 renders) pass. The Salesforce side has no runner here.

## Open issues for the morning

- Apex, LWC and metadata are unverified. They need `sf project deploy validate` against the scratch org.
- Quick-action metadata names (`c:docGenerateDocuments`, `LightningComponent`) are the highest-risk metadata items.
- The LWC preview `iframe` with a blob URL may be blocked by Lightning security. Validate in the sandbox. Fallback is described in `docs/salesforce/test-status.md`.
- No parity claims are made. Real Composer parity needs the inputs listed in `docs/migration/asset-manifest.md`.
