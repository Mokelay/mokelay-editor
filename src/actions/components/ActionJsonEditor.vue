<script setup lang="ts">
import { computed, watch } from 'vue';
import { isRecord, useActionInputContext, useActionText } from '../inputContext';

const props = defineProps<{ value: unknown; path: string; requireObject?: boolean; testid?: string; validate?: (value: unknown) => string | undefined }>();
const emit = defineEmits<{ change: [value: unknown] }>();
const context = useActionInputContext();
const tr = useActionText();
const draft = computed(() => {
  const key = `${context.action.value.uuid}:${props.path}:json`;
  let state = context.drafts.get(key);
  if (!state) {
    const source = JSON.stringify(props.value);
    context.drafts.set(key, { text: JSON.stringify(props.value, null, 2) ?? '', source, error: false });
    state = context.drafts.get(key)!;
  }
  return state;
});
watch(() => props.value, value => {
  const source = JSON.stringify(value);
  if (!draft.value.error && source !== draft.value.source) {
    draft.value.text = JSON.stringify(value, null, 2) ?? '';
    draft.value.source = source;
  }
}, { deep: true, immediate: true });
function update(text: string) {
  draft.value.text = text;
  draft.value.typeError = undefined;
  try {
    const value = JSON.parse(text);
    if (props.requireObject && !isRecord(value)) throw new Error('Object required');
    const error = props.validate?.(value);
    if (error) { draft.value.typeError = error; draft.value.error = true; return; }
    draft.value.error = false;
    draft.value.source = JSON.stringify(value);
    emit('change', value);
  } catch { draft.value.error = true; }
}
</script>

<template>
  <div class="action-json-editor">
    <textarea class="mk-form-control" rows="7" :data-testid="testid || 'action-value-json'" :value="draft.text"
      :aria-invalid="draft.error" :aria-label="tr('JSON 配置', 'JSON configuration')"
      @input="update(($event.target as HTMLTextAreaElement).value)" />
    <p v-if="draft.error" role="alert" class="mk-form-error">{{ draft.typeError
      ? tr('类型不匹配，尚未保存；保留最后有效值。', 'Type mismatch, not saved. The last valid value is retained.')
      : tr('JSON 无效，尚未保存；保留最后有效值。', 'Invalid JSON, not saved. The last valid value is retained.') }} {{ draft.typeError }}</p>
  </div>
</template>

<style scoped>
textarea { font-family: ui-monospace, monospace; font-size: 12px; width: 100%; }
</style>
