// Output filename rule (assumption A-06 in docs/migration/assumptions.md; Composer's real rule is unverified).
// Pattern: <OpportunityNameSanitised>_<templateId>_<yyyymmdd>.pdf
export function buildFilename({ opportunityName, templateId, generatedDate }) {
  const base =
    String(opportunityName ?? '')
      .normalize('NFKD')
      .replace(/[^\w\s.-]/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 60) || 'Document';
  const date = String(generatedDate ?? '').replace(/-/g, '');
  return date ? `${base}_${templateId}_${date}.pdf` : `${base}_${templateId}.pdf`;
}
