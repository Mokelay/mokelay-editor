import { resolveLocalizedValue } from 'mokelay-components/runtime';
import { getContentEditingLocale, getContentLocaleConfig } from '@/composables/useContentLocalization';
import type { ActionInputDefinition } from 'mokelay-components/actions';
import type { ActionInputContext } from './inputContext';
import { genericField, isRecord } from './inputContext';

// Only simple input widgets are mounted in the IDE assignment form. Business
// events, variable resolution, datasource loading and runtime contexts are absent.
const safeEditors = new Set(['MInput', 'MTextareaField', 'MSelectField']);
export function targetFormFields(context: ActionInputContext, mode: string, inputs = context.action.value.inputs): ActionInputDefinition[] | null {
  const target = context.actionBlocks.value.find(block => block.blockId === inputs?.blockId);
  if (target?.blockType !== 'MForm' || !Array.isArray(target.data.items)) return null;
  const localized = (value: unknown) => resolveLocalizedValue(value, getContentEditingLocale(), getContentLocaleConfig())
    || (isRecord(value) ? String(value.zh ?? value.en ?? value.raw ?? '') : '');
  return target.data.items.filter(isRecord).filter(item => typeof item.variableName === 'string' && item.variableName).map(item => {
    const block = isRecord(item.editor) ? item.editor : {};
    const raw = isRecord(block.data) ? block.data : {};
    // Field type is declared in the form schema, not inferred from its current value.
    const type = mode === 'options' ? 'unknown[]' : typeof item.fieldDataType === 'string' ? item.fieldDataType
      : ['MInput', 'MTextareaField', 'MSelectField', 'MTextField', 'MEmailField', 'MPhoneField', 'MLinkField'].includes(String(block.type)) ? 'string' : 'unknown';
    const data = Object.fromEntries(['placeholder', 'options', 'rows'].filter(key => Object.prototype.hasOwnProperty.call(raw, key)).map(key => [key, raw[key]]));
    if (block.type === 'MSelectField' && Array.isArray(raw.options)) {
      const labelKey = typeof raw.optionLabelField === 'string' ? raw.optionLabelField : 'label';
      const valueKey = typeof raw.optionValueField === 'string' ? raw.optionValueField : 'value';
      data.options = raw.options.flatMap(option => typeof option === 'string' ? [{ label: option, value: option }]
        : isRecord(option) ? [{ label: localized(option[labelKey]) || String(option[labelKey] ?? option[valueKey] ?? ''), value: String(option[valueKey] ?? '') }] : []);
    }
    const safe = mode === 'values' && type === 'string' && safeEditors.has(String(block.type)) && !isRecord(raw.options);
    return { ...genericField(String(item.variableName), type, localized(isRecord(item.rules) ? item.rules.description : '')),
      descriptionEn: 'Assign a value to this target field.',
      displayName: localized(item.labelName) || String(item.variableName), description: localized(isRecord(item.rules) ? item.rules.description : '') || '设置此目标字段的值。',
      editor: safe ? { type: String(block.type), data } : { type: 'MActionValueEditor', data: {} }
    };
  });
}
