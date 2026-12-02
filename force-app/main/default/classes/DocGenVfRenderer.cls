// Production PDF path: a print-oriented Visualforce page rendered by the platform (PageReference.getContentAsPDF).
// Not callable in tests; DocGenController.renderer is swapped for a fake there.
public with sharing class DocGenVfRenderer implements DocGenRenderer {
    public Blob render(String templateId, Id recordId, Date generatedDate) {
        DocGenContract.Template tpl = DocGenContract.template(templateId);
        PageReference pr = tpl.pageName == 'DocGen_ProposalSummary'
            ? Page.DocGen_ProposalSummary
            : Page.DocGen_ProposalStandard;
        pr.getParameters().put('recordId', String.valueOf(recordId));
        pr.getParameters().put('templateId', tpl.id);
        pr.getParameters().put('generatedDate', String.valueOf(generatedDate));
        return pr.getContentAsPDF();
    }
}
