// Real PDF rendering via headless Chromium print (page.pdf). Local only; no external services.
import { chromium } from 'playwright';
import { DocGenError, ERROR } from './contract.mjs';

let browserPromise;

function getBrowser() {
  if (!browserPromise) {
    browserPromise = chromium.launch().catch((err) => {
      browserPromise = undefined;
      throw err;
    });
  }
  return browserPromise;
}

export async function closeRenderer() {
  if (browserPromise) {
    const b = await browserPromise.catch(() => null);
    browserPromise = undefined;
    if (b) await b.close();
  }
}

// Returns a Buffer containing a PDF. Throws RENDER_FAILED (retryable) on engine errors.
export async function renderPdf(html) {
  let page;
  try {
    const browser = await getBrowser();
    page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    return await page.pdf({
      format: 'Letter',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: '<span></span>',
      footerTemplate:
        '<div style="font-family:Helvetica,Arial,sans-serif;font-size:8px;color:#706e6b;width:100%;text-align:center;">' +
        'Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
      margin: { top: '0.6in', right: '0.6in', bottom: '0.8in', left: '0.6in' },
    });
  } catch (err) {
    throw new DocGenError(ERROR.RENDER_FAILED, `PDF rendering failed: ${err.message.split('\n')[0]}`, { retryable: true });
  } finally {
    if (page) await page.close().catch(() => {});
  }
}

// Counts pages from the PDF object structure (no extra dependency).
export function countPdfPages(buffer) {
  const text = buffer.toString('latin1');
  return (text.match(/\/Type\s*\/Page[^s]/g) ?? []).length;
}
