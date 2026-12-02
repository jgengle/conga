// Generate Documents — local demo client. Implements the click path from the brief:
// record -> template (default preselected) -> generate -> preview -> download -> explicit save.
// Talks to the local server only. Synthetic data only.

const app = document.getElementById('app');
const dialog = document.getElementById('confirm');
const confirmText = document.getElementById('confirm-text');
const confirmOk = document.getElementById('confirm-ok');
const confirmCancel = document.getElementById('confirm-cancel');

const state = {
  templates: [],
  defaultTemplateId: null,
  templateId: null,
  record: null,
  recordError: null,
  generating: false,
  genError: null,
  preview: null, // { requestId, generatedDate, templateId, filename, url, pageCount, lineCount, templateVersion }
  saving: false,
  saveError: null,
  saved: null, // result of the last successful save for the current preview
  notice: null,
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const todayIso = () => {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};

async function api(path, body) {
  const res = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error?.message ?? `HTTP ${res.status}`);
    err.code = data?.error?.code ?? 'HTTP_ERROR';
    err.retryable = Boolean(data?.error?.retryable);
    throw err;
  }
  return data;
}

function base64ToBlobUrl(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
}

function errorBanner(testid, message, retryable) {
  const retry = retryable ? `<button class="btn btn-brand" data-action="retry-save" data-testid="save-retry">Retry save</button>` : '';
  return `<div class="banner banner-error" role="alert" data-testid="${testid}"><div>${esc(message)}</div>${retry ? `<div class="actions">${retry}</div>` : ''}</div>`;
}

function renderList(records) {
  app.innerHTML = `
    <section class="card" aria-labelledby="list-title">
      <h1 id="list-title" style="font-size:20px;margin:0 0 4px">Opportunities</h1>
      <p class="muted" style="margin:0 0 12px">Choose a record to open Generate Documents.</p>
      <ul class="records" data-testid="record-list">
        ${records
          .map(
            (r) => `<li>
              <div><div class="rec-name">${esc(r.name)}</div><div class="muted">${esc(r.accountName)} · ${r.lineCount} line item(s)${r.access === 'denied' ? ' · restricted' : ''}</div></div>
              <a class="btn" href="?record=${encodeURIComponent(r.id)}" data-testid="open-record" data-record-id="${esc(r.id)}">Generate Documents</a>
            </li>`,
          )
          .join('')}
      </ul>
    </section>`;
}

function renderRecord() {
  const r = state.record;
  const p = state.preview;
  const templateOptions = state.templates
    .map((t) => {
      const checked = t.id === state.templateId ? 'checked' : '';
      const selected = t.id === state.templateId ? 'selected' : '';
      return `<label class="template-option ${selected}">
        <input type="radio" name="template" value="${esc(t.id)}" ${checked} data-testid="template-option" data-template-id="${esc(t.id)}">
        <span><span class="label">${esc(t.label)}</span>${t.isDefault ? '<span class="badge">Default</span>' : ''}<br><span class="muted">${esc(t.description)}</span></span>
      </label>`;
    })
    .join('');

  let previewBlock = '';
  if (state.generating) {
    previewBlock = `<div role="status" data-testid="generating"><div>Generating PDF…</div><div class="progress" aria-hidden="true"><div></div></div></div>`;
  } else if (p) {
    const saveDisabled = state.saving || state.saved ? 'disabled' : '';
    const saveLabel = state.saved ? 'Saved to record' : state.saving ? 'Saving…' : 'Save to record';
    previewBlock = `
      <h2 id="preview-heading" tabindex="-1">Preview</h2>
      <iframe class="preview" title="Preview of ${esc(p.filename)}" src="${p.url}" data-testid="preview"></iframe>
      <p class="meta-line" data-testid="preview-meta">${esc(p.filename)} · ${p.pageCount} page(s) · ${p.lineCount} line item(s) · template v${esc(p.templateVersion)}</p>
      <div class="actions">
        <a class="btn" href="${p.url}" download="${esc(p.filename)}" data-testid="download">Download PDF</a>
        <button class="btn btn-brand" data-action="open-save" data-testid="save-open" ${saveDisabled}>${saveLabel}</button>
      </div>
      <p class="muted" style="font-size:13px">Save attaches this PDF to the record in Files. Nothing is saved until you confirm.</p>`;
  }

  const notice = state.notice ? `<div class="banner banner-info" role="status" data-testid="notice">${esc(state.notice)}</div>` : '';
  const genError = state.genError ? errorBanner('generate-error', state.genError.message, state.genError.retryable) : '';
  const saveOk = state.saved
    ? `<div class="banner banner-ok" role="status" data-testid="save-success">Saved to Files as ${esc(state.saved.filename)}.${state.saved.replay ? ' This save was already recorded, so no second file was created.' : ''}</div>`
    : '';
  const saveErr = state.saveError ? errorBanner('save-error', state.saveError.message, state.saveError.retryable) : '';

  app.innerHTML = `
    <nav class="crumb"><button class="btn-link" data-action="back" data-testid="back">← All opportunities</button></nav>
    <section class="card record-head" aria-labelledby="rec-title">
      <div class="muted">Opportunity</div>
      <h1 id="rec-title" data-testid="record-name">${esc(r.name)}</h1>
      <div class="muted">${esc(r.accountName)} · ${r.lineCount} line item(s)</div>
    </section>
    ${notice}
    <section class="card" aria-labelledby="tpl-title">
      <h2 id="tpl-title">1. Choose a template</h2>
      <div class="templates" role="radiogroup" aria-labelledby="tpl-title">${templateOptions}</div>
      <div class="actions">
        <button class="btn btn-brand" data-action="generate" data-testid="generate" ${state.generating ? 'disabled' : ''}>Generate preview</button>
      </div>
      ${genError}
    </section>
    <section class="card" aria-label="Preview and save">
      ${previewBlock || '<p class="muted">Generate a preview to review the document before you download or save it.</p>'}
      ${saveOk}
      ${saveErr}
    </section>`;

}

function renderRecordError() {
  const e = state.recordError;
  app.innerHTML = `
    <nav class="crumb"><button class="btn-link" data-action="back" data-testid="back">← All opportunities</button></nav>
    <section class="card" aria-labelledby="err-title">
      <h1 id="err-title" style="font-size:20px;margin:0 0 6px">Documents unavailable</h1>
      ${errorBanner('record-error', e.message, false)}
    </section>`;
}

function render() {
  if (state.recordError) return renderRecordError();
  if (state.record) return renderRecord();
  return undefined;
}

function clearPreview(reason) {
  if (state.preview) URL.revokeObjectURL(state.preview.url);
  state.preview = null;
  state.saved = null;
  state.saveError = null;
  state.notice = reason ?? null;
}

async function generate() {
  if (state.generating) return; // double-click guard
  state.generating = true;
  state.genError = null;
  state.notice = null;
  render();
  const requestId = crypto.randomUUID();
  const generatedDate = todayIso();
  try {
    const doc = await api('/api/generate', {
      recordId: state.record.id,
      templateId: state.templateId,
      requestId,
      generatedDate,
    });
    clearPreview();
    state.preview = {
      requestId,
      generatedDate,
      templateId: state.templateId,
      filename: doc.filename,
      url: base64ToBlobUrl(doc.pdfBase64),
      pageCount: doc.pageCount,
      lineCount: doc.lineCount,
      templateVersion: doc.templateVersion,
    };
  } catch (err) {
    state.genError = { message: err.message, retryable: err.retryable };
  } finally {
    state.generating = false;
    render();
    if (state.preview) document.getElementById('preview-heading')?.focus();
  }
}

function openSaveDialog() {
  if (!state.preview || state.saving || state.saved) return;
  confirmText.textContent = `Attach ${state.preview.filename} to ${state.record.name} as a PDF in Files. Preview the document first if you have not already.`;
  dialog.showModal();
  confirmOk.focus();
}

async function save() {
  if (state.saving || !state.preview) return; // double-click guard
  state.saving = true;
  state.saveError = null;
  render();
  const p = state.preview;
  try {
    // Same requestId on every attempt, so a retry after a lost response cannot create a second file.
    const result = await api('/api/save', {
      recordId: state.record.id,
      templateId: p.templateId,
      requestId: p.requestId,
      generatedDate: p.generatedDate,
    });
    state.saved = result;
  } catch (err) {
    state.saveError = { message: err.message, retryable: err.retryable };
  } finally {
    state.saving = false;
    render();
    document.querySelector('[data-testid="save-success"], [data-testid="save-error"]')?.setAttribute('tabindex', '-1');
  }
}

async function openRecord(recordId) {
  state.record = null;
  state.recordError = null;
  clearPreview();
  state.genError = null;
  try {
    const [tpl, rec] = await Promise.all([api('/api/templates'), api(`/api/records/${encodeURIComponent(recordId)}`)]);
    state.templates = tpl.templates;
    state.defaultTemplateId = tpl.defaultTemplateId;
    state.templateId = tpl.defaultTemplateId;
    state.record = rec;
  } catch (err) {
    state.recordError = {
      message: err.code === 'ACCESS_DENIED' ? err.message : err.code === 'RECORD_NOT_FOUND' ? 'Record not found or not available to you.' : err.message,
    };
  }
  render();
}

async function route() {
  const id = new URLSearchParams(location.search).get('record');
  if (id) {
    await openRecord(id);
    return;
  }
  state.record = null;
  state.recordError = null;
  const { records } = await api('/api/records');
  renderList(records);
}

app.addEventListener('change', (e) => {
  const t = e.target;
  if (t.matches('input[name="template"]')) {
    if (state.templateId === t.value) return;
    state.templateId = t.value;
    const hadPreview = Boolean(state.preview);
    clearPreview(hadPreview ? 'Template changed. Generate a new preview before you download or save.' : null);
    render();
  }
});

app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  if (action === 'generate') generate();
  if (action === 'open-save') openSaveDialog();
  if (action === 'retry-save') save();
  if (action === 'back') {
    history.pushState({}, '', location.pathname);
    route();
  }
});

app.addEventListener('click', (e) => {
  const link = e.target.closest('[data-testid="open-record"]');
  if (!link) return;
  e.preventDefault();
  history.pushState({}, '', link.getAttribute('href'));
  route();
});

confirmCancel.addEventListener('click', () => dialog.close());
confirmOk.addEventListener('click', () => {
  dialog.close();
  save();
});

window.addEventListener('popstate', route);

route().catch((err) => {
  state.recordError = { message: err.message };
  render();
});
