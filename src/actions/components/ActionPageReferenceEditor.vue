<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import type { ActionConfig } from 'mokelay-components/actions';
import type { PageReference } from '@/editors/pageEditor';
import { listPages, listSystemPages, type PageListItem } from '@/services/pagesApi';
import { isRecord, useActionInputContext, useActionText } from '../inputContext';
const context = useActionInputContext();
const tr = useActionText();
const props = context.host;
const { pageEditor, edit } = props;
const selectedAction = computed<ActionConfig>(() => JSON.parse(JSON.stringify(context.action.value)));
const selectedOpenDialogTarget = computed(() => readOpenDialogTarget(selectedAction.value));
const pageOptions = ref<PageListItem[]>([]);
const pagesLoading = ref(false);
const pagesError = ref('');
const pageSearch = ref('');
const pageKindFilter = ref<'all' | 'main' | 'sub'>('all');
const relationNotice = ref('');
let pagesLoadId = 0;
let disposed = false;
onBeforeUnmount(() => { disposed = true; pagesLoadId++; });
const filteredPageOptions = computed(() => {
  const query = pageSearch.value.trim().toLowerCase();
  return pageOptions.value.filter(page => (pageKindFilter.value === 'all' || (pageKindFilter.value === 'sub' ? page.subPage : !page.subPage))
    && (!query || page.name.toLowerCase().includes(query) || page.uuid.toLowerCase().includes(query)));
});
function emitChanges() { if (!disposed) context.replaceInputs(selectedAction.value.inputs ?? {}); }
function hasOwn(value: Record<string, unknown>, key: string) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function readOpenDialogTarget(action: ActionConfig | null): {
  target: PageReference | null;
  error: string;
  rawUuid: unknown;
} {
  if (!action || action.action !== 'open_dialog') {
    return { target: null, error: '', rawUuid: undefined };
  }
  const inputs = isRecord(action.inputs) ? action.inputs : {};
  const hasCanonical = hasOwn(inputs, 'pageUUID');
  const hasLegacy = hasOwn(inputs, 'pageUuid');
  if (hasCanonical && hasLegacy) {
    return {
      target: null,
      error: tr('页面目标不能同时配置 pageUUID 和 pageUuid，请重新选择固定页面。', 'Both pageUUID and pageUuid are set. Select a fixed page again.'),
      rawUuid: inputs.pageUUID
    };
  }
  const rawUuid = hasCanonical ? inputs.pageUUID : inputs.pageUuid;
  if (typeof rawUuid !== 'string' || !rawUuid.trim() || rawUuid.includes('{{') || rawUuid.includes('}}')) {
    return {
      target: null,
      error: rawUuid === undefined || rawUuid === ''
        ? tr('请选择固定页面。', 'Select a fixed page.')
        : tr('不支持动态页面目标，请重新选择固定页面。', 'Dynamic page targets are unsupported. Select a fixed page.'),
      rawUuid
    };
  }
  if (inputs.pageSource !== undefined && inputs.pageSource !== 'user' && inputs.pageSource !== 'system') {
    return { target: null, error: tr('页面来源配置无效。', 'Invalid page source.'), rawUuid };
  }
  return {
    target: {
      uuid: rawUuid.trim(),
      source: inputs.pageSource === 'system' ? 'system' : 'user'
    },
    error: '',
    rawUuid
  };
}

function pageOptionValue(page: Pick<PageListItem, 'source' | 'uuid'>) {
  return `${page.source}:${page.uuid}`;
}

function isPageReferenceAllowed(page: Pick<PageListItem, 'source' | 'uuid'>) {
  return props.pageEditor?.canReference({ uuid: page.uuid, source: page.source }).allowed ?? true;
}

function selectedPageOptionValue() {
  const target = selectedOpenDialogTarget.value.target;
  return target ? pageOptionValue(target) : '';
}

function updateOpenDialogInputs(patch: Record<string, unknown>) {
  const action = selectedAction.value;
  if (!action || action.action !== 'open_dialog') return;
  const inputs = isRecord(action.inputs) ? { ...action.inputs } : {};
  Object.assign(inputs, patch);
  if (Object.prototype.hasOwnProperty.call(patch, 'pageUUID')) {
    delete inputs.pageUuid;
  }
  action.inputs = inputs;
  relationNotice.value = '';
  emitChanges();
}

function selectOpenDialogPage(value: string) {
  const separatorIndex = value.indexOf(':');
  if (separatorIndex < 0) return;
  const source = value.slice(0, separatorIndex) === 'system' ? 'system' : 'user';
  const uuid = value.slice(separatorIndex + 1).trim();
  if (!uuid) return;
  updateOpenDialogInputs({ pageUUID: uuid, pageSource: source });
}

async function refreshPageOptions() {
  const loadId = ++pagesLoadId;
  pagesLoading.value = true;
  pagesError.value = '';
  try {
    const [userPages, systemPages] = await Promise.allSettled([
      listPages({ page: 1, pageSize: 1000 }),
      listSystemPages()
    ]);
    if (loadId !== pagesLoadId) return;
    pageOptions.value = [
      ...(userPages.status === 'fulfilled' ? userPages.value : []),
      ...(systemPages.status === 'fulfilled' ? systemPages.value : [])
    ];
    if (userPages.status === 'rejected' && systemPages.status === 'rejected') {
      pagesError.value = tr('页面列表加载失败。', 'Unable to load pages.');
    }
  } finally {
    if (loadId === pagesLoadId) pagesLoading.value = false;
  }
}

async function createOpenDialogPage() {
  const action = selectedAction.value;
  if (!action || !props.pageEditor) return;
  pagesError.value = '';
  if (!props.pageEditor.canCreateSubPage) {
    pagesError.value = tr('当前为临时编排会话，不能创建子页面。', 'Subpages cannot be created in a temporary session.');
    return;
  }
  try {
    const result = await props.pageEditor.createUserSubPage({
      kind: 'open_dialog',
      blockId: props.currentBlockId,
      actionUuid: action.uuid
    }, {
      name: typeof action.inputs?.title === 'string' ? action.inputs.title : undefined
    });
    if (disposed || result.status !== 'saved') return;
    const page: PageListItem = {
      uuid: result.page.uuid,
      name: result.page.name,
      source: 'user',
      subPage: result.page.subPage,
      quotes: result.page.quotes,
      dependencies: result.page.dependencies
    };
    pageOptions.value = [page, ...pageOptions.value.filter((item) => pageOptionValue(item) !== pageOptionValue(page))];
    updateOpenDialogInputs({ pageUUID: page.uuid, pageSource: 'user' });
    relationNotice.value = tr('子页面已保存；待当前页面保存后建立引用关系。', 'Subpage saved; the reference will be established when this page is saved.');
  } catch (error) {
    pagesError.value = error instanceof Error ? error.message : tr('无法打开子页面编排器。', 'Unable to open the subpage editor.');
  }
}

async function editOpenDialogPage() {
  const action = selectedAction.value;
  const target = selectedOpenDialogTarget.value.target;
  if (!action || !target || !props.pageEditor) return;
  pagesError.value = '';
  try {
    await props.pageEditor.openExisting(target, {
      kind: 'open_dialog',
      blockId: props.currentBlockId,
      actionUuid: action.uuid
    });
  } catch (error) {
    pagesError.value = error instanceof Error ? error.message : tr('无法打开子页面编排器。', 'Unable to open the subpage editor.');
  }
}


void refreshPageOptions();
</script>
<template>
  <div class="action-page-reference" data-testid="m-action-open-dialog-fields">
                <div class="m-action-editor__page-filters">
                  <input class="mk-form-control" v-model="pageSearch" type="search" :placeholder="tr('按名称或 UUID 搜索', 'Search by name or UUID')" data-testid="m-action-page-search" />
                  <select class="mk-form-control" v-model="pageKindFilter" data-testid="m-action-page-kind-filter">
                    <option value="all">{{ tr('全部页面', 'All pages') }}</option>
                    <option value="main">{{ tr('主页面', 'Main page') }}</option>
                    <option value="sub">{{ tr('子页面', 'Subpage') }}</option>
                  </select>
                </div>

                <label class="mk-form-field">
                  <span>{{ tr('固定页面目标', 'Fixed page target') }}</span>
                  <select class="mk-form-control"
                    :value="selectedPageOptionValue()"
                    data-testid="m-action-dialog-page"
                    @change="selectOpenDialogPage(($event.target as HTMLSelectElement).value)"
                  >
                    <option value="">{{ tr('请选择页面', 'Select a page') }}</option>
                    <option
                      v-if="selectedOpenDialogTarget.target && !pageOptions.some((page) => pageOptionValue(page) === selectedPageOptionValue())"
                      :value="selectedPageOptionValue()"
                    >
                      {{ selectedOpenDialogTarget.target.uuid }} · {{ tr('当前配置', 'Current value') }}
                    </option>
                    <option
                      v-for="page in filteredPageOptions"
                      :key="pageOptionValue(page)"
                      :value="pageOptionValue(page)"
                      :disabled="!isPageReferenceAllowed(page)"
                    >
                      {{ page.name || page.uuid }} · {{ page.source === 'system' ? tr('系统', 'System') : tr('用户', 'User') }} · {{ page.subPage ? tr('子页面', 'Subpage') : tr('主页面', 'Main page') }}{{ isPageReferenceAllowed(page) ? '' : tr(' · 循环引用', ' · Cyclic reference') }}
                    </option>
                  </select>
                </label>

                <p v-if="selectedOpenDialogTarget.error" class="m-action-editor__error" data-testid="m-action-page-target-error">
                  {{ selectedOpenDialogTarget.error }}
                </p>

                <div class="m-action-editor__page-actions">
                  <button class="mk-form-button" type="button" :disabled="!pageEditor || !edit || !pageEditor.canCreateSubPage" data-testid="m-action-create-subpage" @click="createOpenDialogPage">
                    {{ tr('新建子页面', 'Create subpage') }}
                  </button>
                  <button class="mk-form-button"
                    type="button"
                    :disabled="!pageEditor || !selectedOpenDialogTarget.target"
                    data-testid="m-action-edit-subpage"
                    @click="editOpenDialogPage"
                  >
                    {{ selectedOpenDialogTarget.target?.source === 'system' || !pageEditor?.canPersist ? tr('临时编排页面', 'Edit temporarily') : tr('编排页面', 'Edit page') }}
                  </button>
                  <button class="mk-form-button" type="button" :disabled="pagesLoading" data-testid="m-action-refresh-pages" @click="refreshPageOptions">
                    {{ pagesLoading ? tr('加载中…', 'Loading…') : tr('刷新列表', 'Refresh') }}
                  </button>
                </div>


    <p v-if="pagesError" class="mk-form-error">{{ pagesError }}</p>
    <p v-if="relationNotice" class="mk-form-help" data-testid="m-action-relation-notice">{{ relationNotice }}</p>
  </div>
</template>
<style scoped>
.action-page-reference { display: grid; gap: 8px; }
.m-action-editor__page-filters, .m-action-editor__page-actions { display: flex; flex-wrap: wrap; gap: 6px; }
.m-action-editor__page-actions button { flex: 1; }
</style>
