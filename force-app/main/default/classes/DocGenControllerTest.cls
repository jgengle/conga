// Aura entry points: preview has no side effects, save is idempotent, errors cross the boundary as JSON.
// NOT YET RUN (see docs/salesforce/test-status.md).
@IsTest
private class DocGenControllerTest {

    @TestSetup
    static void seed() {
        DocGenTestData.build();
    }

    @IsTest
    static void previewReturnsPdfAndWritesNothing() {
        Id oppId = [SELECT Id FROM Opportunity WHERE Name = '[DocGen Demo] Single line item' LIMIT 1].Id;
        DocGenController.renderer = new DocGenFakes.FakeRenderer();
        Map<String, Object> out = DocGenController.generatePreview(oppId, 'proposal-standard', '2027-01-15');
        System.assertEquals('Single_line_item_proposal-standard_20270115.pdf', out.get('filename'));
        System.assert(String.valueOf(out.get('pdfBase64')).length() > 0);
        System.assertEquals(0, [SELECT COUNT() FROM Document_Request__c]);
    }

    @IsTest
    static void saveIsIdempotentThroughTheController() {
        Id oppId = [SELECT Id FROM Opportunity WHERE Name = '[DocGen Demo] Single line item' LIMIT 1].Id;
        DocGenController.renderer = new DocGenFakes.FakeRenderer();
        DocGenController.fileWriter = new DocGenFilesWriter();
        Map<String, Object> a = DocGenController.savePdf(oppId, 'proposal-standard', 'ctrl-req-0001', '2027-01-15');
        Map<String, Object> b = DocGenController.savePdf(oppId, 'proposal-standard', 'ctrl-req-0001', '2027-01-15');
        System.assertEquals(false, a.get('replay'));
        System.assertEquals(true, b.get('replay'));
    }

    @IsTest
    static void unknownTemplateReachesClientAsCodedJson() {
        Id oppId = [SELECT Id FROM Opportunity WHERE Name = '[DocGen Demo] Single line item' LIMIT 1].Id;
        try {
            DocGenController.generatePreview(oppId, 'bogus-template', '2027-01-15');
            System.assert(false, 'expected an AuraHandledException');
        } catch (AuraHandledException e) {
            Map<String, Object> err = (Map<String, Object>) JSON.deserializeUntyped(e.getMessage());
            System.assertEquals('TEMPLATE_UNKNOWN', err.get('code'));
            System.assertEquals(false, err.get('retryable'));
        }
    }
}
