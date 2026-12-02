// Test doubles for the rendering and file seams. Tests only.
@IsTest
public class DocGenFakes {

    public class FakeRenderer implements DocGenRenderer {
        public Integer calls = 0;
        public Blob render(String templateId, Id recordId, Date generatedDate) {
            calls++;
            return Blob.valueOf('%PDF-1.4 synthetic test bytes');
        }
    }

    public class FailingRenderer implements DocGenRenderer {
        public Blob render(String templateId, Id recordId, Date generatedDate) {
            throw new DocGenContract.DocGenException(DocGenContract.ERR_RENDER_FAILED, 'boom', true);
        }
    }

    public class FailingWriter implements DocGenFileWriter {
        public DocGenContract.FileRef write(Id recordId, String requestId, String filename, Blob bytes) {
            throw new DocGenContract.DocGenException(DocGenContract.ERR_FILE_SERVICE_FAILED, 'simulated file-service failure', true);
        }
    }
}
