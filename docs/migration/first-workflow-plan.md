# Migration plan: first real Composer workflow

Goal: replace one live Composer workflow with the Generate Documents action, behind a feature flag, with a measured parity result.

## Entry criteria (do not start until these exist)

1. The workflow's template, reference PDF, launch path, and Composer configuration are in the asset manifest.
2. A safe fixture record in a scratch org (or sandbox) with matching data.
3. Written sign-off on the business side effects (writeback, email, attachments).

## Steps

1. **Inventory.** Complete the feature matrix row for this workflow. Mark each feature in use or not. Record every side effect.
2. **Template contract.** Map each Composer token to a contract path. Record unsupported constructs with template and token detail. Do not drop anything silently.
3. **Build the template.** Translate the layout to a contract v1.x template. Keep the local renderer and the Visualforce page in step using the same contract tests.
4. **Parity tests.** Compare the same synthetic source against the redacted Conga PDF:
   - exact text and totals, using `pdftotext`;
   - page count and pagination;
   - page-image diff at fixed resolution, with explicit tolerances recorded per difference and an owner for each accepted difference.
5. **Sandbox validation.** Deploy to the scratch org. Run Apex tests, the LWC smoke path, permission-denial checks, and retry checks.
6. **Pilot.** Enable behind a feature flag for a named user group. Compare outputs against Composer for the pilot period.
7. **Cutover.** Remove the Composer button only after the parity list is closed and the owner signs off.

## Feature flag and rollback

- Flag: custom metadata or a permission set controls which entry point is visible (`Document_Generation_User` today).
- Rollback: unassign the permission set or hide the quick action. Composer stays in place until cutover, so rollback is immediate.
- Saved files from the new path carry the template id and version, so they are easy to separate from Composer outputs.

## Risks

- Layout drift between Composer and HTML/print rendering. Mitigation: page-image diff with owner sign-off.
- Visualforce PDF limits: page and table layout differences, and no exact DOCX fidelity. Mitigation: track per template.
- Size and time limits for large (40+ line) tables. Measure in the sandbox.
