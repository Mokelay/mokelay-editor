<script setup lang="ts">
import { computed, ref } from 'vue';

const props = defineProps<{ modelValue: Record<string, unknown>; readonly?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: Record<string, unknown>] }>();
const error = ref('');
const enabled = computed(() => Object.hasOwn(props.modelValue, 'writeScope'));
const scope = computed(() => {
  const value = props.modelValue.writeScope;
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
});
const params = computed(() => {
  const value = scope.value.params;
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
});
function update(value: Record<string, unknown>) {
  if (props.readonly) return;
  emit('update:modelValue', { ...props.modelValue, writeScope: value });
}
function toggle(checked: boolean) {
  if (props.readonly) return;
  const inputs = { ...props.modelValue };
  if (checked) inputs.writeScope = { fragmentUuid: '', params: {} };
  else delete inputs.writeScope;
  error.value = '';
  emit('update:modelValue', inputs);
}
function updateParams(value: Record<string, unknown>) {
  update({ ...scope.value, params: value });
}
function add() {
  let name = 'proof';
  while (Object.hasOwn(params.value, name)) name += '_';
  updateParams({ ...params.value, [name]: '' });
}
function rename(old: string, name: string) {
  if (!name || (name !== old && Object.hasOwn(params.value, name))) {
    error.value = '证明参数名称不能为空或重复。';
    return;
  }
  error.value = '';
  updateParams(Object.fromEntries(Object.entries(params.value).map(([key, value]) => [key === old ? name : key, value])));
}
function edit(name: string, text: string) {
  let value: unknown = text;
  try { value = JSON.parse(text); } catch {}
  updateParams({ ...params.value, [name]: value });
}
</script>

<template>
  <section class="scope-inputs" data-testid="fragment-write-scope-editor">
    <label class="mk-form-field scope-toggle">
      <input data-testid="write-scope-enabled" type="checkbox" :checked="enabled" :disabled="readonly" @change="toggle(($event.target as HTMLInputElement).checked)">
      <span>受控对象写入范围</span>
    </label>
    <template v-if="enabled">
      <label class="builder-field mk-form-field">
        <span>宿主批准的证明 Fragment</span>
        <input data-testid="write-scope-resolver" class="builder-input mk-form-control" :disabled="readonly" :value="scope.fragmentUuid ?? ''" placeholder="approved_subject_proof" @input="update({ ...scope, fragmentUuid: ($event.target as HTMLInputElement).value })">
      </label>
      <div v-for="([name, value], index) in Object.entries(params)" :key="index" class="scope-param">
        <label class="builder-field mk-form-field"><span>证明参数名称</span><input :data-testid="`write-scope-param-name-${index}`" class="builder-input mk-form-control" :disabled="readonly" :value="name" @change="rename(name, ($event.target as HTMLInputElement).value)"></label>
        <label class="builder-field mk-form-field"><span>参数值 / 模板 JSON</span><textarea :data-testid="`write-scope-param-value-${index}`" class="builder-input mk-form-control" :disabled="readonly" :value="JSON.stringify(value)" @change="edit(name, ($event.target as HTMLTextAreaElement).value)" /></label>
        <button :data-testid="`write-scope-remove-param-${index}`" class="mk-form-button" :disabled="readonly" @click="updateParams(Object.fromEntries(Object.entries(params).filter(([key]) => key !== name)))">删除参数</button>
      </div>
      <button data-testid="write-scope-add-param" class="builder-small-button mk-form-button" :disabled="readonly" @click="add">添加证明参数</button>
      <p v-if="error" role="alert">{{ error }}</p>
      <p>证明解析器只读；目标 Fragment、读写表和函数必须由宿主授权。默认解析成员；只有宿主批准的租户范围可返回当前租户，分区类型不能在 DSL 或请求中配置。共享事务内仅切换 subject，identity 保持原调用者；不能与预认证路由、只读范围混用或嵌套。实际读写和回滚请通过服务端测试验收。</p>
    </template>
  </section>
</template>

<style scoped>
.scope-inputs, .scope-param { display: grid; gap: 12px; min-width: 0; }
.scope-toggle { display: flex; align-items: center; gap: 8px; }
.scope-param { border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; }
textarea { min-height: 64px; resize: vertical; }
p { margin: 0; font-size: 12px; color: #64748b; overflow-wrap: anywhere; }
[role="alert"] { color: #be123c; }
</style>
