// Idempotency, retry and conflict behaviour of the save path. NOT YET RUN (see docs/salesforce/test-status.md).
@IsTest
private class DocGenFileServiceTest {

    @TestSetup
    static void seed() {
        DocGenTestData.build();
    }

    @IsTest
    static void repeatedSaveWithSameRequestCreatesOneFile() {
        Id oppId = [SELECT Id FROM Opportunity WHERE Name = '[DocGen Demo] Single line item' LIMIT 1].Id;
        String reqId = 'test-req-0001';
        DocGenFileService.SaveOutcome first = DocGenFileService.save(oppId, reqId, 'proposal-standard', Date.newInstance(2027, 1, 15),
            'Single line item', new DocGenFakes.FakeRenderer(), new DocGenFilesWriter());
        DocGenFileService.SaveOutcome second = DocGenFileService.save(oppId, reqId, 'proposal-standard', Date.newInstance(2027, 1, 15),
            'Single line item', new DocGenFakes.FakeRenderer(), new DocGenFilesWriter());
        System.assertEquals(false, first.replay);
        System.assertEquals(true, second.replay);
        System.assertEquals(first.contentDocumentId, second.contentDocumentId);
        System.assertEquals(1, [SELECT COUNT() FROM Document_Request__c WHERE Request_Key__c = :reqId]);
    }

    @IsTest
    static void fileFailureIsRetryableAndRetrySavesOnce() {
        Id oppId = [SELECT Id FROM Opportunity WHERE Name = '[DocGen Demo] Single line item' LIMIT 1].Id;
        String reqId = 'test-req-0002';
        try {
            DocGenFileService.save(oppId, reqId, 'proposal-standard', Date.newInstance(2027, 1, 15),
                'Single line item', new DocGenFakes.FakeRenderer(), new DocGenFakes.FailingWriter());
            System.assert(false, 'expected FILE_SERVICE_FAILED');
        } catch (DocGenContract.DocGenException e) {
            System.assertEquals(DocGenContract.ERR_FILE_SERVICE_FAILED, e.code);
            System.assertEquals(true, e.retryable);
        }
        System.assertEquals('Failed', [SELECT Status__c FROM Document_Request__c WHERE Request_Key__c = :reqId].Status__c);

        DocGenFileService.SaveOutcome retry = DocGenFileService.save(oppId, reqId, 'proposal-standard', Date.newInstance(2027, 1, 15),
            'Single line item', new DocGenFakes.FakeRenderer(), new DocGenFilesWriter());
        System.assertEquals(false, retry.replay);
        System.assertEquals('Saved', [SELECT Status__c FROM Document_Request__c WHERE Request_Key__c = :reqId].Status__c);
    }

    @IsTest
    static void requestIdReusedForAnotherRecordIsRefused() {
        Id one = [SELECT Id FROM Opportunity WHERE Name = '[DocGen Demo] Single line item' LIMIT 1].Id;
        Id forty = [SELECT Id FROM Opportunity WHERE Name LIKE '[DocGen Demo] Pagination%' LIMIT 1].Id;
        String reqId = 'test-req-0003';
        DocGenFileService.save(one, reqId, 'proposal-standard', Date.newInstance(2027, 1, 15),
            'Single line item', new DocGenFakes.FakeRenderer(), new DocGenFilesWriter());
        try {
            DocGenFileService.save(forty, reqId, 'proposal-standard', Date.newInstance(2027, 1, 15),
                'Pagination', new DocGenFakes.FakeRenderer(), new DocGenFilesWriter());
            System.assert(false, 'expected BAD_REQUEST');
        } catch (DocGenContract.DocGenException e) {
            System.assertEquals(DocGenContract.ERR_BAD_REQUEST, e.code);
        }
    }
}
