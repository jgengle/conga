// Controller for the two print-oriented Visualforce templates (renderAs="application/pdf").
public with sharing class DocGenPdfController {
    public DocGenRecordService.RecordView rec { get; private set; }

    public DocGenPdfController() {
        String raw = ApexPages.currentPage().getParameters().get('recordId');
        Id recordId;
        try {
            recordId = Id.valueOf(raw);
        } catch (Exception e) {
            throw new DocGenContract.DocGenException(DocGenContract.ERR_BAD_REQUEST, 'recordId is not valid', false);
        }
        rec = DocGenRecordService.load(recordId);
    }
}
