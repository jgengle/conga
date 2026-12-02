// Rendering seam. The production implementation renders a Visualforce page to PDF with no DML.
// Tests substitute a fake. The local demo renderer (renderer/) sits behind the same contract.
public interface DocGenRenderer {
    Blob render(String templateId, Id recordId, Date generatedDate);
}
