<script setup lang="ts">
import { computed, onMounted } from 'vue';
import type { ActionInputDefinition } from 'mokelay-components/actions';
import ActionValueEditor from './ActionValueEditor.vue';
import ActionTargetEditor from './ActionTargetEditor.vue';
import { useActionInputContext, useActionText, isRecord } from '../inputContext';
import { schemaFromField } from '../valueSchema';
import { actionInputEditors, resolveActionInputEditor } from '../editorRegistry';

const props = defineProps<{ field: ActionInputDefinition; value?: unknown; path: string }>();
const emit = defineEmits<{ change: [value: unknown]; ready: [] }>();
const context = useActionInputContext();
const tr = useActionText();
const editorName = computed(() => props.field.editor.type);
const editor = computed(() => resolveActionInputEditor(editorName.value));
const known = computed(() => Boolean(editor.value));
const customEditor = computed(() => actionInputEditors[editorName.value] ? null : editor.value);
const data = computed(() => props.field.editor.data);
const schema = computed(() => schemaFromField(props.field));
const testid = computed(() => context.action.value.action === 'open_dialog' && props.field.key === 'title' ? 'm-action-dialog-title' : undefined);
function toolChange(payload: Record<string, unknown>) { if (Object.prototype.hasOwnProperty.call(payload, 'value')) emit('change', payload.value); }
onMounted(() => emit('ready'));
</script>

<template>
  <div :data-action-input="field.key">
    <small v-if="!known" class="mk-form-help">{{ tr('编辑器未注册，使用通用结构化编辑器。', 'Editor unavailable; using the structured editor.') }}</small>
    <template v-if="editorName === 'MActionPageReferenceEditor'">
      <small class="mk-form-help" data-testid="action-value-type">{{ field.type }}</small>
      <component :is="editor" />
    </template>
    <component v-else-if="editorName === 'MActionFormValuesEditor'" :is="editor" :value="value" :path="path" :schema="schema" :mode="String(data.mode || 'values')" @change="emit('change', $event)" />
    <component v-else-if="editorName === 'MActionMethodArgumentsEditor'" :is="editor" :value="value" :path="path" :schema="schema" @change="emit('change', $event)" />
    <ActionValueEditor v-else :value="value" :path="path" :schema="schema" :testid="testid"
      @change="emit('change', $event)">
      <template v-if="editorName === 'MActionTargetEditor'" #fixed>
        <ActionTargetEditor :target="String(data.target)" :value="value ?? ''" @change="emit('change', $event)" />
      </template>
      <template v-else-if="editorName === 'MDatasourceEditor'" #fixed>
        <component :is="editor" :edit="true" :value="isRecord(value) ? value : {}" :current-block-id="context.host.currentBlockId"
          :get-available-block-data-sources="context.host.getAvailableBlockDataSources"
          :get-available-page-variable-sources="context.host.getAvailablePageVariableSources" :on-tool-change="toolChange" />
      </template>
      <template v-else-if="customEditor" #fixed>
        <component :is="customEditor" v-bind="data" :edit="true" :value="value" :model-value="value" :on-tool-change="toolChange"
          @update:model-value="emit('change', $event)" />
      </template>
    </ActionValueEditor>
    <small v-if="field.defaultValue !== undefined && value === undefined" class="mk-form-help">
      {{ tr('默认值（未写入）：', 'Default (not persisted): ') }}{{ JSON.stringify(field.defaultValue) }}
    </small>
  </div>
</template>
