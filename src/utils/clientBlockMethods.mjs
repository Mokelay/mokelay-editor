// Shared by the IDE and document importer; no Vue/runtime dependencies.
export const methodEditorNames = ['MActionValueEditor', 'MActionFormValuesEditor'];
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => typeof value === 'string' ? value.trim() : '';

export function normalizeClientBlockMethods(value) {
  const seen = new Set();
  return (Array.isArray(value) ? value : []).flatMap(method => {
    if (!record(method) || !text(method.name) || seen.has(text(method.name))) return [];
    const name = text(method.name);
    seen.add(name);
    // Old string signatures remain unknown, never misrepresented as no arguments.
    const params = Array.isArray(method.params) && method.params.every(p => record(p) && text(p.name))
      ? method.params.map(p => ({ ...p, name: text(p.name), label: text(p.label) || text(p.name),
        description: text(p.description), type: text(p.type) || 'unknown', optional: p.optional !== false,
        editor: record(p.editor) && text(p.editor.type)
          ? { type: text(p.editor.type), data: record(p.editor.data) ? p.editor.data : {} }
          : { type: 'MActionValueEditor', data: {} }
      })) : null;
    return [{ ...method, name, label: text(method.label) || name, description: text(method.description), params,
      returns: text(method.returns) || 'unknown', async: method.async === true,
      exposed: method.exposed !== false, actionCallable: method.actionCallable !== false && method.exposed !== false }];
  });
}

export function validateClientBlockMethods(methods, blockType, editorNames = methodEditorNames) {
  if (!Array.isArray(methods)) throw new Error(`${blockType}.methods must be an array`);
  const editors = new Set(editorNames);
  const names = new Set();
  const requiredText = (item, keys, path) => {
    for (const key of keys) if (!record(item) || !text(item[key])) throw new Error(`${path} requires ${key}`);
  };
  for (const method of methods) {
    requiredText(method, ['name', 'label', 'description', 'returns'], `${blockType}.methods[]`);
    const path = `${blockType}.${method.name}`;
    if (method.name !== text(method.name) || names.has(method.name)) throw new Error(`${path}: duplicate or invalid method`);
    names.add(method.name);
    for (const key of ['async', 'exposed', 'actionCallable']) {
      if (typeof method[key] !== 'boolean') throw new Error(`${path} requires ${key}: boolean`);
    }
    if (method.actionCallable && !method.exposed) throw new Error(`${path}: callable method must be exposed`);
    if (!Array.isArray(method.params)) throw new Error(`${path}.params must be an array`);
    const params = new Set();
    for (const param of method.params) {
      requiredText(param, ['name', 'label', 'description', 'type'], `${path}.params[]`);
      if (param.name !== text(param.name) || params.has(param.name)) throw new Error(`${path}: duplicate or invalid parameter ${param.name}`);
      params.add(param.name);
      if (typeof param.optional !== 'boolean') throw new Error(`${path}.${param.name} requires optional: boolean`);
      if (!record(param.editor) || !editors.has(param.editor.type) || !record(param.editor.data)) {
        throw new Error(`${path}.${param.name}: unknown or invalid editor ${param.editor?.type}`);
      }
    }
  }
}
