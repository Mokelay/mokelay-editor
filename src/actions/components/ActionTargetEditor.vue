<script setup lang="ts">
import { computed } from 'vue';
import { createActionUuid } from 'mokelay-components/actions';
import { targetBlockDoc, targetMethods } from '../methods';
import { useActionInputContext, useActionText } from '../inputContext';
const props = defineProps<{ value?: unknown; target: string }>();
const emit = defineEmits<{ change: [value: string] }>();
const context = useActionInputContext();
const tr = useActionText();
const listId = createActionUuid('action-target');
const options = computed(() => props.target === 'blockId'
  ? context.blocks.value.map(block => ({ value: block.blockId, label: block.blockLabel }))
  : props.target === 'method'
    ? targetMethods(context).map(method => ({ value: String(method.name), label: String(method.label || method.name) }))
    : (targetBlockDoc(context)?.events ?? []).map(event => ({ value: event.event, label: event.label })));
</script>
<template>
  <div>
    <input class="mk-form-control" :value="value" :list="listId"
      :data-testid="target === 'blockId' ? 'm-action-event-block' : target === 'event' ? 'm-action-event-name' : 'm-action-method'"
      :placeholder="tr('选择或输入', 'Select or enter a value')" @input="emit('change', ($event.target as HTMLInputElement).value)" />
    <datalist :id="listId"><option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option></datalist>
    <small v-if="value && !options.some(option => option.value === value)" class="mk-form-help">
      {{ tr('当前目标未在字典中找到，将保留输入值。', 'This target is not in the dictionary. Its value is preserved.') }}
    </small>
  </div>
</template>
