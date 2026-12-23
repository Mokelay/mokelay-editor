<script setup lang="ts">
import { computed } from 'vue';
const props = defineProps<{ modelValue: Record<string, unknown>; readonly?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: Record<string, unknown>] }>();
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const rows = computed(() => record(props.modelValue.increments) ? Object.entries(props.modelValue.increments) : []);
function set(entries: [string, unknown][]) {
  const next = { ...props.modelValue };
  if (entries.length) next.increments = Object.fromEntries(entries); else delete next.increments;
  emit('update:modelValue', next);
}
function add() { let name = 'row_version'; while (rows.value.some(([key]) => key === name)) name += '_'; set([...rows.value, [name, '1']]); }
function rename(index: number, name: string) { if (!rows.value.some(([key], i) => i !== index && key === name)) { const entries = [...rows.value]; entries[index] = [name, entries[index]![1]]; set(entries); } }
function value(index: number, next: unknown) { const entries = [...rows.value]; entries[index] = [entries[index]![0], next]; set(entries); }
function templated(v: unknown) { return record(v) && typeof v.template === 'string'; }
</script>
<template>
  <section data-testid="update-increments">
    <div class="flex items-center justify-between"><h4>原子整数增量</h4><button data-testid="increment-add" class="builder-small-button mk-form-button" :disabled="readonly" @click="add">添加增量</button></div>
    <div v-for="([name, amount], index) in rows" :key="index" class="rounded-lg border border-slate-200 p-3">
      <label class="builder-field mk-form-field"><span>列名</span><input :data-testid="`increment-column-${index}`" class="builder-input mk-form-control" :disabled="readonly" :value="name" @input="rename(index, ($event.target as HTMLInputElement).value)"></label>
      <label class="builder-field mk-form-field"><span>增量来源</span><select :data-testid="`increment-mode-${index}`" class="builder-input mk-form-control" :disabled="readonly" :value="templated(amount) ? 'template' : 'integer'" @change="value(index, ($event.target as HTMLSelectElement).value === 'template' ? { template: '{{request.body.delta}}' } : '1')"><option value="integer">整数</option><option value="template">模板</option></select></label>
      <label class="builder-field mk-form-field"><span>{{ templated(amount) ? '模板表达式' : '整数增量（支持负数）' }}</span><input :data-testid="`increment-amount-${index}`" class="builder-input mk-form-control" :disabled="readonly" :value="templated(amount) ? (amount as Record<string, unknown>).template : String(amount)" @input="value(index, templated(amount) ? { ...(amount as Record<string, unknown>), template: ($event.target as HTMLInputElement).value } : ($event.target as HTMLInputElement).value)"></label>
      <button :data-testid="`increment-remove-${index}`" class="mk-form-button" :disabled="readonly" @click="set(rows.filter((_, i) => i !== index))">删除增量</button>
    </div>
    <p>每个匹配行从自身当前值递增；大整数按文本保存。增量列不能同时固定赋值，仍须有效过滤条件。</p>
  </section>
</template>
