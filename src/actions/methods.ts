import { targetFormFields } from './formValues';
import { schemaFromField } from './valueSchema';
import { getClientBlockDocSnapshot, type ClientBlockMethodDefinition } from '@/utils/clientBlockDocs';
import type { ActionInputContext } from './inputContext';
import { genericField, isRecord } from './inputContext';
import type { ActionInputDefinition } from 'mokelay-components/actions';

export function targetBlockDoc(context: ActionInputContext, inputs = context.action.value.inputs) {
  const blockId = inputs?.blockId;
  const block = context.actionBlocks.value.find(item => item.blockId === blockId);
  return block ? getClientBlockDocSnapshot(block.blockType) : undefined;
}
export function targetMethods(context: ActionInputContext, inputs = context.action.value.inputs) {
  return (targetBlockDoc(context, inputs)?.methods ?? []).filter(method => method.actionCallable !== false && method.exposed !== false && typeof method.name === 'string');
}
export function targetMethod(context: ActionInputContext, inputs = context.action.value.inputs) {
  return targetMethods(context, inputs).find(method => method.name === inputs?.method);
}

export function methodFields(method: ClientBlockMethodDefinition | undefined, context?: ActionInputContext, inputs = context?.action.value.inputs): ActionInputDefinition[] | null {
  if (!Array.isArray(method?.params)) return null;
  const params = method.params.filter(isRecord);
  if (params.length !== method.params.length || params.some(param => typeof param.name !== 'string' || !param.name)
    || new Set(params.map(param => param.name)).size !== params.length) return null;
  return params.map(param => {
    const fields = context && param.editor.type === 'MActionFormValuesEditor' ? targetFormFields(context, String(param.editor.data.mode || 'values'), inputs) : null;
    return ({
    ...genericField(String(param.name), String(param.type || 'unknown'), String(param.description || '')),
    displayName: String(param.label || param.name), displayNameEn: param.labelEn || param.name,
    descriptionEn: param.descriptionEn || param.description, required: param.optional === false, defaultValue: param.defaultValue,
    ...(isRecord(param.editor) && typeof param.editor.type === 'string'
      ? { editor: { type: param.editor.type, data: isRecord(param.editor.data) ? param.editor.data : {} } } : {}),
    ...(isRecord(param.properties) ? { properties: param.properties } : {}),
    ...(isRecord(param.items) ? { items: param.items } : {}),
    ...(param.additionalProperties !== undefined ? { additionalProperties: param.additionalProperties } : {}),
    ...(fields ? { properties: Object.fromEntries(fields.map(field => [field.key, schemaFromField(field)])) } : {})
  }); });
}
