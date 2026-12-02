@IsTest
private class DocGenContractTest {

    @IsTest
    static void filenameMatchesRendererRule() {
        String name = 'O’Brien & Sons <Ltd> "Pilot" Café Ñandú';
        System.assertEquals('OBrien_Sons_Ltd_Pilot_Cafe_Nandu_proposal-standard_20270115.pdf',
            DocGenContract.buildFilename(name, 'proposal-standard', Date.newInstance(2027, 1, 15)));
    }

    @IsTest
    static void filenameFallsBackWhenBlankAndTruncates() {
        System.assertEquals('Document_x.pdf', DocGenContract.buildFilename('', 'x', null));
        String longName = 'a';
        for (Integer i = 0; i < 199; i++) { longName += 'a'; }
        System.assertEquals(60, DocGenContract.buildFilename(longName, 'x', null).substringBefore('_x').length());
    }

    @IsTest
    static void unknownTemplateIsRefused() {
        try {
            DocGenContract.template('nope-template');
            System.assert(false, 'expected TEMPLATE_UNKNOWN');
        } catch (DocGenContract.DocGenException e) {
            System.assertEquals(DocGenContract.ERR_TEMPLATE_UNKNOWN, e.code);
        }
    }

    @IsTest
    static void exactlyOneDefaultTemplate() {
        Integer defaults = 0;
        for (DocGenContract.Template t : DocGenContract.templates()) {
            if (t.isDefault) { defaults++; }
        }
        System.assertEquals(1, defaults);
        System.assertEquals('proposal-standard', DocGenContract.template('proposal-standard').id);
    }
}
