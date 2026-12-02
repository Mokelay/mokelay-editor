<script setup lang="ts">
import { computed } from 'vue';
import type { ActionInputDefinition } from 'mokelay-components/actions';
import ActionSchemaForm from './ActionSchemaForm.vue';
import ActionValueEditor from './ActionValueEditor.vue';
import { targetMethod, methodFields } from '../methods';
import { schemaFromField, type ActionValueSchema } from '../valueSchema';
import { genericField, isRecord, patchRecord, useActionInputContext, useActionText, valueKind } from '../inputContext';
const props = defineProps<{ value?: unknown; path: string; schema: ActionValueSchema }>();
const emit = defineEmits<{ change: [value: unknown] }>();
const context = useActionInputContext();
const tr = useActionText();
const inputs = computed(() => context.action.value.inputs ?? {});
const legacy = computed(() => !Object.prototype.hasOwnProperty.call(inputs.value, 'args') && Object.keys(inputs.value).some(key => !['blockId', 'method'].includes(key)));
const value = computed(() => legacy.value
  ? Object.fromEntries(Object.entries(inputs.value).filter(([key]) => !['blockId', 'method'].includes(key))) : props.value);
const method = computed(() => targetMethod(context));
const fields = computed<ActionInputDefinition[] | null>(() => {
  if (valueKind(value.value) === 'template' || (value.value !== undefined && !isRecord(value.value))) return null;
  const declared = methodFields(method.value, context);
  if (!declared) return null;
  const known = new Set(declared.map(field => field.key));
  return [...declared, ...Object.keys(isRecord(value.value) ? value.value : {}).filter(key => !known.has(key)).map(key => genericField(key))];
});
const argumentSchema = computed<ActionValueSchema>(() => {
  const declared = methodFields(method.value, context);
  return declared ? { ...props.schema, type: 'object', properties: Object.fromEntries(declared.map(field => [field.key, schemaFromField(field)])) } : props.schema;
});
function update(next: unknown) {
  if (legacy.value && isRecord(next)) {
    context.replaceInputs({ blockId: inputs.value.blockId, method: inputs.value.method, ...next });
  } else emit('change', next);
}
function patch(key: string, next: unknown) { update(patchRecord(isRecord(value.value) ? value.value : {}, key, next)); }
</script>
<template>
  <div data-testid="action-method-arguments">
    <ActionSchemaForm v-if="fields" :fields="fields" :values="isRecord(value) ? value : {}" :path="legacy ? 'inputs' : path" @patch="patch" />
    <p v-if="fields?.length === 0" class="mk-form-help">{{ tr('此方法未声明参数。', 'This method declares no parameters.') }}</p>
    <p v-if="!fields" class="mk-form-help">{{ tr('目标方法或参数结构未知，使用通用参数编辑器。', 'The method or parameter schema is unknown. Use the generic editor.') }}</p>
    <details :open="!fields"><summary>{{ tr('全部方法参数', 'All method arguments') }}</summary>
      <p v-if="legacy" class="mk-form-help">{{ tr('兼容直接参数：修改后保留原 inputs 字段位置。', 'Legacy direct parameters: edits keep their original inputs paths.') }}</p>
      <ActionValueEditor :value="value" :path="legacy ? 'inputs:method-arguments' : path" :child-path="legacy ? 'inputs' : path" :container="legacy" :schema="argumentSchema" @change="update" />
    </details>
  </div>
</template>
