# Asset manifest and source-parity inputs

## Received tonight

| Asset | Path / source | Use |
| --- | --- | --- |
| Salesforce DX starter (project, scratch definition, seed script, README) | Uploaded zip, copied to `sfdx-project.json`, `config/`, `scripts/apex/`, `docs/salesforce/starter-README.md` | Scratch-org setup. Synthetic only |

## Not received (needed for source parity)

| Asset | Why it matters | Owner | Status |
| --- | --- | --- | --- |
| Composer template (DOCX or Composer source) for each live template | Layout targets, tokens, conditions | Analyst | Missing |
| Redacted known-good Conga PDF for each template | Reference output for page and text comparison | Analyst | Missing |
| Record type, object, launch path (button, quick action, or URL) | Which entry points to replace | Analyst | Missing |
| Composer Solution or button URL, secrets removed | Parameters, defaults, side effects | Analyst | Missing |
| Linked SOQL or report definitions and aliases | Data selection and dataset names | Analyst | Missing |
| Matching fixture data (safe) | Proves business behaviour | Analyst | Missing |
| View Data workbook, if one exists | Dataset names and merge-field bindings | Analyst | Missing |
| Downstream action details (email, writeback, signing, Box) | Feature parity beyond generation | Analyst | Missing |
| Dev Hub login for the dedicated org | Scratch-org creation and validation | Operator | Blocked (see deploy-and-seed) |

Record each missing item with its owner and impact. Do not block tonight's run on them.
