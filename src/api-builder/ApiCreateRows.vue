<script setup lang="ts">
import { computed } from 'vue';
import type { VariableOption } from './types';
const props = defineProps<{ modelValue: Record<string, unknown>; variables: VariableOption[]; readonly?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: Record<string, unknown>] }>();
const batch = computed(() => Object.hasOwn(props.modelValue, 'rows'));
const templated = computed(() => !!props.modelValue.rows && !Array.isArray(props.modelValue.rows) && typeof props.modelValue.rows === 'object');
const rows = computed(() => Array.isArray(props.modelValue.rows) ? props.modelValue.rows as Record<string, unknown>[] : []);
const columns = computed(() => Object.keys(rows.value[0] ?? {}));
function set(value: unknown) { emit('update:modelValue', { ...props.modelValue, rows: value }); }
function mode(value: string) {
  const next = { ...props.modelValue };
  if (value === 'batch') { delete next.fields; delete next.idField; delete next.overrideSystemValue; next.rows = [{ name: '' }]; }
  else { delete next.rows; next.idField = 'id'; next.fields = { name: '' }; }
  emit('update:modelValue', next);
}
function source(value: string) { set(value === 'template' ? { template: '{{params.rows}}' } : [{ name: '' }]); }
function expression(value: string) { set({ ...(props.modelValue.rows as Record<string, unknown>), template: value }); }
function display(value: unknown) { return typeof value === 'string' ? value : JSON.stringify(value); }
function cell(index: number, name: string, text: string) { let value: unknown = text; try { value = JSON.parse(text); } catch {} set(rows.value.map((r, i) => i === index ? { ...r, [name]: value } : r)); }
function rename(old: string, name: string) { if (name !== old && columns.value.includes(name)) return; set(rows.value.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k === old ? name : k, v])))); }
function addColumn() { let name = 'field'; while (columns.value.includes(name)) name += '_'; set(rows.value.map(r => ({ ...r, [name]: null }))); }
function removeColumn(name: string) { set(rows.value.map(r => Object.fromEntries(Object.entries(r).filter(([k]) => k !== name)))); }
</script>
<template>
  <section class="space-y-3" data-testid="create-rows-editor">
    <label class="builder-field mk-form-field"><span>创建方式</span><select data-testid="create-mode" class="builder-input mk-form-control" :disabled="readonly" :value="batch ? 'batch' : 'single'" @change="mode(($event.target as HTMLSelectElement).value)"><option value="single">单条字段 · uuid</option><option value="batch">批量记录 · affected</option></select></label>
    <template v-if="batch">
      <label class="builder-field mk-form-field"><span>记录来源</span><select data-testid="create-rows-source" class="builder-input mk-form-control" :disabled="readonly" :value="templated ? 'template' : 'literal'" @change="source(($event.target as HTMLSelectElement).value)"><option value="literal">逐行配置</option><option value="template">集合模板</option></select></label>
      <template v-if="templated">
        <label class="builder-field mk-form-field"><span>集合表达式</span><input data-testid="create-rows-template" class="builder-input mk-form-control" :disabled="readonly" :value="(modelValue.rows as Record<string, unknown>).template" @input="expression(($event.target as HTMLInputElement).value)"></label>
        <select data-testid="create-rows-variable" class="builder-input mk-form-control" :disabled="readonly" @change="expression('{{' + ($event.target as HTMLSelectElement).value + '}}'); ($event.target as HTMLSelectElement).value = ''"><option value="">选择集合变量</option><option v-for="option in variables" :key="option.id" :value="option.path">{{ option.label }}</option></select>
        <p>已有模板 Processor 链在修改表达式和保存时保留，可在节点输入处理器面板继续编辑。</p>
      </template>
      <template v-else>
        <div v-for="(name, ci) in columns" :key="ci" class="flex gap-2"><input :data-testid="`create-column-${ci}`" class="builder-input mk-form-control" :disabled="readonly" :value="name" @input="rename(name, ($event.target as HTMLInputElement).value)"><button class="mk-form-button" :disabled="readonly || columns.length <= 1" @click="removeColumn(name)">删除列</button></div>
        <button data-testid="create-add-column" class="builder-small-button mk-form-button" :disabled="readonly || columns.length >= 64" @click="addColumn">添加列</button>
        <div v-for="(row, ri) in rows" :key="ri" class="rounded-lg border border-slate-200 p-3 space-y-2">
          <p>记录 {{ ri + 1 }}</p><label v-for="(name, ci) in columns" :key="ci" class="builder-field mk-form-field"><span>{{ name }}</span><input :data-testid="`create-cell-${ri}-${ci}`" class="builder-input mk-form-control" :disabled="readonly" :value="display(row[name])" @input="cell(ri, name, ($event.target as HTMLInputElement).value)"></label>
          <button :data-testid="`create-remove-row-${ri}`" class="mk-form-button" :disabled="readonly || rows.length <= 1" @click="set(rows.filter((_, i) => i !== ri))">删除记录</button>
        </div>
        <button data-testid="create-add-row" class="builder-small-button mk-form-button" :disabled="readonly || rows.length >= 1000" @click="set([...rows, Object.fromEntries(columns.map(name => [name, null]))])">添加记录</button>
      </template>
      <p>1–1000 行、相同列、最多 64 列及 2 MiB。返回 affected；切换方式后检查输出和响应引用。预览仅模拟行数，数据库约束与事务需真实服务验收。</p>
    </template>
  </section>
</template>
