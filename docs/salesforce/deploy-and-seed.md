# Scratch org: create, deploy, seed (operator runbook)

Status tonight: **Blocked.** The Dev Hub is not authenticated, and the `sf` CLI is not installed in this container. Nothing below has run. Run these from the project root with the Salesforce CLI installed.

## 0. Prerequisites (operator)

1. Register a dedicated Developer Edition (<https://developer.salesforce.com/signup>). Use a synthetic-only org.
2. In Setup, enable **Dev Hub**. Sign in once in the browser.
3. Install the Salesforce CLI (`sf`) on the development machine.

## 1. Authenticate the hub

```bash
sf org login web --alias DocGen-DevHub
```

## 2. Create the scratch org

```bash
sf org create scratch --target-dev-hub DocGen-DevHub --definition-file config/project-scratch-def.json --alias DocGen-Scratch --duration-days 7 --wait 15
```

Verify the org is the new scratch org before any deploy or seed:

```bash
sf org display --target-org DocGen-Scratch
```

## 3. Validate, then deploy

Validate first. Metadata in this repo has not been checked against an org yet.

```bash
sf project deploy validate --source-dir force-app --target-org DocGen-Scratch --wait 20
sf project deploy start --source-dir force-app --target-org DocGen-Scratch --wait 20
```

Expected first-run issues, in order of risk: quick-action `lightningComponent` format (A-12), Visualforce PDF table header support, and the API version (A-11). Fix in source, then re-validate.

## 4. Assign the permission set and seed

```bash
sf org assign permset --name Document_Generation_User --target-org DocGen-Scratch
sf apex run --file scripts/apex/seed-demo.apex --target-org DocGen-Scratch
```

Rerun the seed to confirm idempotency. Counts must not change:

```bash
sf data query --target-org DocGen-Scratch --query "SELECT Name, (SELECT Id FROM OpportunityLineItems) FROM Opportunity WHERE Name LIKE '[DocGen Demo]%' ORDER BY Name"
sf apex run --file scripts/apex/seed-demo.apex --target-org DocGen-Scratch
sf data query --target-org DocGen-Scratch --query "SELECT Name, (SELECT Id FROM OpportunityLineItems) FROM Opportunity WHERE Name LIKE '[DocGen Demo]%' ORDER BY Name"
```

Expected: 0, 1 and 40 line items. Unchanged after the rerun.

## 5. Tests

```bash
sf apex run test --target-org DocGen-Scratch --test-level RunLocalTests --result-format human --wait 20
```

These tests are written but have never run. Record the actual result in `docs/salesforce/test-status.md`.

## 6. Open the org and smoke-test

```bash
sf org open --target-org DocGen-Scratch
```

Open an `[DocGen Demo] Single line item` Opportunity and run **Generate Documents**. Check preview, download, save, and that a single file is linked. Record each result in `test-status.md`.

## Rollback

`sf project deploy start --manifest` with the previous package, or delete the scratch org (it expires after 7 days). Scratch orgs hold no production data.
