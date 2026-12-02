# Save idempotency (Salesforce path)

Requirement (brief): a repeated Save, a network retry after commit, or concurrent duplicate requests must not create duplicate files. A failed save must be visible and recoverable.

## Design

1. The client creates one `requestId` per preview. Every save attempt for that preview reuses it (retries included).
2. `DocGenFileService.save` first looks up `Document_Request__c` by `Request_Key__c` (unique external id).
   - Existing and `Saved`: return `replay = true` with the stored ids. No write.
   - Existing and for a different record or template: `BAD_REQUEST`.
   - Missing: insert a `Pending` row. A unique-key violation means a concurrent request won. Its outcome is read back instead of writing again.
3. Regenerate the PDF from the record and template. Then write through `DocGenFileWriter`.
4. `DocGenFilesWriter` checks for an existing `ContentVersion` whose Description is `docgen:<requestId>`. If found, it returns that file. This covers a commit that succeeded but whose status update failed.
5. On success, set the row to `Saved` with the ids. On failure, set it to `Failed`, which is retryable. Nothing is written on failure.

## Residual risk (must be tested in the sandbox)

- **Race inside step 4:** two first-writes that both miss the Description check at the same moment can each insert a file. Step 2 prevents this for concurrent *saves through the status row*, because only one insert of the unique key succeeds. Step 4 only covers the retry case. Treat a true double-insert as a defect until a sandbox test proves it cannot happen.
- **Filter support:** SOQL on `ContentVersion.Description` may not be filterable in every org. If it is not, step 4 must move to `ContentDocumentLink` or a Files-specific key.
- **Status row left `Pending`** after a crash mid-write: a retry proceeds because `Pending` is not treated as in progress. A concurrent Pending row can therefore race as described above.

## Local equivalent

`server/server.mjs` implements steps 1, 2 and 5 with an in-memory lock (`inFlight`) and the ledger file `output/demo/saved/ledger.json`. Tests: `repeated save with the same requestId`, `concurrent duplicate saves`, and `requestId reused for a different record`.
