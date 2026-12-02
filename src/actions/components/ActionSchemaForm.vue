<script setup lang="ts">
import { computed } from 'vue';
import MForm from 'mokelay-components/blocks/MForm.vue';
import type { MFormItemData } from 'mokelay-components/blocks';
import type { ActionInputDefinition } from 'mokelay-components/actions';
import ActionInputField from './ActionInputField.vue';
import { useActionText } from '../inputContext';
const props = withDefaults(defineProps<{ fields: ActionInputDefinition[]; values: Record<string, unknown>; path?: string }>(), { path: 'inputs' });
const emit = defineEmits<{ patch: [key: string, value: unknown] }>();
const tr = useActionText();
const items = computed<MFormItemData[]>(() => props.fields.map(field => ({
  variableName: field.key,
  labelName: `${tr(field.displayName, field.displayNameEn || field.displayName)}${field.required ? ' *' : ''}${field.displayName === field.key ? '' : ` · ${field.key}`}`,
  layout: 'Vertical',
  editor: { id: `${props.path}/${field.key}`, type: field.editor.type, data: field.editor.data },
  rules: { description: tr(field.description, field.descriptionEn || field.description) }
})));
function onChange(event: { source: string; changedFields: string[]; values: Record<string, unknown> }) {
  if (event.source !== 'user') return;
  for (const key of event.changedFields) emit('patch', key, event.values[key]);
}
</script>
<template>
  <MForm :edit="false" :items="items" :values="values" @change="onChange" data-testid="action-schema-form">
    <template #field-editor="{ item, value, updateValue, ready }">
      <ActionInputField :key="item.variableName" :field="fields.find(field => field.key === item.variableName)!" :value="value"
        :path="`${path}/${encodeURIComponent(item.variableName)}`" @change="updateValue" @ready="ready" />
    </template>
  </MForm>
</template>
