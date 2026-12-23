<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{ modelValue: unknown; depth?: number }>();
const emit = defineEmits<{ 'update:modelValue': [value: Record<string, unknown>] }>();
const schema = computed(() => props.modelValue && typeof props.modelValue === 'object' && !Array.isArray(props.modelValue) ? props.modelValue as Record<string, unknown> : {});
const types = ['object', 'array', 'string', 'integer', 'number', 'boolean', 'null'];
const kind = computed(() => Array.isArray(schema.value.type) ? schema.value.type.find(t => t !== 'null') : schema.value.type ?? 'object');
const properties = computed(() => (schema.value.properties ?? {}) as Record<string, unknown>);
const required = computed(() => (schema.value.required ?? []) as string[]);
function patch(key: string, value: unknown) {
  const next = { ...schema.value };
  if (value === undefined) delete next[key]; else next[key] = value;
  emit('update:modelValue', next);
}
function property(name: string, value: unknown) { patch('properties', { ...properties.value, [name]: value }); }
function addProperty() {
  let index = 1;
  while (Object.prototype.hasOwnProperty.call(properties.value, `field_${index}`)) index++;
  property(`field_${index}`, { type: 'string' });
}
function rename(from: string, to: string) {
  if (!to || from === to || Object.prototype.hasOwnProperty.call(properties.value, to) || ['__proto__', 'constructor', 'prototype'].includes(to)) return;
  emit('update:modelValue', { ...schema.value,
    properties: Object.fromEntries(Object.entries(properties.value).map(([key, value]) => [key === from ? to : key, value])),
    required: required.value.map(key => key === from ? to : key) });
}
function remove(name: string) {
  const next = { ...properties.value }; delete next[name];
  emit('update:modelValue', { ...schema.value, properties: next, required: required.value.filter(key => key !== name) });
}
function nullable(enabled: boolean) { patch('type', enabled ? [kind.value, 'null'] : kind.value); }
function variants(key: 'oneOf' | 'anyOf') { return Array.isArray(schema.value[key]) ? schema.value[key] as unknown[] : []; }
function variant(key: 'oneOf' | 'anyOf', index: number, value: unknown) {
  const next = [...variants(key)]; next[index] = value; patch(key, next);
}
</script>

<template>
  <div class="schema-editor rounded-lg border border-slate-200 p-3 dark:border-slate-700" :data-schema-depth="depth ?? 0">
    <div class="flex flex-wrap gap-3">
      <label class="mk-form-field"><span>类型</span><select data-testid="schema-type" class="mk-form-control" :value="kind" @change="patch('type', ($event.target as HTMLSelectElement).value)"><option v-for="type in types" :key="type" :value="type">{{ type }}</option></select></label>
      <label class="mk-form-check-row"><input type="checkbox" class="mk-form-check" :checked="Array.isArray(schema.type) && schema.type.includes('null')" @change="nullable(($event.target as HTMLInputElement).checked)">允许 null</label>
      <label v-if="kind === 'string'" class="mk-form-field"><span>格式</span><select class="mk-form-control" :value="schema.format ?? ''" @change="patch('format', ($event.target as HTMLSelectElement).value || undefined)"><option value="">无</option><option v-for="format in ['uuid', 'email', 'date', 'date-time', 'uri']" :key="format">{{ format }}</option></select></label>
    </div>
    <label class="mk-form-field"><span>说明</span><input class="mk-form-control" :value="schema.description ?? ''" @change="patch('description', ($event.target as HTMLInputElement).value)"></label>
    <label v-if="schema.$ref" class="mk-form-field"><span>本地引用</span><input class="mk-form-control" :value="schema.$ref" @change="patch('$ref', ($event.target as HTMLInputElement).value)"></label>
    <div v-if="kind === 'object'" class="space-y-3">
      <label class="mk-form-check-row"><input type="checkbox" class="mk-form-check" :checked="schema.additionalProperties !== false" @change="patch('additionalProperties', ($event.target as HTMLInputElement).checked)">允许未声明字段</label>
      <div v-for="(value, name) in properties" :key="String(name)" class="space-y-2 border-l-2 border-teal-200 pl-3">
        <div class="flex flex-wrap gap-2"><input data-testid="schema-property-name" class="mk-form-control" :value="name" @change="rename(String(name), ($event.target as HTMLInputElement).value)">
          <label class="mk-form-check-row"><input type="checkbox" class="mk-form-check" :checked="required.includes(String(name))" @change="patch('required', ($event.target as HTMLInputElement).checked ? [...required, String(name)] : required.filter(key => key !== name))">必填</label>
          <button type="button" class="mk-form-button" @click="remove(String(name))">删除字段</button></div>
        <ApiJsonSchemaEditor v-if="(depth ?? 0) < 16" :model-value="value" :depth="(depth ?? 0) + 1" @update:model-value="property(String(name), $event)" />
      </div>
      <button type="button" data-testid="schema-add-property" class="mk-form-button" @click="addProperty">添加字段</button>
    </div>
    <template v-if="kind === 'array'">
      <label v-for="key in ['minItems', 'maxItems']" :key="key" class="mk-form-field"><span>{{ key }}</span><input type="number" min="0" class="mk-form-control" :value="schema[key]" @change="patch(key, ($event.target as HTMLInputElement).value === '' ? undefined : Number(($event.target as HTMLInputElement).value))"></label>
      <ApiJsonSchemaEditor v-if="(depth ?? 0) < 16" :model-value="schema.items ?? { type: 'string' }" :depth="(depth ?? 0) + 1" @update:model-value="patch('items', $event)" />
    </template>
    <template v-if="['string', 'integer', 'number'].includes(String(kind))">
      <label v-for="key in (kind === 'string' ? ['minLength', 'maxLength'] : ['minimum', 'maximum'])" :key="key" class="mk-form-field"><span>{{ key }}</span><input type="number" class="mk-form-control" :value="schema[key]" @change="patch(key, ($event.target as HTMLInputElement).value === '' ? undefined : Number(($event.target as HTMLInputElement).value))"></label>
      <label class="mk-form-field"><span>枚举（每行一项）</span><textarea class="mk-form-control" :value="Array.isArray(schema.enum) ? schema.enum.join('\n') : ''" @change="patch('enum', ($event.target as HTMLTextAreaElement).value ? ($event.target as HTMLTextAreaElement).value.split('\n').map(value => kind === 'string' ? value : Number(value)) : undefined)"></textarea></label>
    </template>
    <div v-for="key in (['oneOf', 'anyOf'] as const)" :key="key" class="space-y-2">
      <details><summary>{{ key }} 联合类型（{{ variants(key).length }}）</summary>
        <div v-for="(value, index) in variants(key)" :key="index">
          <ApiJsonSchemaEditor v-if="(depth ?? 0) < 16" :model-value="value" :depth="(depth ?? 0) + 1" @update:model-value="variant(key, index, $event)" />
          <button type="button" class="mk-form-button" @click="patch(key, variants(key).filter((_, i) => i !== index))">删除分支</button>
        </div>
        <button type="button" class="mk-form-button" @click="patch(key, [...variants(key), { type: 'object', properties: {} }])">添加分支</button>
      </details>
    </div>
  </div>
</template>
