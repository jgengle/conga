// Writes the PDF as a Salesforce File (ContentVersion) first-published to the source record.
// Idempotent on requestId: the marker is stored in ContentVersion.Description, and an existing marker is reused.
// Residual risk (documented in docs/salesforce/save-idempotency.md): two first-writes racing inside the same
// millisecond can both pass the marker check. The Document_Request__c unique key closes that gap at the status row.
public with sharing class DocGenFilesWriter implements DocGenFileWriter {

    public DocGenContract.FileRef write(Id recordId, String requestId, String filename, Blob bytes) {
        String marker = 'docgen:' + requestId;

        List<ContentVersion> prior = [
            SELECT Id, ContentDocumentId
            FROM ContentVersion
            WHERE Description = :marker AND IsLatest = true
            WITH USER_MODE
            LIMIT 1
        ];
        DocGenContract.FileRef ref = new DocGenContract.FileRef();
        if (!prior.isEmpty()) {
            ref.contentVersionId = prior[0].Id;
            ref.contentDocumentId = prior[0].ContentDocumentId;
            return ref;
        }

        ContentVersion cv = new ContentVersion(
            Title = filename.substringBeforeLast('.'),
            PathOnClient = filename,
            VersionData = bytes,
            FirstPublishLocationId = recordId,
            Description = marker
        );
        Database.SaveResult sr = Database.insert(cv, false, AccessLevel.USER_MODE);
        if (!sr.isSuccess()) {
            throw new DocGenContract.DocGenException(DocGenContract.ERR_FILE_SERVICE_FAILED,
                'The file service did not respond. Nothing was saved. Retry the save.', true);
        }
        ContentVersion created = [
            SELECT ContentDocumentId FROM ContentVersion WHERE Id = :sr.getId() WITH USER_MODE LIMIT 1
        ];
        ref.contentVersionId = sr.getId();
        ref.contentDocumentId = created.ContentDocumentId;
        return ref;
    }
}
