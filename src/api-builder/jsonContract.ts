import Ajv from 'ajv';
import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';

/** Browser counterpart of the server's non-coercing, local-only contract check. */
function previewValidator(value: unknown, schema: Record<string, unknown>) {
  const text = JSON.stringify(schema);
  if (text.length > 512 * 1024 || new TextEncoder().encode(JSON.stringify(value)).length > 2 * 1024 * 1024) throw new Error('JSON 超过校验预算。');
  const pending: Array<{ value: unknown; depth: number; schema: boolean }> = [{ value: schema, depth: 0, schema: true }, { value, depth: 0, schema: false }];
  let count = 0;
  while (pending.length) {
    const current = pending.pop()!;
    if (++count > 100000 || current.depth > 64) throw new Error('JSON 超过节点或深度预算。');
    if (current.value && typeof current.value === 'object') {
      for (const [key, child] of Object.entries(current.value)) {
        if (current.schema && key === '$ref' && (typeof child !== 'string' || !child.startsWith('#'))) throw new Error('契约只允许本地引用。');
        pending.push({ value: child, depth: current.depth + 1, schema: current.schema });
      }
    }
  }
  const Constructor = typeof schema.$schema === 'string' && schema.$schema.includes('2020-12') ? Ajv2020 : Ajv;
  const ajv = new Constructor({ strict: false, allErrors: false, ownProperties: true, coerceTypes: false, useDefaults: false, removeAdditional: false });
  addFormats(ajv); ajv.addFormat('binary', true); ajv.addFormat('password', true);
  return ajv.compile(schema);
}

export function checkPreviewContract(value: unknown, schema: Record<string, unknown>) {
  const validate = previewValidator(value, schema);
  if (!validate(value)) throw new Error(`JSON 契约不匹配：${validate.errors?.[0]?.instancePath ?? ''} ${validate.errors?.[0]?.keyword ?? ''}`);
  return value;
}

export function filterPreviewCollection(value: unknown, schema: Record<string, unknown>, maxItems = 1000) {
  if (!Number.isSafeInteger(maxItems) || maxItems < 1 || maxItems > 10000) throw new Error('集合预算必须为1至10000。');
  checkPreviewContract(value, { type: 'array', maxItems });
  const validate = previewValidator(value, schema);
  return (value as unknown[]).filter(item => validate(item));
}
