<script setup lang="ts">
import { computed } from 'vue';
const props = withDefaults(defineProps<{ modelValue: Record<string, unknown>; readonly?: boolean; operation?: string }>(), { operation: 'getObject' });
const emit = defineEmits<{ 'update:modelValue': [value: Record<string, unknown>] }>();
const fields = computed(() => [
  {key:'providerRef',label:'宿主批准的存储引用'},
  {key:'objectKey',label:'私有对象键 / 模板'},
  ...(props.operation === 'putObject' ? [{key:'sourceRef',label:'宿主批准的字节源引用'},{key:'expectedBytes',label:'预期原始字节数 / 模板'}] : [{key:'versionKey',label:'对象版本 / 模板（可选）'}]),
  ...(['getObject', 'putObject'].includes(props.operation) ? [{key:'expectedSha256',label:'预期 SHA-256 / 模板'},{key:'maxBytes',label:props.operation === 'putObject' ? '原始字节上限 / 模板' : '原始及编码结果字节上限 / 模板'}] : []),
]);
function display(value: unknown) { return typeof value === 'string' ? value : value === undefined ? '' : JSON.stringify(value); }
function edit(source: Record<string, unknown>, key: string, value: string) { const next = { ...source }; if (key === 'versionKey' && !value) delete next[key]; else { let parsed: unknown = value; try { parsed = JSON.parse(value); } catch {} next[key] = parsed; } emit('update:modelValue', next); }
</script>
<template>
  <div class="mk-form-grid">
    <p>存储引用可包含本次请求的授权证明，运行时调试会脱敏；使用宿主返回的值或模板，不复制其他请求的运行值。</p>
    <label v-for="field in fields" :key="field.key" class="builder-field mk-form-field"><span>{{ field.label }}</span><input :data-testid="`object-${field.key}`" class="builder-input mk-form-control" :disabled="readonly" :value="display(modelValue[field.key])" @change="edit(modelValue, field.key, ($event.target as HTMLInputElement).value)"></label>
    <label v-if="operation === 'getObject'" class="builder-field mk-form-field"><span>输出编码</span><select data-testid="object-encoding" class="builder-input mk-form-control" :disabled="readonly" :value="modelValue.encoding ?? 'utf8'" @change="edit(modelValue, 'encoding', ($event.target as HTMLSelectElement).value)"><option value="utf8">UTF-8 文本</option><option value="base64">Base64 字节</option></select></label>
    <p v-if="operation === 'getObject'">最多8MiB。宿主决定凭据、桶、超时及实际读取权限；只接受摘要和版本校验后的完整候选。预览不访问存储。</p>
    <p v-else-if="operation === 'putObject'">最多100MiB。字节源由协议适配器或Worker提供，不放入JSON变量。实际大小与摘要完全匹配且存储确认后才返回成功；不可变候选的回收与业务提交由DSL管理。</p>
    <p v-else-if="operation === 'headObject'">宿主决定实际读取权限。元数据不能证明内容摘要或业务授权；不存在返回 found=false，失败返回 errorCode。预览不访问存储。</p>
    <p v-else>物理删除仅作用于宿主批准的对象或精确版本。先由事务 DSL 检查引用、保留锁及回收状态；自动重试事务不能执行外部删除。超时结果不代表对象仍然存在。预览不访问存储。</p>
  </div>
</template>
