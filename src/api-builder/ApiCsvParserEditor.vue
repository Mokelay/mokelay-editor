<script setup lang="ts">
import { computed } from 'vue';
const props = defineProps<{ modelValue: unknown }>();
const emit = defineEmits<{ (event: 'update:modelValue', value: unknown): void }>();
const raw = computed(() => Array.isArray(props.modelValue) && props.modelValue.length === 1 ? props.modelValue[0] : props.modelValue);
const options = computed<Record<string, unknown>>(() => raw.value && typeof raw.value === 'object' && !Array.isArray(raw.value) ? raw.value as Record<string, unknown> : {});
const budgets = [{ key: 'maxRows', title: '最多数据行', maximum: 10000 }, { key: 'maxColumns', title: '最多列', maximum: 64 }, { key: 'maxFieldLength', title: '每字段最多 Unicode 码点', maximum: 65536 }, { key: 'maxBytes', title: '输入及解析结果的字节上限', maximum: 8388608 }];
const columns = computed(() => Array.isArray(options.value.allowedColumns) ? options.value.allowedColumns.join(', ') : '');
function budget(key: string, value: string) { emit('update:modelValue', { ...options.value, [key]: Number(value) }); }
function allowed(value: string) { const next = { ...options.value }; if (value.trim()) next.allowedColumns = value.split(',').map(column => column.trim()); else delete next.allowedColumns; emit('update:modelValue', next); }
</script>
<template>
  <div class="mk-form-grid" data-testid="csv-parser-editor">
    <label v-for="item in budgets" :key="item.key" class="mk-form-field"><span>{{ item.title }}</span><input class="mk-form-control" :data-testid="`csv-${item.key}`" type="number" min="1" :max="item.maximum" :value="options[item.key]" @change="budget(item.key, ($event.target as HTMLInputElement).value)"></label>
    <label class="mk-form-field"><span>允许的表头列名（可选，逗号分隔）</span><input class="mk-form-control" data-testid="csv-allowedColumns" :value="columns" @change="allowed(($event.target as HTMLInputElement).value)"></label>
    <p>保留单元格字符串、空值及源文件行号。表头必须唯一；业务必填字段和字段类型由后续 Schema 校验。资源预算必须是静态整数。</p>
  </div>
</template>
