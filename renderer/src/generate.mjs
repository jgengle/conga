// Generate = merge + render. Pure with respect to storage: no files or records are written here.
import { mergeDocument } from './merge.mjs';
import { buildFilename } from './filename.mjs';
import { getTemplate } from './templates.mjs';
import { renderPdf, countPdfPages } from './render.mjs';

export async function generateDocument({ record, templateId, generatedDate, requestId }) {
  const template = getTemplate(templateId);
  const html = mergeDocument({ template, source: template.source, record, generatedDate });
  const bytes = await renderPdf(html);
  const filename = buildFilename({
    opportunityName: record.opportunity?.name,
    templateId,
    generatedDate,
  });
  return {
    requestId,
    recordId: record.id,
    templateId,
    templateVersion: template.version,
    filename,
    bytes,
    pageCount: countPdfPages(bytes),
    lineCount: record.lines?.length ?? 0,
  };
}
