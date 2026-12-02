// Lightning entry points for the Generate Documents record action.
// Errors cross the Aura boundary as JSON in the AuraHandledException message: {code, message, retryable}.
public with sharing class DocGenController {

    @TestVisible private static DocGenRenderer renderer = new DocGenVfRenderer();
    @TestVisible private static DocGenFileWriter fileWriter = new DocGenFilesWriter();

    @AuraEnabled(cacheable=true)
    public static List<DocGenContract.Template> getTemplates() {
        return DocGenContract.templates();
    }

    // Preview: no DML. Returns base64 PDF bytes for a client-side preview and download.
    @AuraEnabled
    public static Map<String, Object> generatePreview(Id recordId, String templateId, String generatedDate) {
        try {
            DocGenContract.Template tpl = DocGenContract.template(templateId);
            Date d = parseDate(generatedDate);
            DocGenRecordService.RecordView view = DocGenRecordService.load(recordId);
            DocGenRecordService.requireFields(view, tpl);
            Blob pdf = renderer.render(tpl.id, recordId, d);
            return new Map<String, Object>{
                'filename' => DocGenContract.buildFilename(view.opportunityName, tpl.id, d),
                'templateVersion' => tpl.version,
                'lineCount' => view.lineCount,
                'pdfBase64' => EncodingUtil.base64Encode(pdf)
            };
        } catch (DocGenContract.DocGenException e) {
            throw toAura(e);
        } catch (Exception e) {
            throw toAura(new DocGenContract.DocGenException(DocGenContract.ERR_RENDER_FAILED, 'PDF rendering failed. Try again.', true));
        }
    }

    // Save: regenerates from the record, then writes once per requestId.
    @AuraEnabled
    public static Map<String, Object> savePdf(Id recordId, String templateId, String requestId, String generatedDate) {
        try {
            DocGenContract.Template tpl = DocGenContract.template(templateId);
            Date d = parseDate(generatedDate);
            DocGenRecordService.RecordView view = DocGenRecordService.load(recordId);
            DocGenRecordService.requireFields(view, tpl);
            DocGenFileService.SaveOutcome o = DocGenFileService.save(recordId, requestId, tpl.id, d,
                view.opportunityName, renderer, fileWriter);
            return new Map<String, Object>{
                'status' => 'saved',
                'replay' => o.replay,
                'contentDocumentId' => o.contentDocumentId,
                'filename' => o.filename
            };
        } catch (DocGenContract.DocGenException e) {
            throw toAura(e);
        } catch (Exception e) {
            throw toAura(new DocGenContract.DocGenException(DocGenContract.ERR_FILE_SERVICE_FAILED, 'The file service did not respond. Nothing was saved. Retry the save.', true));
        }
    }

    private static Date parseDate(String value) {
        try {
            return Date.valueOf(value);
        } catch (Exception e) {
            throw new DocGenContract.DocGenException(DocGenContract.ERR_BAD_REQUEST, 'generatedDate must be YYYY-MM-DD', false);
        }
    }

    private static AuraHandledException toAura(DocGenContract.DocGenException e) {
        String payload = JSON.serialize(new Map<String, Object>{
            'code' => e.code,
            'message' => e.getMessage(),
            'retryable' => e.retryable
        });
        AuraHandledException ex = new AuraHandledException(payload);
        ex.setMessage(payload);
        return ex;
    }
}
