<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { ProcessorConfig } from 'mokelay-components/processors';
import type { DatasourceSchemaSelection } from 'mokelay-components/datasource';
import ProcessorConfigDialog from '@/processors/components/ProcessorConfigDialog.vue';
import ActionJsonEditor from './ActionJsonEditor.vue';
import { isRecord, patchRecord, moveValueDrafts, useActionInputContext, useActionText } from '../inputContext';
import { childSchema, declaredProperty, fixedKind, initialValue, isTemplate, valueTypeError, type ActionValueSchema } from '../valueSchema';

const props = withDefaults(defineProps<{
  value?: unknown; path: string; schema?: ActionValueSchema; valueType?: string;
  options?: string[]; supportsTemplate?: boolean; supportsProcessors?: boolean; templateOnly?: boolean; testid?: string;
  childPath?: string; container?: boolean;
}>(), { supportsTemplate: true, supportsProcessors: true });
const emit = defineEmits<{ change: [value: unknown] }>();
const context = useActionInputContext();
const tr = useActionText();
const schema = computed<ActionValueSchema>(() => props.schema ?? {
  type: props.valueType || 'unknown', options: props.options,
  supportsTemplate: props.supportsTemplate, supportsProcessors: props.supportsProcessors, templateOnly: props.templateOnly
});
const childPath = computed(() => props.childPath ?? props.path);
const draft = computed(() => {
  const key = `${context.action.value.uuid}:${props.path}`;
  if (!context.valueDrafts.has(key)) context.valueDrafts.set(key, {});
  return context.valueDrafts.get(key)!;
});
const clone = (value: unknown) => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
watch(() => [context.action.value.uuid, props.path, props.value] as const, () => {
  if (props.value === undefined) return;
  const source = isTemplate(props.value) ? 'template' : 'fixed';
  draft.value[source] = clone(props.value);
  draft.value.source = source;
}, { deep: true, immediate: true });
const source = computed(() => isTemplate(props.value) ? 'template'
  : props.value !== undefined ? 'fixed' : draft.value.source ?? (schema.value.templateOnly ? 'template' : 'fixed'));
const enabled = computed(() => props.value !== undefined || schema.value.required || draft.value.enabled);
const mismatch = computed(() => valueTypeError(props.value, schema.value));
const kind = computed(() => mismatch.value ? 'json' : fixedKind(schema.value, props.value));
const entries = computed(() => [...new Set([
  ...Object.keys(schema.value.properties ?? {}), ...Object.keys(isRecord(props.value) ? props.value : {})
])].map(key => [key, isRecord(props.value) ? props.value[key] : undefined] as const));
const arrayValues = computed(() => Array.isArray(props.value) ? props.value : []);
const template = computed(() => isTemplate(props.value) ? props.value : { template: '' });
const canAddProperty = computed(() => schema.value.additionalProperties !== false);
const newKey = ref('');
const newValue = ref('""');
const entryError = ref('');
const processorsOpen = ref(false);
const rootRef = ref<HTMLElement | null>(null);
const processorHost = ref<HTMLElement | string>('body');
const processorType = computed(() => fixedKind(schema.value));
const processorTypeKnown = computed(() => ['string', 'number', 'boolean', 'object', 'array'].includes(processorType.value));
const processorField = computed(() => ({ path: props.path, type: processorTypeKnown.value ? processorType.value : 'object',
  processors: template.value.processors ?? [] } as DatasourceSchemaSelection));
const eventContext = computed(() => context.host.getActionEventContext?.());
const templateOptions = computed(() => [
  { value: '{{event}}', label: eventContext.value?.label || tr('当前事件', 'Current event') },
  { value: '{{event.value}}', label: 'event.value' },
  { value: '{{event.values}}', label: 'event.values' },
  { value: '{{event.file}}', label: 'event.file' },
  ...context.blocks.value.flatMap(block => block.fields.map(field => ({
    value: `{{blocks[${JSON.stringify(block.blockId)}][${JSON.stringify(field.variable)}]}}`, label: `${block.blockLabel} · ${field.label}`
  }))),
  ...context.actions.value.filter(action => action.uuid !== context.action.value.uuid).flatMap(action =>
    (action.outputs ?? []).map(output => ({ value: `{{actions[${JSON.stringify(action.uuid)}].outputs[${JSON.stringify(output)}]}}`,
      label: `${action.alias || action.uuid} · ${output}` })))
]);
function changeSource(next: 'fixed' | 'template') {
  if (props.value !== undefined) draft.value[source.value] = clone(props.value);
  draft.value.source = next;
  draft.value.enabled = true;
  emit('change', clone(Object.prototype.hasOwnProperty.call(draft.value, next) ? draft.value[next]
    : next === 'template' ? { template: '' } : initialValue(schema.value)));
}
function setParameter() {
  draft.value.enabled = true;
  emit('change', source.value === 'template' ? clone(draft.value.template ?? { template: '' }) : initialValue(schema.value));
}
function removeParameter() { draft.value.enabled = false; emit('change', undefined); }
function updateEntry(key: string, value: unknown) {
  emit('change', patchRecord(isRecord(props.value) ? props.value : {}, key, value));
}
function renameEntry(key: string, name: string) {
  if (name === key) return;
  if (!name || entries.value.some(([key]) => key === name)) {
    entryError.value = tr('字段名不能为空或重复。', 'Field names must be nonempty and unique.'); return;
  }
  entryError.value = '';
  const next = patchRecord(isRecord(props.value) ? props.value : {}, name, (props.value as Record<string, unknown>)[key]);
  delete next[key];
  moveValueDrafts(context, childPath.value, segment => segment === encodeURIComponent(key) ? encodeURIComponent(name) : segment);
  emit('change', next);
}
function addedValue(child: ActionValueSchema) {
  const initial = initialValue(child);
  const value = initial === undefined ? JSON.parse(newValue.value) : initial;
  if (valueTypeError(value, child)) throw new Error('type');
  return value;
}
function addEntry() {
  if (!newKey.value || entries.value.some(([key]) => key === newKey.value)) {
    entryError.value = tr('字段名不能为空或重复。', 'Field names must be nonempty and unique.'); return;
  }
  try { updateEntry(newKey.value, addedValue(childSchema(schema.value, newKey.value))); newKey.value = ''; entryError.value = ''; }
  catch { entryError.value = tr('请输入符合声明类型的有效 JSON 值。', 'Enter a valid JSON value matching the declared type.'); }
}
function addItem() {
  try { emit('change', [...arrayValues.value, addedValue(childSchema(schema.value))]); entryError.value = ''; }
  catch { entryError.value = tr('请输入符合声明类型的有效 JSON 值。', 'Enter a valid JSON value matching the declared type.'); }
}
function updateArray(index: number, value: unknown) {
  const next = [...arrayValues.value];
  if (value === undefined) {
    next.splice(index, 1);
    moveValueDrafts(context, childPath.value, segment => Number(segment) === index ? undefined
      : Number(segment) > index ? String(Number(segment) - 1) : segment);
  } else next[index] = value;
  emit('change', next);
}
function openProcessors() {
  processorHost.value = rootRef.value?.closest('dialog') ?? document.body;
  processorsOpen.value = true;
}
function updateTemplate(value: string) { emit('change', { ...template.value, template: value }); }
function setProcessors(processors: ProcessorConfig[]) {
  emit('change', { ...template.value, processors }); processorsOpen.value = false;
}
function validate(value: unknown) {
  if (props.container && isTemplate(value)) return `${props.path}: object`;
  return valueTypeError(value, schema.value, props.path);
}
</script>

<template>
  <div ref="rootRef" class="action-value" :data-value-path="path">
    <div class="action-value__heading">
      <small class="mk-form-help" data-testid="action-value-type">{{ schema.type }}</small>
      <div v-if="!container" class="action-value__actions">
        <button v-if="schema.supportsTemplate !== false && (!schema.templateOnly || source === 'fixed')" type="button"
          class="action-value__text-button" data-testid="action-value-source" :data-source="source"
          @click="changeSource(source === 'fixed' ? 'template' : 'fixed')">
          {{ source === 'fixed' ? tr('引用变量', 'Use variable') : tr('使用固定值', 'Use fixed value') }}
        </button>
        <small v-else-if="schema.templateOnly" class="mk-form-help">{{ tr('变量引用', 'Variable reference') }}</small>
        <button v-if="!schema.required && value !== undefined" type="button" class="action-value__text-button" data-testid="action-value-remove"
          @click="removeParameter">{{ tr('移除', 'Remove') }}</button>
      </div>
    </div>
    <p v-if="mismatch" class="mk-form-error" role="alert">{{ tr('现有值不符合声明类型，请修正；原值已保留。', 'The existing value does not match the declared type. It is preserved until corrected.') }}</p>
    <div v-if="!enabled" class="action-value__heading">
      <small class="mk-form-help">{{ tr('未设置此参数。', 'This parameter is not set.') }}</small>
      <button type="button" class="mk-form-button" data-testid="action-value-set" @click="setParameter">{{ tr('设置', 'Set') }}</button>
    </div>
    <template v-else-if="source === 'template'">
      <small v-if="eventContext" class="mk-form-help">{{ eventContext.event }} · {{ eventContext.description }} {{ eventContext.payload }}</small>
      <select class="mk-form-control" data-testid="action-template-variable" :aria-label="tr('插入变量', 'Insert variable')"
        value="" @change="updateTemplate(($event.target as HTMLSelectElement).value)">
        <option value="" disabled>{{ tr('选择变量，或直接编辑模板', 'Select a variable or edit the template') }}</option>
        <option v-for="option in templateOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
      </select>
      <textarea class="mk-form-control" rows="3" data-testid="action-template" :value="template.template"
        :aria-label="tr('模板表达式', 'Template expression')" @input="updateTemplate(($event.target as HTMLTextAreaElement).value)" />
      <button v-if="schema.supportsProcessors !== false" type="button" class="mk-form-button" data-testid="action-template-processors"
        @click="openProcessors">{{ tr('配置 Processor', 'Configure processors') }} ({{ Array.isArray(template.processors) ? template.processors.length : 0 }})</button>
      <ProcessorConfigDialog :allow-any-type="!processorTypeKnown" :teleport-to="processorHost" :open="processorsOpen" :field="processorField" @close="processorsOpen = false" @apply="setProcessors" />
    </template>
    <ActionJsonEditor v-else-if="kind === 'json'" :value="value" :path="`${path}:fixed`" :validate="validate" @change="emit('change', $event)" />
    <span v-else-if="kind === 'null'" class="mk-form-help">null</span>
    <slot v-else name="fixed">
      <select v-if="schema.options && kind === 'string'" class="mk-form-control" :value="value" :data-testid="testid || 'action-value-input'"
        @change="emit('change', ($event.target as HTMLSelectElement).value)">
        <option v-if="value === undefined" value="" disabled>{{ tr('请选择', 'Select a value') }}</option>
        <option v-for="option in schema.options" :key="option" :value="option">{{ option }}</option>
      </select>
      <input v-else-if="kind === 'string'" class="mk-form-control" :value="value ?? ''" :data-testid="testid || 'action-value-input'"
        @input="emit('change', ($event.target as HTMLInputElement).value)" />
      <input v-else-if="kind === 'number'" type="number" step="any" class="mk-form-control" :value="value" data-testid="action-value-number"
        @input="Number.isFinite(($event.target as HTMLInputElement).valueAsNumber) && emit('change', ($event.target as HTMLInputElement).valueAsNumber)" />
      <label v-else-if="kind === 'boolean'" class="mk-form-check-row">
        <input type="checkbox" class="mk-form-check" :checked="value === true" data-testid="action-value-boolean"
          @change="emit('change', ($event.target as HTMLInputElement).checked)" />{{ value ? 'true' : 'false' }}
      </label>
      <template v-else-if="kind === 'object'">
        <div v-for="[key, child] in entries" :key="key" class="action-value__entry" :data-object-key="key">
          <div class="action-value__entry-heading">
            <strong v-if="declaredProperty(schema, key)">{{ key }}</strong>
            <input v-else class="mk-form-control" :value="key" :aria-label="tr('字段名', 'Field name')" @change="renameEntry(key, ($event.target as HTMLInputElement).value)" />
            <button v-if="!declaredProperty(schema, key)" class="mk-form-button" type="button" :aria-label="tr('删除字段', 'Remove field')" @click="updateEntry(key, undefined)">×</button>
          </div>
          <ActionValueEditor :value="child" :path="`${childPath}/${encodeURIComponent(key)}`" :schema="childSchema(schema, key)" @change="updateEntry(key, $event)" />
        </div>
        <div v-if="canAddProperty" class="action-value__add">
          <input class="mk-form-control" v-model="newKey" :placeholder="tr('新字段名', 'New field name')" data-testid="action-new-key" />
          <input v-if="initialValue(childSchema(schema, newKey)) === undefined" class="mk-form-control" v-model="newValue"
            :aria-label="tr('新字段值（JSON）', 'New field value (JSON)')" data-testid="action-new-value" />
          <button class="mk-form-button" type="button" data-testid="action-add-key" @click="addEntry">{{ tr('添加', 'Add') }}</button>
        </div>
      </template>
      <template v-else-if="kind === 'array'">
        <div v-for="(child, index) in arrayValues" :key="index" class="action-value__entry" :data-array-index="index">
          <div class="action-value__entry-heading"><small>[{{ index }}]</small>
            <button class="mk-form-button" type="button" :aria-label="tr('删除条目', 'Remove item')" @click="updateArray(index, undefined)">×</button></div>
          <ActionValueEditor :value="child" :path="`${childPath}/${index}`" :schema="{ ...childSchema(schema), required: true }" @change="updateArray(index, $event)" />
        </div>
        <div class="action-value__add">
          <input v-if="initialValue(childSchema(schema)) === undefined" class="mk-form-control" v-model="newValue"
            :aria-label="tr('新条目值（JSON）', 'New item value (JSON)')" data-testid="action-new-value" />
          <button class="mk-form-button" type="button" data-testid="action-add-item" @click="addItem">{{ tr('添加条目', 'Add item') }}</button>
        </div>
      </template>
    </slot>
    <p v-if="entryError" class="mk-form-error" role="alert">{{ entryError }}</p>
    <details v-if="kind !== 'json' || source === 'template' || !enabled" class="action-value__json">
      <summary>{{ tr('高级 JSON', 'Advanced JSON') }}</summary>
      <ActionJsonEditor :value="value" :path="path" :validate="validate" @change="emit('change', $event)" />
    </details>
  </div>
</template>

<style scoped>
.action-value { display: grid; gap: 8px; min-width: 0; }
.action-value__heading, .action-value__actions, .action-value__entry-heading { display: flex; gap: 6px; align-items: center; min-width: 0; }
.action-value__heading { justify-content: space-between; }
.action-value__actions { flex-wrap: wrap; justify-content: flex-end; }
.action-value__heading > small { overflow-wrap: anywhere; }
.action-value__text-button { border: 0; background: none; color: var(--mk-form-muted); cursor: pointer; font-size: 12px; }
.action-value__entry-heading input { min-width: 0; flex: 1; }
.action-value__entry-heading button { flex: none; }
.action-value__entry { border-left: 2px solid var(--mk-form-border); padding-left: 8px; display: grid; gap: 6px; min-width: 0; }
.action-value__add { display: grid; gap: 6px; min-width: 0; }
.action-value__json { font-size: 12px; min-width: 0; }
summary { cursor: pointer; color: var(--mk-form-muted); margin-bottom: 6px; }
</style>
