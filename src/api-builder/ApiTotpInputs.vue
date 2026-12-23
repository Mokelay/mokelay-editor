<script setup lang="ts">
const props = defineProps<{ modelValue: Record<string, unknown>; readonly?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: Record<string, unknown>] }>();
function edit(key: string, value: unknown) { emit('update:modelValue', { ...props.modelValue, [key]: value }); }
function display(value: unknown) { return typeof value === 'string' ? value : value === undefined ? '' : JSON.stringify(value); }
function text(key: string, value: string) {
  if (key === 'at' && !value.trim()) { const next = { ...props.modelValue }; delete next.at; emit('update:modelValue', next); return; }
  try { edit(key, JSON.parse(value)); } catch { edit(key, value); }
}
</script>
<template>
  <div class="totp-inputs">
    <label v-for="field in [{ key: 'credentialRef', label: '宿主批准的密钥引用' }, { key: 'code', label: '验证码 / 模板' }, { key: 'at', label: '宿主时间 / 模板（省略使用服务器时钟）' }]" :key="field.key" class="builder-field mk-form-field">
      <span>{{ field.label }}</span><input :data-testid="`totp-${field.key}`" class="builder-input mk-form-control" :disabled="readonly" :value="display(modelValue[field.key])" @input="text(field.key, ($event.target as HTMLInputElement).value)">
    </label>
    <label class="builder-field mk-form-field"><span>算法</span><select data-testid="totp-algorithm" class="builder-input mk-form-control" :disabled="readonly" :value="modelValue.algorithm ?? 'sha1'" @change="edit('algorithm', ($event.target as HTMLSelectElement).value)"><option value="sha1">SHA-1</option><option value="sha256">SHA-256</option><option value="sha512">SHA-512</option></select></label>
    <label class="builder-field mk-form-field"><span>位数</span><select data-testid="totp-digits" class="builder-input mk-form-control" :disabled="readonly" :value="modelValue.digits ?? 6" @change="edit('digits', Number(($event.target as HTMLSelectElement).value))"><option :value="6">6</option><option :value="8">8</option></select></label>
    <label class="builder-field mk-form-field"><span>时间步（秒）</span><input data-testid="totp-period" type="number" min="15" max="120" class="builder-input mk-form-control" :disabled="readonly" :value="modelValue.periodSeconds ?? 30" @input="edit('periodSeconds', Number(($event.target as HTMLInputElement).value))"></label>
    <label class="builder-field mk-form-field"><span>前后容差（时间步）</span><input data-testid="totp-window" type="number" min="0" max="2" class="builder-input mk-form-control" :disabled="readonly" :value="modelValue.window ?? 1" @input="edit('window', Number(($event.target as HTMLInputElement).value))"></label>
    <p>返回匹配时间步；需要在事务内检查并消费 last_used_step。验证需使用真实服务。</p>
  </div>
</template>
<style scoped>.totp-inputs { display:grid; gap:12px; } p { margin:0; font-size:12px; color:#64748b; }</style>
