// Loads the versioned template registry. Templates are admin configuration, never user input.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DocGenError, ERROR } from './contract.mjs';

const TEMPLATE_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'templates');

let cache;

export function loadRegistry(dir = TEMPLATE_DIR) {
  if (cache && dir === TEMPLATE_DIR) return cache;
  const reg = JSON.parse(readFileSync(join(dir, 'registry.json'), 'utf8'));
  const templates = reg.templates.map((t) => ({
    ...t,
    source: readFileSync(join(dir, t.file), 'utf8'),
  }));
  const defaults = templates.filter((t) => t.isDefault);
  if (defaults.length !== 1) throw new Error('Registry must declare exactly one default template');
  const loaded = { contractVersion: reg.contractVersion, templates };
  if (dir === TEMPLATE_DIR) cache = loaded;
  return loaded;
}

export function listTemplates() {
  return loadRegistry().templates.map(({ id, version, label, description, isDefault }) => ({
    id,
    version,
    label,
    description,
    isDefault,
  }));
}

export function getTemplate(templateId) {
  const t = loadRegistry().templates.find((x) => x.id === templateId);
  if (!t) throw new DocGenError(ERROR.TEMPLATE_UNKNOWN, `Unknown template "${templateId}"`, { details: { templateId } });
  return t;
}

export function defaultTemplate() {
  return loadRegistry().templates.find((t) => t.isDefault);
}
