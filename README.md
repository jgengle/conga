# Generate Documents (synthetic overnight slice)

A Salesforce Lightning document-generation app that replaces Composer-style entry points. Tonight's build uses synthetic data only. No Conga, no external renderer, no credentials.

## Quick start

```bash
npm install
npm run fixtures     # regenerate synthetic records (optional; committed)
npm test             # unit + browser end-to-end + PDF checks
npm run serve        # http://localhost:8080/?record=006SYN000000002AAA
```

## Layout

| Path | What |
| --- | --- |
| `renderer/` | Contract, merge engine, formatting, filename rule, Chromium PDF render, templates, fixtures |
| `server/` | Local demo server implementing the contract (idempotent save, logs) |
| `web/` | Browser demo UI (the same click path as the LWC) |
| `tests/` | Unit (`tests/unit`), browser end to end (`tests/e2e`), PDF baseline (`tests/pdf`) |
| `scripts/check-pdf.mjs` | Text, totals, header and baseline checks on real renders |
| `force-app/` | Salesforce DX source: Apex, Visualforce PDF pages, LWC, custom object, permission set, quick action |
| `config/`, `scripts/apex/`, `sfdx-project.json` | Scratch-org definition and seed (from the supplied starter) |
| `docs/` | Contract, ADR, board, migration matrix, Salesforce runbooks, demo script, morning status |
| `.claude/agents/` | Project subagent definitions (all pinned to `claude-haiku-5-5`) |

## Status

See `docs/status-morning.md`. In short: the local demo passes its tests. The Salesforce source is written but not compiled or deployed, because no Dev Hub login or `sf` CLI is set up here. Template parity is pending real inputs.

## Constraints

- No Conga calls and no Conga managed package.
- Synthetic data only. Keep real records, customer names, credentials and source files out of this repo.
- The scratch org is disposable and Developer Edition.
