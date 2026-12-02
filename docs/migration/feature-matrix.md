# Composer feature and workflow matrix

**Source status:** no Composer export, button URL, Solution, template, reference PDF, or View Data workbook was supplied. Every row below is inferred from the brief, so each one is marked **Unverified**. Nothing here is a parity claim. Each row needs an owner, a fixture, and an acceptance test before its migration counts as complete (brief, "Full replacement").

Legend: **Local** = built in the local demo. **SF-src** = Apex/LWC source written, not run. **Pending** = not built.

| # | Observed feature (from brief) | Evidence | Owner | Fixture | Acceptance test | Local | SF-src | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F-01 | Launch from Opportunity record action | Brief | Platform | `[DocGen Demo]` Opportunities | Action appears on Opportunity, opens LWC | Pending (page at `?record=`) | Written | Quick action metadata unverified |
| F-02 | Template choice with a default | Brief | UX | registry | Default preselected; alternate selectable | Done | Written | Two templates; default `proposal-standard` |
| F-03 | Line-item table with totals | Brief (0/1/40 lines) | PDF | seed 0/1/40 | Totals equal independent calc | Done | Written | Totals match in local and Apex tests |
| F-04 | Pagination with repeated table header | Brief | PDF | seed 40 | 3 pages, header on each page | Done (text check) | Written | Visual check pending |
| F-05 | Preview before save, no file written | Brief | UX/Platform | any | No ContentVersion after preview | Done (e2e) | Written | Blob-URL preview to validate in sandbox |
| F-06 | Download PDF | Brief | UX | any | Downloaded file starts `%PDF-` | Done (e2e) | Written (anchor) | |
| F-07 | Explicit save to record as a Salesforce File | Brief | Platform | any | One ContentVersion linked to record | Done (local store) | Written | Link check pending in sandbox |
| F-08 | Repeated save, retry, concurrent duplicate do not duplicate | Brief | Platform/QA | any | One file after 5 concurrent saves | Done (e2e) | Written, not run | Race residual risk in `save-idempotency` note |
| F-09 | Failed save visible and recoverable | Brief | UX | file-failure fixture | Error + retry, then success | Done (e2e) | Written | |
| F-10 | Permission denial message | Brief | Platform | denied fixture | Restricted user sees access message | Done (e2e) | Written, not run | Exact code (ACCESS_DENIED vs NOT_FOUND) to verify |
| F-11 | Filename convention | Assumed | Analyst | any | Matches Composer's real rule | Done (own rule) | Written | **Unverified**: A-06 |
| F-12 | Conditional section | Brief | PDF | flag on/off | Section appears only when true | Done | Written (as discount rule) | D-07 mapping differs from fixture flag |
| F-13 | Special characters, long names, escaping | Brief | QA | special/long fixtures | Text preserved, markup escaped | Done | Written | |
| F-14 | Missing required field | Brief | Platform | missing-date fixture | Clear error, no render | Done | Written | |
| F-15 | Document packets (multi-document) | Brief, "special cases" | Analyst | none | Packet produces N files in order | Pending | Pending | Not in observed inputs |
| F-16 | Attachments added to the document | Brief, "special cases" | Analyst | none | Attachment included or not | Pending | Pending | Unknown |
| F-17 | Batch or background generation | Brief | Analyst | none | Queueable or batch job per record | Pending | Pending | Unknown |
| F-18 | Email the document | Brief | Analyst | none | Email dispatch | Pending | Pending | Needs separate authorization |
| F-19 | Writeback to record fields | Brief | Analyst | none | Field update on save | Pending | Pending | Unknown; side effects must be listed |
| F-20 | E-signature | Brief | Analyst | none | Envelope creation | Pending | Pending | Needs separate authorization |
| F-21 | Box or other destination | Brief | Analyst | none | File copied to destination | Pending | Pending | Box connector present but unused tonight |
| F-22 | Mobile path | Brief | UX | none | Mobile acceptance | Pending | Pending | Separate acceptance path |
| F-23 | Composer query/report aliases, data-source bindings | Brief | Analyst | none | Dataset names match | Pending | Pending | Needs View Data workbook |

Next step: list F-15 to F-23 from the org's Composer configuration (Solutions, buttons, and linked actions). Mark each as in use or not, then prioritise. Do not treat "not observed" as "not used".
