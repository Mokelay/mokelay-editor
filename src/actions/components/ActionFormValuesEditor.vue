<script setup lang="ts">
import { computed } from 'vue';
import ActionSchemaForm from './ActionSchemaForm.vue';
import ActionValueEditor from './ActionValueEditor.vue';
import { targetFormFields } from '../formValues';
import { genericField, isRecord, patchRecord, useActionInputContext, useActionText } from '../inputContext';
import { schemaFromField, type ActionValueSchema } from '../valueSchema';
const props = defineProps<{ value?: unknown; path: string; schema: ActionValueSchema; mode?: string }>();
const emit = defineEmits<{ change: [value: unknown] }>();
const context = useActionInputContext();
const tr = useActionText();
const fields = computed(() => targetFormFields(context, props.mode ?? 'values'));
const extras = computed(() => Object.keys(isRecord(props.value) ? props.value : {}).filter(key => !fields.value?.some(field => field.key === key)).map(key => genericField(key)));
const schema = computed(() => fields.value ? { ...props.schema, properties: Object.fromEntries(fields.value.map(field => [field.key, schemaFromField(field)])) } : props.schema);
function patch(key: string, next: unknown) { emit('change', patchRecord(isRecord(props.value) ? props.value : {}, key, next)); }
</script>
<template>
  <ActionValueEditor :value="value" :path="path" :schema="schema" @change="emit('change', $event)">
    <template v-if="fields" #fixed>
      <div class="target-form-fields" data-testid="action-target-form-fields">
        <ActionSchemaForm :fields="fields" :values="isRecord(value) ? value : {}" :path="path" @patch="patch" />
        <template v-if="extras.length">
          <h5>{{ tr('额外字段', 'Additional fields') }}</h5>
          <ActionSchemaForm :fields="extras" :values="isRecord(value) ? value : {}" :path="path" @patch="patch" />
        </template>
        <p v-if="!fields.length" class="mk-form-help">{{ tr('目标表单尚未定义字段，可通过高级 JSON 配置。', 'The target form has no fields yet. Use advanced JSON.') }}</p>
      </div>
    </template>
  </ActionValueEditor>
</template>
<style scoped>
.target-form-fields { display: grid; gap: 10px; min-width: 0; }
h5 { margin: 0; }
</style>
