<script setup lang="ts">
const props = defineProps<{ modelValue: Record<string, unknown>; mode: 'readCookie' | 'readCookies' | 'setCookie'; readonly?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: Record<string, unknown>] }>();
function edit(key: string, value: unknown) { emit('update:modelValue', { ...props.modelValue, [key]: value }); }
function display(value: unknown) { return typeof value === 'string' ? value : value === undefined ? '' : JSON.stringify(value); }
function value(key: string, text: string) { try { edit(key, JSON.parse(text)); } catch { edit(key, text); } }
function expiration(mode: string) {
  const next = { ...props.modelValue }; delete next.maxAge; delete next.expires;
  if (mode === 'absolute') next.expires = '';
  else next.maxAge = 60;
  emit('update:modelValue', next);
}
</script>
<template>
  <div class="cookie-inputs">
    <template v-if="mode === 'readCookies'">
      <label class="builder-field mk-form-field"><span>Cookie 名称前缀</span><input data-testid="cookies-prefix" class="builder-input mk-form-control" :disabled="readonly" :value="display(modelValue.prefix)" @input="value('prefix', ($event.target as HTMLInputElement).value)"></label>
      <label class="builder-field mk-form-field"><span>数量上限</span><input data-testid="cookies-max-items" class="builder-input mk-form-control" :disabled="readonly" :value="display(modelValue.maxItems ?? 30)" @input="value('maxItems', ($event.target as HTMLInputElement).value)"></label>
    </template>
    <label v-else class="builder-field mk-form-field"><span>Cookie 名称</span><input data-testid="cookie-name" class="builder-input mk-form-control" :disabled="readonly" :value="display(modelValue.name)" @input="value('name', ($event.target as HTMLInputElement).value)"></label>
    <template v-if="mode === 'setCookie'">
      <label class="builder-field mk-form-field"><span>Cookie 值或模板</span><input data-testid="cookie-value" class="builder-input mk-form-control" :disabled="readonly" :value="display(modelValue.value)" @input="value('value', ($event.target as HTMLInputElement).value)"></label>
      <label class="builder-field mk-form-field"><span>到期方式</span><select data-testid="cookie-expiration-mode" class="builder-input mk-form-control" :disabled="readonly" :value="modelValue.expires === undefined ? 'relative' : 'absolute'" @change="expiration(($event.target as HTMLSelectElement).value)"><option value="relative">相对有效期</option><option value="absolute">固定到期时间</option></select></label>
      <label v-if="modelValue.expires === undefined" class="builder-field mk-form-field"><span>有效期（秒）</span><input data-testid="cookie-max-age" class="builder-input mk-form-control" :disabled="readonly" :value="display(modelValue.maxAge)" @input="value('maxAge', ($event.target as HTMLInputElement).value)"></label>
      <label v-else class="builder-field mk-form-field"><span>到期时间（ISO / 模板）</span><input data-testid="cookie-expires" class="builder-input mk-form-control" :disabled="readonly" :value="display(modelValue.expires)" @input="value('expires', ($event.target as HTMLInputElement).value)"></label>
      <label class="builder-field mk-form-field"><span>Path</span><input class="builder-input mk-form-control" :disabled="readonly" :value="display(modelValue.path)" @input="edit('path', ($event.target as HTMLInputElement).value)"></label>
      <label class="builder-field mk-form-field"><span>SameSite</span><select class="builder-input mk-form-control" :disabled="readonly" :value="modelValue.sameSite ?? 'lax'" @change="edit('sameSite', ($event.target as HTMLSelectElement).value)"><option value="lax">Lax</option><option value="strict">Strict</option><option value="none">None</option></select></label>
      <label v-for="flag in ['secure', 'httpOnly']" :key="flag" class="mk-form-check-row"><input type="checkbox" class="mk-form-check" :disabled="readonly" :checked="modelValue[flag] !== false" @change="edit(flag, ($event.target as HTMLInputElement).checked)">{{ flag }}</label>
    </template>
  </div>
</template>
<style scoped>.cookie-inputs { display:grid; gap:12px; }</style>
