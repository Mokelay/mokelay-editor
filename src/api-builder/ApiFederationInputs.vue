<script setup lang="ts">
import { computed } from 'vue';
const props = defineProps<{ modelValue: Record<string, unknown>; functionName: string; readonly?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: Record<string, unknown>] }>();
const object = (value: unknown): Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const profile = computed(() => object(props.modelValue.profile));
const templated = computed(() => typeof profile.value.template === 'string');
const fields = computed(() => profile.value.protocol === 'saml'
  ? ['issuer', 'clientId', 'ssoUrl', 'certificate']
  : ['issuer', 'clientId', 'credentialRef', 'authorizationEndpoint', 'tokenEndpoint', 'jwksUri']);
const labels: Record<string, string> = { issuer: '登记签发方', clientId: 'Client ID / SP Audience', credentialRef: '客户端密钥引用', authorizationEndpoint: '授权端点', tokenEndpoint: 'Token 端点', jwksUri: 'JWKS 端点', ssoUrl: 'SAML 登录端点', certificate: '登记 IdP 公钥证书', secretReference: '临时协议材料保险库引用', state: '回调 state / RelayState', response: '授权码 / SAMLResponse', id: 'SAML 请求 ID', createdAt: '事务创建时间' };
function display(value: unknown) { return typeof value === 'string' ? value : value === undefined ? '' : JSON.stringify(value); }
function parse(value: string) { try { return JSON.parse(value); } catch { return value; } }
function edit(key: string, value: unknown) { emit('update:modelValue', { ...props.modelValue, [key]: value }); }
function nested(group: string, key: string, value: string) { edit(group, { ...object(props.modelValue[group]), [key]: parse(value) }); }
function mode(value: string) { edit('profile', value === 'template' ? { template: '{{blocks.provider.outputs.result.profile}}' } : { protocol: 'oidc', issuer: '', clientId: '', credentialRef: '', authorizationEndpoint: '', tokenEndpoint: '', jwksUri: '' }); }
function protocol(value: string) { edit('profile', value === 'saml' ? { protocol: value, issuer: profile.value.issuer ?? '', clientId: profile.value.clientId ?? '', ssoUrl: '', certificate: '' } : { protocol: value, issuer: profile.value.issuer ?? '', clientId: profile.value.clientId ?? '', credentialRef: '', authorizationEndpoint: '', tokenEndpoint: '', jwksUri: '' }); }
</script>
<template>
  <div class="federation-inputs">
    <label class="builder-field mk-form-field"><span>身份源配置来源</span><select data-testid="federation-profile-mode" class="builder-input mk-form-control" :disabled="readonly" :value="templated ? 'template' : 'literal'" @change="mode(($event.target as HTMLSelectElement).value)"><option value="literal">登记配置字段</option><option value="template">完整配置模板</option></select></label>
    <label v-if="templated" class="builder-field mk-form-field"><span>配置模板（保留处理器）</span><textarea data-testid="federation-profile-template" class="builder-input mk-form-control" :disabled="readonly" :value="display(modelValue.profile)" @change="edit('profile', parse(($event.target as HTMLTextAreaElement).value))" /></label>
    <template v-else>
      <label class="builder-field mk-form-field"><span>协议</span><select data-testid="federation-protocol" class="builder-input mk-form-control" :disabled="readonly" :value="profile.protocol ?? 'oidc'" @change="protocol(($event.target as HTMLSelectElement).value)"><option value="oidc">OIDC</option><option value="saml">SAML 2.0</option></select></label>
      <label v-for="key in fields" :key="key" class="builder-field mk-form-field"><span>{{ labels[key] }}</span><textarea v-if="key === 'certificate'" :data-testid="`federation-${key}`" class="builder-input mk-form-control" :disabled="readonly" :value="display(profile[key])" @change="nested('profile', key, ($event.target as HTMLTextAreaElement).value)" /><input v-else :data-testid="`federation-${key}`" class="builder-input mk-form-control" :disabled="readonly" :value="display(profile[key])" @input="nested('profile', key, ($event.target as HTMLInputElement).value)"></label>
    </template>
    <template v-if="functionName !== 'federationCheck'">
      <label class="builder-field mk-form-field"><span>{{ labels.secretReference }}</span><input data-testid="federation-secretReference" class="builder-input mk-form-control" :disabled="readonly" :value="display(modelValue.secretReference)" @input="edit('secretReference', parse(($event.target as HTMLInputElement).value))"></label>
      <label v-for="key in ['id', 'createdAt']" :key="key" class="builder-field mk-form-field"><span>{{ labels[key] }}</span><input :data-testid="`federation-request-${key}`" class="builder-input mk-form-control" :disabled="readonly" :value="display(object(modelValue.request)[key])" @input="nested('request', key, ($event.target as HTMLInputElement).value)"></label>
    </template>
    <template v-if="functionName === 'federationVerify'">
      <label v-for="key in ['state', 'response']" :key="key" class="builder-field mk-form-field"><span>{{ labels[key] }}</span><input :data-testid="`federation-${key}`" class="builder-input mk-form-control" :disabled="readonly" :value="display(modelValue[key])" @input="edit(key, parse(($event.target as HTMLInputElement).value))"></label>
    </template>
    <p>宿主批准端点、凭据及回调地址。验证仅产生候选证明；业务 Fragment 必须在事务内复验身份源版本、映射和防重放。请使用真实服务验证协议。</p>
  </div>
</template>
<style scoped>.federation-inputs { display:grid; gap:12px; } p { margin:0; font-size:12px; color:#64748b; } textarea { min-height:72px; }</style>
