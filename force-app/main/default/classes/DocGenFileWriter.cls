// Persistence seam for the saved PDF. The production implementation writes a Salesforce File linked to the record.
public interface DocGenFileWriter {
    DocGenContract.FileRef write(Id recordId, String requestId, String filename, Blob bytes);
}
