<script setup lang="ts">
import { computed, provide } from 'vue';
import { getActionDefinition, type ActionConfig } from 'mokelay-components/actions';
import type { EditorToolComponentProps } from '@/editors/editorToolDefinition';
import CallBlockMethodInputs from './CallBlockMethodInputs.vue';
import ActionSchemaForm from './ActionSchemaForm.vue';
import ActionJsonEditor from './ActionJsonEditor.vue';
import ActionValueEditor from './ActionValueEditor.vue';
import { ActionInputContextKey, genericField, isRecord, patchRecord, useActionText, type JsonDraft, type ValueDraft, type ActionInputContext } from '../inputContext';
import { schemaFromField, valueTypeError } from '../valueSchema';
import { targetMethod, methodFields } from '../methods';
const props = defineProps<{ action: ActionConfig; actions: ActionConfig[]; host: EditorToolComponentProps; drafts: Map<string, JsonDraft>; valueDrafts: Map<string, ValueDraft> }>();
const emit = defineEmits<{ change: [value: Record<string, unknown>] }>();
const tr = useActionText();
const inputs = computed(() => props.action.inputs ?? {});
const definition = computed(() => getActionDefinition(props.action.action));
const fields = computed(() => (definition.value?.inputs ?? []).filter(field => !field.legacy || Object.prototype.hasOwnProperty.call(inputs.value, field.key)));
const knownKeys = computed(() => new Set(fields.value.map(field => field.key)));
const extras = computed(() => Object.fromEntries(Object.entries(inputs.value).filter(([key]) => !knownKeys.value.has(key))));
const extraFields = computed(() => Object.keys(extras.value).map(key => genericField(key)));
const hasLegacyMethodArgs = computed(() => props.action.action === 'call_block_method' && !Object.prototype.hasOwnProperty.call(inputs.value, 'args') && Object.keys(extras.value).length > 0);
const context: ActionInputContext = {
  action: computed(() => props.action), actions: computed(() => props.actions), host: props.host,
  actionBlocks: computed(() => props.host.getAvailableActionBlocks?.() ?? (props.host.getAvailableBlockDataSources?.() ?? []).map(block => ({ ...block, path: block.blockLabel, data: {} }))),
  blocks: computed(() => props.host.getAvailableBlockDataSources?.() ?? []), drafts: props.drafts, valueDrafts: props.valueDrafts,
  replaceInputs: value => emit('change', value)
};
provide(ActionInputContextKey, context);
function validateInputs(next: unknown) {
  if (!isRecord(next)) return 'inputs: object';
  for (const field of definition.value?.inputs ?? []) {
    const error = valueTypeError(next[field.key], schemaFromField(field), field.key);
    if (error) return error;
  }
  if (props.action.action === 'call_block_method') {
    const fields = methodFields(targetMethod(context, next), context, next);
    if (fields) {
      const args = Object.prototype.hasOwnProperty.call(next, 'args') ? next.args
        : Object.fromEntries(Object.entries(next).filter(([key]) => !['blockId', 'method'].includes(key)));
      return valueTypeError(args, { type: 'object', properties: Object.fromEntries(fields.map(field => [field.key, schemaFromField(field)])) }, 'args');
    }
  }
}
function patch(key: string, value: unknown) { emit('change', patchRecord(inputs.value, key, value)); }
function replaceExtras(value: unknown) {
  if (!isRecord(value)) return;
  emit('change', { ...Object.fromEntries(Object.entries(inputs.value).filter(([key]) => knownKeys.value.has(key))), ...Object.fromEntries(Object.entries(value).filter(([key]) => !knownKeys.value.has(key))) });
}
</script>

<template>
  <section class="action-inputs-form" data-testid="action-inputs-form">
    <h4>{{ tr('输入参数', 'Input parameters') }}</h4>
    <p v-if="!definition" class="mk-form-help">{{ tr('此 Action 尚未登记，现有参数均可编辑并会保留。', 'This Action is not registered. Existing parameters remain editable.') }}</p>
    <CallBlockMethodInputs v-if="action.action === 'call_block_method'" :key="action.uuid" />
    <ActionSchemaForm v-else :key="action.uuid" :fields="fields" :values="inputs" @patch="patch" />
    <template v-if="action.action !== 'call_block_method' && !hasLegacyMethodArgs && extraFields.length">
      <h5>{{ tr('额外参数', 'Additional parameters') }}</h5>
      <ActionSchemaForm :fields="extraFields" :values="inputs" @patch="patch" />
    </template>
    <details v-if="action.action !== 'call_block_method' && !hasLegacyMethodArgs"><summary>{{ tr('管理额外参数', 'Manage additional parameters') }}</summary>
      <ActionValueEditor :value="extras" path="extra-inputs" child-path="inputs" container value-type="object" @change="replaceExtras" />
    </details>
    <details data-testid="action-inputs-json">
      <summary data-testid="m-action-inputs-json-toggle">{{ tr('高级：全部 Input JSON', 'Advanced: complete Input JSON') }}</summary>
      <ActionJsonEditor :value="inputs" path="inputs" require-object :validate="validateInputs" testid="m-action-inputs" @change="emit('change', $event as Record<string, unknown>)" />
    </details>
  </section>
</template>

<style scoped>
.action-inputs-form { display: grid; gap: 12px; min-width: 0; }
h4, h5 { margin: 0; }
summary { cursor: pointer; font-size: 12px; color: var(--mk-form-muted); margin-bottom: 8px; }
</style>
