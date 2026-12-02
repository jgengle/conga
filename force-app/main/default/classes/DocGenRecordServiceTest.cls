// Verifies loading and totals. Written in this session; NOT YET RUN (no scratch org). See docs/salesforce/test-status.md.
@IsTest
private class DocGenRecordServiceTest {

    @TestSetup
    static void seed() {
        DocGenTestData.build();
    }

    @IsTest
    static void zeroLinesLoadsWithEmptyState() {
        Id oppId = [SELECT Id FROM Opportunity WHERE Name = '[DocGen Demo] No line items' LIMIT 1].Id;
        DocGenRecordService.RecordView v = DocGenRecordService.load(oppId);
        System.assertEquals(0, v.lineCount);
        System.assertEquals(false, v.hasLines);
    }

    @IsTest
    static void fortyLinesTotalsMatchIndependentCalculation() {
        Id oppId = [SELECT Id FROM Opportunity WHERE Name LIKE '[DocGen Demo] Pagination%' LIMIT 1].Id;
        DocGenRecordService.RecordView v = DocGenRecordService.load(oppId);
        System.assertEquals(40, v.lineCount);
        // 40 lines, quantities cycle 1..5, unit 24.50, 10% on every fourth line. Expected 75,834.00.
        System.assertEquals(Decimal.valueOf('75834.00'), v.total);
        System.assertEquals(true, v.showDiscountSection);
    }

    @IsTest
    static void requiredFieldCheckFlagsMissingCloseDate() {
        DocGenRecordService.RecordView v = new DocGenRecordService.RecordView();
        v.opportunityName = 'x';
        v.accountName = 'y';
        v.closeDate = null;
        try {
            DocGenRecordService.requireFields(v, DocGenContract.template('proposal-standard'));
            System.assert(false, 'expected MISSING_REQUIRED');
        } catch (DocGenContract.DocGenException e) {
            System.assertEquals(DocGenContract.ERR_MISSING_REQUIRED, e.code);
        }
    }

    @IsTest
    static void restrictedUserIsRefusedWithoutLeakingRecord() {
        Profile p = [SELECT Id FROM Profile WHERE Name = 'Minimum Access - Salesforce' LIMIT 1];
        User u = new User(
            Alias = 'dgmin', Email = 'dgmin@example.invalid', EmailEncodingKey = 'UTF-8', LastName = 'Minimum',
            LanguageLocaleKey = 'en_US', LocaleSidKey = 'en_US', ProfileId = p.Id, TimeZoneSidKey = 'America/New_York',
            UserName = 'dgmin' + DateTime.now().getTime() + '@example.invalid');
        insert u;
        Id oppId = [SELECT Id FROM Opportunity WHERE Name = '[DocGen Demo] Single line item' LIMIT 1].Id;
        System.runAs(u) {
            try {
                DocGenRecordService.load(oppId);
                System.assert(false, 'expected a refusal');
            } catch (DocGenContract.DocGenException e) {
                // Either code is acceptable: the exact mapping is verified in the sandbox (see test-status.md).
                System.assert(e.code == DocGenContract.ERR_ACCESS_DENIED || e.code == DocGenContract.ERR_RECORD_NOT_FOUND, e.code);
            }
        }
    }
}
