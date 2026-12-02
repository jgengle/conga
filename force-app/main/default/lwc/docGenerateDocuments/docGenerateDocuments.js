// Generate Documents record action. Mirrors the local demo (web/app.js) state machine:
// template -> generate (no DML) -> preview -> download -> explicit save (confirm) -> saved | error | retry.
import { LightningElement, api, wire } from 'lwc';
import { CloseActionScreenEvent } from 'lightning/actions';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import LightningConfirm from 'lightning/confirm';
import getTemplates from '@salesforce/apex/DocGenController.getTemplates';
import generatePreview from '@salesforce/apex/DocGenController.generatePreview';
import savePdf from '@salesforce/apex/DocGenController.savePdf';

function todayIso() {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
}

function parseAuraError(error) {
    const raw = error?.body?.message ?? error?.message ?? '';
    try {
        const parsed = JSON.parse(raw);
        return { code: parsed.code, message: parsed.message, retryable: Boolean(parsed.retryable) };
    } catch (e) {
        return { code: 'UNKNOWN', message: 'Something went wrong. Try again.', retryable: true };
    }
}

export default class DocGenerateDocuments extends LightningElement {
    @api recordId;

    templates = [];
    templateId;
    busy = false;
    generating = false;
    errorMessage;
    canRetry = false;
    notice;
    preview; // { requestId, generatedDate, templateId, filename, previewUrl, lineCount, templateVersion }
    saving = false;
    saved;

    @wire(getTemplates)
    wiredTemplates({ data, error }) {
        if (data) {
            this.templates = data;
            this.templateId = (data.find((t) => t.isDefault) ?? data[0])?.id;
        } else if (error) {
            this.errorMessage = parseAuraError(error).message;
        }
    }

    get templateOptions() {
        return this.templates.map((t) => ({
            label: t.isDefault ? `${t.label} (default)` : t.label,
            value: t.id,
        }));
    }

    get hasPreview() {
        return Boolean(this.preview) && !this.generating;
    }

    get previewUrl() {
        return this.preview?.previewUrl;
    }

    get previewFilename() {
        return this.preview?.filename ?? 'document.pdf';
    }

    get previewTitle() {
        return this.preview ? `Preview of ${this.preview.filename}` : 'Document preview';
    }

    get previewMeta() {
        if (!this.preview) return '';
        return `${this.preview.filename} · ${this.preview.lineCount} line item(s) · template v${this.preview.templateVersion}`;
    }

    get saveDisabled() {
        return this.busy || Boolean(this.saved);
    }

    get saveLabel() {
        if (this.saved) return 'Saved to record';
        if (this.saving) return 'Saving…';
        return 'Save to record';
    }

    get savedFilename() {
        return this.saved?.filename ?? '';
    }

    handleTemplateChange(event) {
        const next = event.detail.value;
        if (next === this.templateId) return;
        this.templateId = next;
        if (this.preview) {
            this.clearPreview();
            this.notice = 'Template changed. Generate a new preview before you download or save.';
        }
    }

    clearPreview() {
        if (this.preview?.previewUrl) URL.revokeObjectURL(this.preview.previewUrl);
        this.preview = undefined;
        this.saved = undefined;
        this.errorMessage = undefined;
        this.canRetry = false;
    }

    async handleGenerate() {
        if (this.busy) return; // double-click guard
        this.busy = true;
        this.generating = true;
        this.errorMessage = undefined;
        this.notice = undefined;
        const requestId = crypto.randomUUID();
        const generatedDate = todayIso();
        try {
            const doc = await generatePreview({ recordId: this.recordId, templateId: this.templateId, generatedDate });
            this.clearPreview();
            this.preview = {
                requestId,
                generatedDate,
                templateId: this.templateId,
                filename: doc.filename,
                lineCount: doc.lineCount,
                templateVersion: doc.templateVersion,
                previewUrl: this.base64ToBlobUrl(doc.pdfBase64),
            };
        } catch (error) {
            const err = parseAuraError(error);
            this.errorMessage = err.message;
            this.canRetry = false;
        } finally {
            this.generating = false;
            this.busy = false;
        }
    }

    async handleSaveClick() {
        if (!this.preview || this.saveDisabled) return;
        const confirmed = await LightningConfirm.open({
            message: `Attach ${this.preview.filename} to this record as a PDF in Files?`,
            label: 'Save to record',
            variant: 'header',
            theme: 'default',
        });
        if (confirmed) {
            await this.save();
        }
    }

    handleRetrySave() {
        this.save();
    }

    async save() {
        if (this.saving || !this.preview) return; // double-click guard
        this.saving = true;
        this.busy = true;
        this.errorMessage = undefined;
        this.canRetry = false;
        try {
            // Same requestId on every attempt, so a retry after a lost response cannot create a second file.
            const result = await savePdf({
                recordId: this.recordId,
                templateId: this.preview.templateId,
                requestId: this.preview.requestId,
                generatedDate: this.preview.generatedDate,
            });
            this.saved = { filename: result.filename, replay: result.replay };
            this.dispatchEvent(new ShowToastEvent({ title: 'Document saved', message: result.filename, variant: 'success' }));
        } catch (error) {
            const err = parseAuraError(error);
            this.errorMessage = err.message;
            this.canRetry = err.retryable;
        } finally {
            this.saving = false;
            this.busy = false;
        }
    }

    handleCancel() {
        this.dispatchEvent(new CloseActionScreenEvent());
    }

    base64ToBlobUrl(b64) {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
        return URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    }

    disconnectedCallback() {
        if (this.preview?.previewUrl) URL.revokeObjectURL(this.preview.previewUrl);
    }
}
