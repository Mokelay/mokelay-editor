<script setup lang="ts">
import { computed } from 'vue';
const props = defineProps<{ modelValue: unknown }>();
const emit = defineEmits<{ (event: 'update:modelValue', value: unknown): void }>();
const param = computed(() => Array.isArray(props.modelValue) && props.modelValue.length === 1 ? props.modelValue[0] : props.modelValue);
const object = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const wrapped = computed(() => object(param.value) && Object.prototype.hasOwnProperty.call(param.value, 'projection'));
const raw = computed(() => wrapped.value ? (param.value as Record<string, unknown>).projection : param.value);
function projection(value: unknown) { emit('update:modelValue', wrapped.value ? { projection: value, maxItems: (param.value as Record<string,unknown>).maxItems } : value); }
function budget(value: string) { emit('update:modelValue', value === '' ? raw.value : { projection: raw.value, maxItems: Number(value) }); }
const mode = computed(() => object(raw.value) && object(raw.value.fields) ? 'fields' : 'pointer');
const fields = computed(() => object(raw.value) && object(raw.value.fields) ? Object.entries(raw.value.fields) : []);
function setFields(rows: [string, unknown][]) { projection({ fields: Object.fromEntries(rows) }); }
function change(index: number, name: string, value: unknown) { const rows = [...fields.value]; rows[index] = [name, value]; setFields(rows); }
function rename(index: number, name: string) { if (!fields.value.some(([key], i) => i !== index && key === name)) change(index, name, fields.value[index]![1]); }
function add() { let name = 'field'; while (fields.value.some(([key]) => key === name)) name += '_'; setFields([...fields.value, [name, { pointer: '' }]]); }
function kind(value: unknown) { return object(value) && Object.prototype.hasOwnProperty.call(value, 'constant') ? 'constant' : 'pointer'; }
function format(value: unknown) { return typeof value === 'string' ? value : JSON.stringify(value); }
function parse(value: string) { try { return JSON.parse(value); } catch { return value; } }
function selection(value: unknown) { return object(value) ? value[kind(value)] : ''; }
</script>
<template>
  <div class="space-y-2" data-testid="array-projection-editor">
    <label class="mk-form-field"><span>投影方式</span><select data-testid="projection-mode" class="mk-form-control" :value="mode" @change="projection(($event.target as HTMLSelectElement).value === 'fields' ? { fields: { field: { pointer: '' } } } : '')"><option value="pointer">单个 JSON Pointer</option><option value="fields">对象字段</option></select></label>
    <label v-if="mode === 'pointer'" class="mk-form-field"><span>JSON Pointer / 模板</span><input data-testid="projection-pointer" class="mk-form-control" :value="format(raw)" @change="projection(parse(($event.target as HTMLInputElement).value))"></label>
    <template v-else>
      <div v-for="([name, value], index) in fields" :key="index" class="mk-form-grid" :data-testid="`projection-field-${index}`">
        <label class="mk-form-field"><span>输出字段</span><input class="mk-form-control" :value="name" @change="rename(index, ($event.target as HTMLInputElement).value)"></label>
        <label class="mk-form-field"><span>来源</span><select class="mk-form-control" :value="kind(value)" @change="change(index, name, { [($event.target as HTMLSelectElement).value]: ($event.target as HTMLSelectElement).value === 'constant' ? null : '' })"><option value="pointer">JSON Pointer</option><option value="constant">JSON 标量常量</option></select></label>
        <label class="mk-form-field"><span>{{ kind(value) === 'pointer' ? '路径 / 模板' : '值 / 模板（字符串请加引号）' }}</span><input class="mk-form-control" :value="kind(value) === 'constant' ? JSON.stringify(selection(value)) : format(selection(value))" @change="change(index, name, { [kind(value)]: parse(($event.target as HTMLInputElement).value) })"></label>
        <button type="button" class="mk-form-button" @click="setFields(fields.filter((_, i) => i !== index))">删除字段</button>
      </div>
      <button type="button" data-testid="projection-add" class="mk-form-button" :disabled="fields.length >= 64" @click="add">添加投影字段</button>
    </template>
    <label class="mk-form-field"><span>集合数量预算（留空默认 1000）</span><input data-testid="collection-max-items" type="number" min="1" max="10000" class="mk-form-control" :value="wrapped ? (param as Record<string,unknown>).maxItems : ''" @change="budget(($event.target as HTMLInputElement).value)"></label>
    <p class="text-xs text-slate-500">保留 null、false、0；路径缺失报错。显式数量还受运行宿主预算和 10000 硬限约束；最多64字段，输入和输出各限2MiB。</p>
  </div>
</template>
