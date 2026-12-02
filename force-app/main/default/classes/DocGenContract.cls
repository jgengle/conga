// Contract v1.0.0. Mirrors renderer/src/contract.mjs, renderer/src/filename.mjs and renderer/templates/registry.json.
public with sharing class DocGenContract {
    public static final String CONTRACT_VERSION = '1.0.0';
    public static final String ERR_BAD_REQUEST = 'BAD_REQUEST';
    public static final String ERR_TEMPLATE_UNKNOWN = 'TEMPLATE_UNKNOWN';
    public static final String ERR_RECORD_NOT_FOUND = 'RECORD_NOT_FOUND';
    public static final String ERR_ACCESS_DENIED = 'ACCESS_DENIED';
    public static final String ERR_MISSING_REQUIRED = 'MISSING_REQUIRED';
    public static final String ERR_RENDER_FAILED = 'RENDER_FAILED';
    public static final String ERR_FILE_SERVICE_FAILED = 'FILE_SERVICE_FAILED';

    private static final String ACCENTS_FROM =
        'ÀÁÂÃÄÅÇÈÉÊËÌÍÎÏÑÒÓÔÕÖÙÚÛÜÝàáâãäåçèéêëìíîïñòóôõöùúûüýÿ';
    private static final String ACCENTS_TO =
        'AAAAAACEEEEIIIINOOOOOUUUUYaaaaaaceeeeiiiinooooouuuuyy';

    public class DocGenException extends Exception {
        public String code;
        public Boolean retryable;

        public DocGenException(String code, String message, Boolean retryable) {
            super(message);
            this.code = code;
            this.retryable = retryable;
        }
    }

    public class FileRef {
        public Id contentDocumentId;
        public Id contentVersionId;
    }

    public class Template {
        public String id;
        public String version;
        public String label;
        public String description;
        public Boolean isDefault;
        public String pageName;
        public Boolean requiresCloseDate;
    }

    public static List<Template> templates() {
        return new List<Template>{
            makeTemplate('proposal-standard', 'Standard proposal (line items)',
                'Full line-item table with repeated headers, discounts and totals.', true, 'DocGen_ProposalStandard', true),
            makeTemplate('proposal-summary', 'Summary proposal (totals only)',
                'One-page summary with totals and line count. No line table.', false, 'DocGen_ProposalSummary', false)
        };
    }

    public static Template template(String templateId) {
        for (Template t : templates()) {
            if (t.id.equals(templateId)) {
                return t;
            }
        }
        throw new DocGenException(ERR_TEMPLATE_UNKNOWN, 'Unknown template', false);
    }

    // Same rule as renderer/src/filename.mjs: <sanitised name>_<templateId>_<yyyymmdd>.pdf
    public static String buildFilename(String opportunityName, String templateId, Date generatedDate) {
        String base = asciiOnly(opportunityName == null ? '' : opportunityName);
        base = base.replaceAll('[^\\w\\s.-]', '').trim().replaceAll('\\s+', '_');
        if (base.length() > 60) {
            base = base.substring(0, 60);
        }
        if (String.isBlank(base)) {
            base = 'Document';
        }
        if (generatedDate == null) {
            return base + '_' + templateId + '.pdf';
        }
        String stamp = DateTime.newInstance(generatedDate.year(), generatedDate.month(), generatedDate.day()).format('yyyyMMdd');
        return base + '_' + templateId + '_' + stamp + '.pdf';
    }

    // Apex has no Unicode normalisation (NFKD). Common Latin accents are mapped explicitly.
    public static String asciiOnly(String value) {
        String s = value;
        for (Integer i = 0; i < ACCENTS_FROM.length(); i++) {
            s = s.replace(ACCENTS_FROM.substring(i, i + 1), ACCENTS_TO.substring(i, i + 1));
        }
        return s;
    }

    public static String money(Decimal amount) {
        return '$' + amount.setScale(2).format();
    }

    private static Template makeTemplate(String id, String label, String description, Boolean isDefault, String pageName, Boolean requiresCloseDate) {
        Template t = new Template();
        t.id = id;
        t.version = '1.0.0';
        t.label = label;
        t.description = description;
        t.isDefault = isDefault;
        t.pageName = pageName;
        t.requiresCloseDate = requiresCloseDate;
        return t;
    }
}
