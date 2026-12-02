# Two-minute demo script (local adapter)

Run `npm install && npm run serve`, then open <http://localhost:8080/?record=006SYN000000002AAA>.

| Time | Action | What to point out |
| --- | --- | --- |
| 0:00 | Open the record **[DocGen Demo] Single line item** | Record header; data is synthetic |
| 0:10 | Note the template list | Default **Standard proposal** is preselected (badge) |
| 0:20 | Click **Generate preview** | One generation, progress state, no file saved yet |
| 0:35 | Review the preview and meta line | Page count, line count, template version |
| 0:50 | Click **Download PDF** | Real PDF from headless Chromium print |
| 1:00 | Switch to **Summary proposal** | The preview clears and asks for a new one. No stale document is saved |
| 1:10 | Click **Save to record**, then **Cancel** | Nothing is saved until confirmed |
| 1:20 | Save again and confirm | Success banner. The button locks to prevent duplicates |
| 1:40 | Optional: open **File service retry** record | Failure shown, retry works, one file saved |

Talking points: explicit save, preview without side effects, default preselected, failure is visible and recoverable, and nothing in this demo calls Conga or Salesforce.

Label the demo accurately: **LOCAL ADAPTER**. It is not a Salesforce run.
