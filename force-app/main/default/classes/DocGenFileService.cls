// Save orchestration: idempotency through Document_Request__c (unique Request_Key__c), then one file write.
// Preview never calls this class. Save regenerates the PDF from the record, so no client bytes are trusted.
public with sharing class DocGenFileService {

    public class SaveOutcome {
        public Boolean replay;
        public Id contentDocumentId;
        public Id contentVersionId;
        public String filename;
    }

    private static final String STATUS_PENDING = 'Pending';
    private static final String STATUS_SAVED = 'Saved';
    private static final String STATUS_FAILED = 'Failed';

    public static SaveOutcome save(Id recordId, String requestId, String templateId, Date generatedDate,
            String opportunityName, DocGenRenderer renderer, DocGenFileWriter writer) {
        if (requestId == null || !Pattern.matches('[A-Za-z0-9-]{8,64}', requestId)) {
            throw new DocGenContract.DocGenException(DocGenContract.ERR_BAD_REQUEST, 'requestId must be 8-64 letters, digits or hyphens', false);
        }
        DocGenContract.Template tpl = DocGenContract.template(templateId);

        Document_Request__c dr = findRequest(requestId);
        if (dr != null) {
            assertSameTarget(dr, recordId, tpl.id);
            if (STATUS_SAVED.equals(dr.Status__c)) {
                return outcome(dr, true);
            }
        } else {
            dr = new Document_Request__c(
                Request_Key__c = requestId,
                Record__c = String.valueOf(recordId),
                Template_Id__c = tpl.id,
                Template_Version__c = tpl.version,
                Status__c = STATUS_PENDING
            );
            Database.SaveResult sr = Database.insert(dr, false, AccessLevel.USER_MODE);
            if (!sr.isSuccess()) {
                // A concurrent request won the unique key. Read its outcome instead of writing a second file.
                Document_Request__c winner = findRequest(requestId);
                if (winner == null) {
                    throw new DocGenContract.DocGenException(DocGenContract.ERR_FILE_SERVICE_FAILED, 'The file service did not respond. Nothing was saved. Retry the save.', true);
                }
                assertSameTarget(winner, recordId, tpl.id);
                if (STATUS_SAVED.equals(winner.Status__c)) {
                    return outcome(winner, true);
                }
                throw new DocGenContract.DocGenException(DocGenContract.ERR_FILE_SERVICE_FAILED, 'This document is already being saved. Try again in a moment.', true);
            }
        }

        Blob bytes;
        try {
            bytes = renderer.render(tpl.id, recordId, generatedDate);
        } catch (Exception e) {
            markFailed(dr);
            throw new DocGenContract.DocGenException(DocGenContract.ERR_RENDER_FAILED, 'PDF rendering failed. Retry the save.', true);
        }

        String filename = DocGenContract.buildFilename(opportunityName, tpl.id, generatedDate);
        try {
            DocGenContract.FileRef ref = writer.write(recordId, requestId, filename, bytes);
            dr.Status__c = STATUS_SAVED;
            dr.Filename__c = filename;
            dr.Content_Document_Id__c = String.valueOf(ref.contentDocumentId);
            dr.Content_Version_Id__c = String.valueOf(ref.contentVersionId);
            Database.SaveResult upd = Database.update(dr, false, AccessLevel.USER_MODE);
            if (!upd.isSuccess()) {
                throw new DocGenContract.DocGenException(DocGenContract.ERR_FILE_SERVICE_FAILED, 'The save could not be confirmed. Retry the save.', true);
            }
            return outcome(dr, false);
        } catch (DocGenContract.DocGenException e) {
            markFailed(dr);
            throw e;
        } catch (Exception e) {
            markFailed(dr);
            throw new DocGenContract.DocGenException(DocGenContract.ERR_FILE_SERVICE_FAILED, 'The file service did not respond. Nothing was saved. Retry the save.', true);
        }
    }

    private static Document_Request__c findRequest(String requestId) {
        List<Document_Request__c> rows = [
            SELECT Id, Request_Key__c, Record__c, Template_Id__c, Template_Version__c, Status__c,
                Filename__c, Content_Document_Id__c, Content_Version_Id__c
            FROM Document_Request__c
            WHERE Request_Key__c = :requestId
            WITH USER_MODE
            LIMIT 1
        ];
        return rows.isEmpty() ? null : rows[0];
    }

    private static void assertSameTarget(Document_Request__c dr, Id recordId, String templateId) {
        if (!String.valueOf(recordId).equals(dr.Record__c) || !templateId.equals(dr.Template_Id__c)) {
            throw new DocGenContract.DocGenException(DocGenContract.ERR_BAD_REQUEST, 'requestId was already used for a different record or template', false);
        }
    }

    private static SaveOutcome outcome(Document_Request__c dr, Boolean replay) {
        SaveOutcome o = new SaveOutcome();
        o.replay = replay;
        o.filename = dr.Filename__c;
        o.contentDocumentId = String.isBlank(dr.Content_Document_Id__c) ? null : (Id) dr.Content_Document_Id__c;
        o.contentVersionId = String.isBlank(dr.Content_Version_Id__c) ? null : (Id) dr.Content_Version_Id__c;
        return o;
    }

    private static void markFailed(Document_Request__c dr) {
        try {
            if (dr.Id != null) {
                dr.Status__c = STATUS_FAILED;
                Database.update(dr, false, AccessLevel.USER_MODE);
            }
        } catch (Exception ignored) {
            // The original error is more useful to the user than a status-write failure.
        }
    }
}
