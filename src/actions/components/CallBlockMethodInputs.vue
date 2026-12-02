<script setup lang="ts">
import { computed, ref } from 'vue';
import ActionMethodArgumentsEditor from './ActionMethodArgumentsEditor.vue';
import ActionSchemaForm from './ActionSchemaForm.vue';
import { genericField, isRecord, patchRecord, useActionInputContext, useActionText } from '../inputContext';
import { targetMethod, targetMethods } from '../methods';
const context = useActionInputContext();
const tr = useActionText();
const search = ref('');
const blockSelectId = computed(() => `action-block-${context.action.value.uuid}`);
const inputs = computed(() => context.action.value.inputs ?? {});
const blockId = computed(() => typeof inputs.value.blockId === 'string' ? inputs.value.blockId : '');
const methodName = computed(() => typeof inputs.value.method === 'string' ? inputs.value.method : '');
const selectedBlock = computed(() => context.actionBlocks.value.find(block => block.blockId === blockId.value));
const blocks = computed(() => context.actionBlocks.value.filter(block => block.blockId === blockId.value
  || `${block.blockLabel} ${block.blockType} ${block.blockId} ${block.path}`.toLowerCase().includes(search.value.toLowerCase())));
const methods = computed(() => targetMethods(context));
const method = computed(() => targetMethod(context));
const showArguments = computed(() => Boolean(inputs.value.method)
  || Object.keys(inputs.value).some(key => !['blockId', 'method', 'args'].includes(key))
  || (inputs.value.args !== undefined && (!isRecord(inputs.value.args) || Object.keys(inputs.value.args).length > 0)));
const advancedTargets = [
  { ...genericField('blockId', 'string', '动态或未登记的目标 Block。'), displayName: '目标 Block', displayNameEn: 'Target Block' },
  { ...genericField('method', 'string', '动态或未登记的方法名。'), displayName: '方法', displayNameEn: 'Method' }
];
function patch(key: string, value: unknown) { context.replaceInputs(patchRecord(inputs.value, key, value)); }
</script>
<template>
  <div class="call-block-method" data-testid="call-block-method-inputs">
    <div class="mk-form-field">
      <label :for="blockSelectId">{{ tr('目标 Block', 'Target Block') }} <small>string</small></label>
      <input v-model="search" type="search" class="mk-form-control" :aria-label="tr('搜索 Block', 'Search Blocks')" :placeholder="tr('搜索 Block 名称或 ID', 'Search Block name or ID')" data-testid="action-block-search" />
      <select :id="blockSelectId" class="mk-form-control" :value="blockId" data-testid="m-action-event-block" @change="patch('blockId', ($event.target as HTMLSelectElement).value)">
        <option value="">{{ tr('请选择 Block', 'Select a Block') }}</option>
        <option v-if="blockId && !selectedBlock" :value="blockId">{{ blockId }} — {{ tr('未登记，保留原值', 'Unknown; value preserved') }}</option>
        <option v-for="block in blocks" :key="block.blockId" :value="block.blockId">{{ block.path }}{{ block.blockLabel === block.blockType ? '' : ` (${block.blockType})` }} · {{ block.blockId }}</option>
      </select>
    </div>
    <p v-if="selectedBlock" class="mk-form-help">{{ selectedBlock.path }} · {{ selectedBlock.blockId }}</p>
    <label class="mk-form-field">
      <span>{{ tr('方法', 'Method') }} <small>string</small></span>
      <select class="mk-form-control" :value="methodName" :disabled="!selectedBlock" data-testid="m-action-method" @change="patch('method', ($event.target as HTMLSelectElement).value)">
        <option value="">{{ tr('请选择方法', 'Select a method') }}</option>
        <option v-if="methodName && !method" :value="methodName">{{ methodName }} — {{ tr('当前 Block 不支持，保留原值', 'Unavailable; value preserved') }}</option>
        <option v-for="item in methods" :key="item.name" :value="item.name">{{ tr(item.label, item.labelEn || item.name) }} ({{ item.name }})</option>
      </select>
    </label>
    <p v-if="!selectedBlock" class="mk-form-help">{{ tr('选择页面 Block 后显示可调用方法。动态目标可在高级设置中编辑。', 'Select a page Block to see its methods. Edit dynamic targets in Advanced settings.') }}</p>
    <p v-else-if="!methods.length" class="mk-form-help">{{ tr('此 Block 没有可调用的方法。', 'This Block has no callable methods.') }}</p>
    <p v-if="methodName && !method" class="mk-form-help" role="status">{{ tr('原方法和参数已保留，请选择匹配的方法或使用高级设置。', 'The original method and arguments are preserved. Select a matching method or use Advanced settings.') }}</p>
    <p v-if="method" class="mk-form-help" data-testid="action-method-description">{{ tr(method.description, method.descriptionEn || method.description) }}</p>
    <h5 v-if="showArguments">{{ tr('方法参数', 'Method arguments') }}</h5>
    <ActionMethodArgumentsEditor v-if="showArguments" :value="inputs.args" path="inputs/args" :schema="{ type: 'unknown' }" @change="patch('args', $event)" />
    <details data-testid="action-method-advanced"><summary>{{ tr('高级：动态目标或自定义方法', 'Advanced: dynamic target or custom method') }}</summary>
      <ActionSchemaForm :fields="advancedTargets" :values="inputs" @patch="patch" />
    </details>
  </div>
</template>
<style scoped>
.call-block-method { display: grid; gap: 12px; min-width: 0; }
.mk-form-field { display: grid; gap: 8px; min-width: 0; }
select, input { min-width: 0; width: 100%; }
small { color: var(--mk-form-muted); font-weight: normal; }
h5, p { margin: 0; overflow-wrap: anywhere; }
summary { color: var(--mk-form-muted); cursor: pointer; font-size: 12px; margin-bottom: 8px; }
</style>
