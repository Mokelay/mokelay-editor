<script lang="ts">
export { mFormEditorTool } from '@/editors/tools/mFormEditorTool';
export type { MFormItemData, MFormProps } from 'mokelay-components/blocks/MForm.vue';
</script>

<script setup lang="ts">
import type EditorJS from '@editorjs/editorjs';
import type { OutputData, ToolSettings } from '@editorjs/editorjs';
import type { MenuConfig } from '@editorjs/editorjs/types/tools';
import { createApp, type App, computed, h, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import MFormItemEditor, {
  normalizeFormItemProps,
  serializeFormItemProps,
  type NormalizedMFormItemProps,
  type MFormItemProps
} from '@/editors/blocks/MFormItemEditor.vue';
import {
  cloneSelectorBlock,
  type StoredBlock,
  normalizeSelectorBlock
} from '@/editors/blocks/mEditorSelectorEditorTool';
import {
  cloneFormItemData,
  normalizeMFormItem,
  normalizeMFormItems,
  normalizeMFormProps,
  normalizeMFormLayout,
  normalizeMFormActionBar,
  normalizeMFormValues,
  normalizeMFormSubmit,
  normalizeMFormProcessors,
  type MFormItemData,
  type MFormProps
} from 'mokelay-components/blocks';
import type { BlockEventsDialogController } from '@/editors/blockEventsDialog';
import type { EditorToolComponentProps, EditorToolPropertyField, ResolvedEditorToolDefinition } from '@/editors/editorToolDefinition';
import { loadEditorComponentDefinition } from '@/editors/editorComponentRuntimeRegistry';
import { getEditorJsI18nMessages, i18n, useI18n } from '@/i18n';
import { cloneBlockEvents, normalizeBlockEvents, type BlockEvent } from 'mokelay-components/blocks';
import MFormRenderer from 'mokelay-components/blocks/MForm.vue';
import type { PageEditorBridge } from '@/editors/pageEditor';

type FormItemToolOptions = {
  data?: Record<string, unknown>;
  config?: Record<string, unknown> & { getFormItems?: () => MFormItemData[] };
  block?: {
    dispatchChange: () => void;
  };
};

type FormItemToolClass = new (options: FormItemToolOptions) => {
  render: () => HTMLElement;
  save: () => Record<string, unknown>;
  destroy: () => void;
  renderSettings: () => MenuConfig;
};

const INTERNAL_FORM_TOOL_NAMES = new Set(['MPage', 'MForm', 'MFormItem', 'MEditorSelector']);
const fallbackFormItemToolName = 'MInput';
const blockEventsIcon = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M5 5h4v4H5V5Zm10 0h4v4h-4V5ZM5 15h4v4H5v-4Zm10.5-.5 3.5 3.5m0-3.5-3.5 3.5M9 7h6M7 9v6M17 9v5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const formItemToolClassCache = new Map<string, FormItemToolClass>();

const props = withDefaults(defineProps<MFormProps & Partial<EditorToolComponentProps> & {
  pageEditor?: PageEditorBridge;
  onChange?: (payload: MFormProps) => void;
  onToolChange?: (payload: MFormProps) => void;
}>(), {
  edit: true,
  items: () => []
});

const emit = defineEmits<{
  (event: 'change', items: MFormItemData[]): void;
}>();

const { t, localeValue } = useI18n();
const rootRef = ref<HTMLElement | null>(null);
const holderRef = ref<HTMLElement | null>(null);
const rendererProps = computed(() => normalizeMFormProps({ ...props, edit: true }));
const previewItems = computed(() => rendererProps.value.items ?? []);

let editor: EditorJS | null = null;
let isSyncingFromProps = false;
let skipNextPropSync = false;
let editorMutationObserver: MutationObserver | null = null;
let scheduledEditorSync: number | null = null;
let editorDataCache: OutputData = buildOutput(previewItems.value);
let toolbarAlignTimer: number | null = null;

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function clearToolbarAlignTimer() {
  if (toolbarAlignTimer === null) return;
  window.clearTimeout(toolbarAlignTimer);
  toolbarAlignTimer = null;
}

function alignOuterToolbarToForm() {
  toolbarAlignTimer = null;

  const root = rootRef.value;
  if (!root) return;

  const block = root.closest('.ce-block') as HTMLElement | null;
  const editorRoot = root.closest('.codex-editor') as HTMLElement | null;
  const toolbar = editorRoot?.querySelector<HTMLElement>(':scope > .ce-toolbar')
    ?? editorRoot?.querySelector<HTMLElement>('.ce-toolbar');
  const plusButton = toolbar?.querySelector<HTMLElement>('.ce-toolbar__plus');

  if (!block || !toolbar || !plusButton) return;

  const blockRect = block.getBoundingClientRect();
  const rootRect = root.getBoundingClientRect();
  const toolbarButtonHeight = plusButton.getBoundingClientRect().height || 26;
  const top = block.offsetTop + (rootRect.top - blockRect.top) + (rootRect.height - toolbarButtonHeight) / 2;

  toolbar.style.top = `${Math.max(0, Math.round(top))}px`;
}

function scheduleOuterToolbarAlignment() {
  if (!props.edit) return;
  clearToolbarAlignTimer();
  toolbarAlignTimer = window.setTimeout(() => {
    alignOuterToolbarToForm();
  }, 0);
}

function normalizeOptionalString(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function createFormItemTool(
  toolName: string,
  definition: Pick<ResolvedEditorToolDefinition, 'toolbox'>,
  formItemDefinition: ResolvedEditorToolDefinition,
  initialEditorBlock: StoredBlock
): FormItemToolClass {
  const cacheKey = `${i18n.locale}:${toolName}:${definition.toolbox.title}:${formItemDefinition.propertyPanel?.title ?? ''}`;
  const cachedTool = formItemToolClassCache.get(cacheKey);
  if (cachedTool) return cachedTool;

  class FormItemTool {
    static get toolbox() {
      return definition.toolbox;
    }

    private readonly state: NormalizedMFormItemProps;
    private wrapper: HTMLElement | null = null;
    private contentRoot: HTMLElement | null = null;
    private vueApp: App<Element> | null = null;
    private propertyComponentApps: App<Element>[] = [];
    private propertyDialog: HTMLDialogElement | null = null;
    private eventsDialog: BlockEventsDialogController | null = null;
    private events: BlockEvent[] = [];
    private fieldDataType = '';
    private hidden = false;
    private toolbarAlignTimer: number | null = null;
    private readonly blockApi?: FormItemToolOptions['block'];
    private readonly pageEditor?: PageEditorBridge;
    private readonly actionContext?: Partial<EditorToolComponentProps>;
    private readonly getFormItems?: () => MFormItemData[];
    private readonly handleToolbarPointer = () => {
      this.scheduleToolbarAlignment();
    };

    constructor({ data, config, block }: FormItemToolOptions) {
      this.blockApi = block;
      this.pageEditor = config?.pageEditor as PageEditorBridge | undefined;
      this.actionContext = config?.actionContext as Partial<EditorToolComponentProps> | undefined;
      this.getFormItems = config?.getFormItems;
      const edit = typeof config?.edit === 'boolean' ? config.edit : true;
      const existingEditor = normalizeSelectorBlock(data?.editor);
      this.events = cloneBlockEvents(data?.events);
      this.fieldDataType = normalizeOptionalString(data?.fieldDataType);
      this.hidden = data?.hidden === true || data?.visible === false;

      this.state = reactive(normalizeFormItemProps({
        ...(data ?? {}),
        edit,
        editor: existingEditor ?? cloneSelectorBlock(initialEditorBlock)
      })) as NormalizedMFormItemProps;
    }

    render() {
      const wrapper = document.createElement('div');
      wrapper.className = 'mokelay-form-item-tool';
      wrapper.dataset.toolName = toolName;
      wrapper.dataset.testid = `form-item-tool-${toolName}`;

      const contentRoot = document.createElement('div');
      contentRoot.className = 'mokelay-form-item-tool__content';
      wrapper.appendChild(contentRoot);

      this.wrapper = wrapper;
      this.contentRoot = contentRoot;
      wrapper.addEventListener('mouseenter', this.handleToolbarPointer);
      wrapper.addEventListener('mousemove', this.handleToolbarPointer);
      this.createPropertyDialog();
      void this.ensureEventsDialog();
      this.mountVueApp();
      return wrapper;
    }

    destroy() {
      this.clearToolbarAlignTimer();
      this.wrapper?.removeEventListener('mouseenter', this.handleToolbarPointer);
      this.wrapper?.removeEventListener('mousemove', this.handleToolbarPointer);
      this.unmountVueApp();
      this.unmountPropertyComponents();
      this.propertyDialog?.remove();
      this.eventsDialog?.destroy();
      this.eventsDialog = null;
      this.propertyDialog = null;
      this.contentRoot = null;
      this.wrapper = null;
    }

    save() {
      const events = cloneBlockEvents(this.events);
      return {
        ...serializeFormItemProps(this.state),
        ...(this.fieldDataType ? { fieldDataType: this.fieldDataType } : {}),
        ...(this.hidden ? { hidden: true } : {}),
        events
      };
    }

    renderSettings(): MenuConfig {
      const settings = [];

      if (this.getPropertyFields().length) {
        settings.push({
          icon: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M19.14 12.94C19.18 12.63 19.2 12.32 19.2 12C19.2 11.68 19.18 11.36 19.13 11.06L21.11 9.51C21.29 9.37 21.34 9.11 21.23 8.9L19.35 5.64C19.24 5.43 18.99 5.35 18.77 5.42L16.44 6.17C15.96 5.8 15.44 5.48 14.87 5.23L14.51 2.75C14.48 2.52 14.28 2.35 14.04 2.35H10.28C10.04 2.35 9.84 2.52 9.81 2.75L9.45 5.23C8.88 5.48 8.36 5.81 7.88 6.17L5.55 5.42C5.33 5.35 5.08 5.43 4.97 5.64L3.09 8.9C2.98 9.11 3.03 9.37 3.21 9.51L5.19 11.06C5.14 11.36 5.12 11.68 5.12 12C5.12 12.32 5.14 12.64 5.19 12.94L3.21 14.49C3.03 14.63 2.98 14.89 3.09 15.1L4.97 18.36C5.08 18.57 5.33 18.65 5.55 18.58L7.88 17.83C8.36 18.2 8.88 18.52 9.45 18.77L9.81 21.25C9.84 21.48 10.04 21.65 10.28 21.65H14.04C14.28 21.65 14.48 21.48 14.51 21.25L14.87 18.77C15.44 18.52 15.96 18.19 16.44 17.83L18.77 18.58C18.99 18.65 19.24 18.57 19.35 18.36L21.23 15.1C21.34 14.89 21.29 14.63 21.11 14.49L19.14 12.94ZM12.16 15.6C10.17 15.6 8.56 13.99 8.56 12C8.56 10.01 10.17 8.4 12.16 8.4C14.15 8.4 15.76 10.01 15.76 12C15.76 13.99 14.15 15.6 12.16 15.6Z" fill="currentColor"/></svg>',
          title: i18n.t('editor.properties'),
          onActivate: () => {
            this.openPropertyDialog();
          },
          closeOnActivate: true
        });
      }

      settings.push({
        icon: blockEventsIcon,
        title: i18n.t('editor.events.menu'),
        onActivate: () => {
          this.openEventsDialog();
        },
        closeOnActivate: true
      });

      return settings as MenuConfig;
    }

    private mountVueApp() {
      if (!this.contentRoot) return;

      const updateState = (payload: MFormItemProps) => {
        Object.assign(this.state, normalizeFormItemProps({ ...this.state, ...payload }, this.state.variableName));
      };

      this.unmountVueApp();
      this.vueApp = createApp({
        render: () => h(MFormItemEditor, {
          ...this.actionContext,
          ...this.state,
          edit: true,
          onToolChange: updateState,
          onChange: updateState
        })
      });
      this.vueApp.mount(this.contentRoot);
    }

    private unmountVueApp() {
      this.vueApp?.unmount();
      this.vueApp = null;
    }

    private clearToolbarAlignTimer() {
      if (this.toolbarAlignTimer === null) return;
      window.clearTimeout(this.toolbarAlignTimer);
      this.toolbarAlignTimer = null;
    }

    private scheduleToolbarAlignment() {
      this.clearToolbarAlignTimer();
      this.toolbarAlignTimer = window.setTimeout(() => {
        this.alignToolbarToFormItem();
      }, 0);
    }

    private alignToolbarToFormItem() {
      this.toolbarAlignTimer = null;

      const root = this.wrapper;
      if (!root) return;

      const block = root.closest('.ce-block') as HTMLElement | null;
      const editorRoot = root.closest('.codex-editor') as HTMLElement | null;
      const toolbar = editorRoot?.querySelector<HTMLElement>(':scope > .ce-toolbar');
      const plusButton = toolbar?.querySelector('.ce-toolbar__plus') as HTMLElement | null;

      if (!block || !toolbar || !plusButton) return;

      const blockRect = block.getBoundingClientRect();
      const itemRect = root.getBoundingClientRect();
      const toolbarButtonHeight = plusButton.getBoundingClientRect().height || 26;
      const top = block.offsetTop + (itemRect.top - blockRect.top) + (itemRect.height - toolbarButtonHeight) / 2;

      toolbar.style.top = `${Math.max(0, Math.round(top))}px`;
    }

    private getPropertyFields() {
      return formItemDefinition.propertyPanel?.fields ?? [];
    }

    private createPropertyDialog() {
      if (!this.wrapper || !this.getPropertyFields().length) return;

      const dialog = document.createElement('dialog');
      dialog.className = 'mk-form-dialog mokelay-editor-tool__property-dialog';
      dialog.dataset.testid = 'tool-property-dialog';
      dialog.dataset.toolName = 'MFormItem';

      const title = formItemDefinition.propertyPanel?.title || i18n.t('editor.propertyDialogTitle');
      const fields = this.getPropertyFields().map((field) => this.renderPropertyField(field)).join('');

      dialog.innerHTML = `
        <form method="dialog" class="mk-form-dialog-panel mokelay-editor-tool__property-panel" data-testid="tool-property-panel">
          <div class="mk-form-dialog-header mokelay-editor-tool__property-header">
            <h3 class="mokelay-editor-tool__property-title" data-testid="tool-property-title">${escapeHtml(title)}</h3>
            <button type="submit" class="mk-form-button mokelay-editor-tool__property-close" data-testid="tool-property-close">${escapeHtml(i18n.t('editor.close'))}</button>
          </div>
          <div class="mk-form-dialog-body mk-form-stack mk-form-scope mokelay-editor-tool__property-body" data-testid="tool-property-body">
            ${fields}
          </div>
        </form>
      `;

      this.wrapper.appendChild(dialog);
      this.propertyDialog = dialog;
      this.bindPropertyInputs();
      this.mountPropertyComponents();
    }

    private async ensureEventsDialog() {
      if (this.eventsDialog || !this.wrapper) return this.eventsDialog;
      const { BlockEventsDialogController } = await import('@/editors/blockEventsDialog');
      if (this.eventsDialog || !this.wrapper) return this.eventsDialog;

      this.eventsDialog = new BlockEventsDialogController({
        owner: this.wrapper,
        toolName,
        eventBlockType: 'MFormItem',
        getEvents: () => cloneBlockEvents(this.events),
        setEvents: (events) => {
          this.events = cloneBlockEvents(events);
          this.blockApi?.dispatchChange();
        },
        pageEditor: this.pageEditor,
        actionContext: this.actionContext
      });
      this.eventsDialog.mount();
      return this.eventsDialog;
    }

    private openPropertyDialog() {
      if (!this.propertyDialog) return;
      this.syncPropertyDialogValues();
      this.mountPropertyComponents();
      if (!this.propertyDialog.open) {
        this.propertyDialog.showModal();
      }
    }

    private async openEventsDialog() {
      const dialog = await this.ensureEventsDialog();
      dialog?.open();
    }

    private syncPropertyDialogValues() {
      if (!this.propertyDialog) return;
      this.propertyDialog.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-property-key]').forEach((input) => {
        const propertyKey = input.dataset.propertyKey;
        if (!propertyKey) return;
        const value = this.getPropertyFieldValue(propertyKey);
        if (input instanceof HTMLInputElement && input.type === 'checkbox') {
          input.checked = value === true;
          return;
        }
        input.value = typeof value === 'string' ? value : '';
      });
    }

    private updateProperty(key: string, value: unknown) {
      Object.assign(this.state, normalizeFormItemProps({
        ...this.state,
        [key]: value,
        edit: true
      }, this.state.variableName));
      this.blockApi?.dispatchChange();
    }

    private getPropertyFieldValue(key: string): unknown {
      return this.state[key as keyof NormalizedMFormItemProps];
    }

    private renderPropertyField(field: EditorToolPropertyField) {
      if (field.type === 'component') {
        return `
          <div class="mk-form-field mokelay-editor-tool__property-field mokelay-editor-tool__property-field--component">
            <span class="mk-form-label mokelay-editor-tool__property-label">${escapeHtml(field.label)}</span>
            <div data-property-component-key="${escapeHtml(field.key)}"></div>
          </div>
        `;
      }
      if (field.type === 'checkbox') {
        return `
          <label class="mk-form-check-row mokelay-editor-tool__property-field mokelay-editor-tool__property-field--checkbox">
            <input
              class="mk-form-check mokelay-editor-tool__property-checkbox"
              data-testid="tool-property-input-${field.key}"
              data-property-key="${field.key}"
              data-property-type="checkbox"
              type="checkbox"
              ${this.getPropertyFieldValue(field.key) === true ? 'checked' : ''}
            />
            <span class="mk-form-label mokelay-editor-tool__property-label">${escapeHtml(field.label)}</span>
          </label>
        `;
      }

      if (field.type === 'select') {
        const value = this.getPropertyFieldValue(field.key);
        const options = (field.options ?? []).map((option) => `
          <option value="${escapeHtml(option.value)}" ${value === option.value ? 'selected' : ''}>${escapeHtml(option.label)}</option>
        `).join('');

        return `
          <label class="mk-form-field mokelay-editor-tool__property-field">
            <span class="mk-form-label mokelay-editor-tool__property-label">${escapeHtml(field.label)}</span>
            <select
              class="mk-form-control mokelay-editor-tool__property-input"
              data-testid="tool-property-input-${field.key}"
              data-property-key="${field.key}"
              data-property-type="select"
            >
              ${options}
            </select>
          </label>
        `;
      }

      const value = this.getPropertyFieldValue(field.key);
      return `
        <label class="mk-form-field mokelay-editor-tool__property-field">
          <span class="mk-form-label mokelay-editor-tool__property-label">${escapeHtml(field.label)}</span>
          <input
            class="mk-form-control mokelay-editor-tool__property-input"
            data-testid="tool-property-input-${field.key}"
            data-property-key="${field.key}"
            data-property-type="text"
            type="text"
            value="${escapeHtml(typeof value === 'string' ? value : '')}"
            placeholder="${escapeHtml(field.placeholder ?? '')}"
          />
        </label>
      `;
    }

    private bindPropertyInputs() {
      if (!this.propertyDialog) return;

      this.propertyDialog.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-property-key]').forEach((input) => {
        const eventName = input instanceof HTMLInputElement
          ? (input.type === 'checkbox' ? 'change' : 'input')
          : 'change';
        input.addEventListener(eventName, () => {
          const propertyKey = input.dataset.propertyKey;
          if (!propertyKey) return;
          this.updateProperty(propertyKey, this.readPropertyInputValue(input));
        });
      });
    }

    private mountPropertyComponents() {
      if (!this.propertyDialog) return;
      this.unmountPropertyComponents();
      this.getPropertyFields().filter((field) => field.type === 'component').forEach((field) => {
        if (!field.component || !this.propertyDialog) return;
        const host = this.propertyDialog.querySelector<HTMLElement>(`[data-property-component-key="${field.key}"]`);
        if (!host) return;
        const app = createApp(field.component, {
          value: this.getPropertyFieldValue(field.key),
          ...(field.getComponentProps?.({ value: this.getPropertyFieldValue(field.key), state: { ...this.state, getFormItems: this.getFormItems }, edit: true }) ?? {}),
          onToolChange: (value: unknown) => this.updateProperty(field.key, value),
          onChange: (value: unknown) => this.updateProperty(field.key, value)
        });
        app.mount(host);
        this.propertyComponentApps.push(app);
      });
    }

    private unmountPropertyComponents() {
      this.propertyComponentApps.forEach((app) => app.unmount());
      this.propertyComponentApps = [];
    }

    private readPropertyInputValue(input: HTMLInputElement | HTMLSelectElement) {
      if (input instanceof HTMLInputElement && input.type === 'checkbox') {
        return input.checked;
      }
      return input.value;
    }
  }

  const createdTool = FormItemTool as unknown as FormItemToolClass;
  formItemToolClassCache.set(cacheKey, createdTool);
  return createdTool;
}

function isAllowedFormItemToolName(toolName: string) {
  return Boolean(toolName) && !INTERNAL_FORM_TOOL_NAMES.has(toolName) && toolName.startsWith('M');
}

async function createFormItemEditorTools(pageEditor?: PageEditorBridge) {
  const { createInitialFormItemEditorBlock, getFormItemToolNames, getFormItemToolbox } =
    await import('@/editors/form/mFormItemTools');
  const formItemDefinition = await loadEditorComponentDefinition('MFormItem');
  if (!formItemDefinition) return {};

  const toolEntries = getFormItemToolNames().flatMap((toolName) => {
    return [[
      toolName,
      {
        class: createFormItemTool(
          toolName,
          { toolbox: getFormItemToolbox(toolName) },
          formItemDefinition,
          createInitialFormItemEditorBlock(toolName)
        ),
        config: {
          edit: true,
          getFormItems: () => getItemsFromOutput(editorDataCache),
          pageEditor,
          actionContext: props
        }
      }
    ]];
  });

  return Object.fromEntries(toolEntries) as Record<string, ToolSettings>;
}

function getBlockToolName(item: MFormItemData) {
  const editorType = item.editor?.type;
  if (editorType && isAllowedFormItemToolName(editorType)) {
    return editorType;
  }

  return fallbackFormItemToolName;
}

function formItemToBlock(item: MFormItemData, index: number): OutputData['blocks'][number] | undefined {
  const toolName = getBlockToolName(item);
  if (!toolName) return undefined;

  return {
    id: `form-item-${item.variableName || index}`,
    type: toolName,
    data: cloneFormItemData(item)
  };
}

function buildOutput(items: MFormItemData[]): OutputData {
  return {
    blocks: items
      .map((item, index) => formItemToBlock(item, index))
      .filter((block): block is OutputData['blocks'][number] => block !== undefined)
  };
}

function getItemsFromOutput(output: OutputData) {
  const blocks = Array.isArray(output.blocks) ? output.blocks : [];

  return blocks
    .filter((block) => isAllowedFormItemToolName(block.type))
    .map((block) => normalizeMFormItem(block.data))
    .filter((item): item is MFormItemData => item !== undefined);
}

function isSameItems(left: MFormItemData[], right: MFormItemData[]) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function notifyChanges(items: MFormItemData[]) {
  const normalizedItems = normalizeMFormItems(items);
  const values = normalizeMFormValues(props.values);
  const defaultValues = normalizeMFormValues(props.defaultValues);
  const submit = normalizeMFormSubmit(props.submit);
  const processors = normalizeMFormProcessors(props.processors);
  const actionBar = normalizeMFormActionBar(props.actionBar ?? props.toolbar);
  const payload = {
    edit: true,
    layout: normalizeMFormLayout(props.layout),
    items: normalizedItems.map((item) => cloneFormItemData(item)),
    ...(actionBar ? { actionBar } : {}),
    ...(Object.keys(values).length ? { values } : {}),
    ...(Object.keys(defaultValues).length ? { defaultValues } : {}),
    ...(Object.keys(submit).length ? { submit } : {}),
    ...(Object.keys(processors).length ? { processors } : {})
  };

  skipNextPropSync = true;
  props.onToolChange?.(payload);
  props.onChange?.(payload);
  emit('change', payload.items);
}

async function syncFromEditorOutput(output: OutputData) {
  const previousItems = getItemsFromOutput(editorDataCache);
  const nextItems = getItemsFromOutput(output);
  editorDataCache = buildOutput(nextItems);

  if (!isSyncingFromProps && !isSameItems(previousItems, nextItems)) {
    notifyChanges(nextItems);
  }
}

function clearScheduledEditorSync() {
  if (scheduledEditorSync === null) return;
  window.clearTimeout(scheduledEditorSync);
  scheduledEditorSync = null;
}

function scheduleEditorSync() {
  if (!editor) return;

  clearScheduledEditorSync();
  scheduledEditorSync = window.setTimeout(async () => {
    scheduledEditorSync = null;
    if (!editor) return;

    try {
      const output = await editor.save();
      await syncFromEditorOutput(output);
    } catch {
      // EditorJS can reject during nested block mounting; the next DOM event will sync again.
    }
  }, 0);
}

function startEditorSyncListeners() {
  const holder = holderRef.value;
  if (!holder) return;

  stopEditorSyncListeners();
  editorMutationObserver = new MutationObserver(() => {
    scheduleEditorSync();
  });
  editorMutationObserver.observe(holder, {
    attributes: true,
    characterData: true,
    childList: true,
    subtree: true
  });

  holder.addEventListener('input', scheduleEditorSync);
  holder.addEventListener('change', scheduleEditorSync);
  holder.addEventListener('click', scheduleEditorSync);
}

function stopEditorSyncListeners() {
  const holder = holderRef.value;
  editorMutationObserver?.disconnect();
  editorMutationObserver = null;
  clearScheduledEditorSync();

  holder?.removeEventListener('input', scheduleEditorSync);
  holder?.removeEventListener('change', scheduleEditorSync);
  holder?.removeEventListener('click', scheduleEditorSync);
}

async function mountEditor() {
  const holder = holderRef.value;
  if (!props.edit || !holder?.isConnected || editor) return;

  editorDataCache = buildOutput(previewItems.value);
  const [{ default: EditorJSConstructor }, tools] = await Promise.all([
    import('@editorjs/editorjs'),
    createFormItemEditorTools(props.pageEditor)
  ]);
  if (!props.edit || holderRef.value !== holder || !holder.isConnected || editor) return;

  const nextEditor = new EditorJSConstructor({
    holder,
    placeholder: t('form.placeholder'),
    tools,
    data: editorDataCache,
    minHeight: 0,
    i18n: {
      messages: getEditorJsI18nMessages(localeValue.value)
    },
    onChange: async () => {
      if (editor !== nextEditor) return;
      const output = await nextEditor.save();
      await syncFromEditorOutput(output);
    }
  });
  editor = nextEditor;

  try {
    await nextEditor.isReady;
  } catch {
    if (editor === nextEditor) editor = null;
    return;
  }

  if (editor !== nextEditor || !holder.isConnected) return;

  startEditorSyncListeners();
}

async function unmountEditor() {
  const currentEditor = editor;
  if (!currentEditor) return;
  editor = null;
  stopEditorSyncListeners();

  try {
    await currentEditor.isReady;
    const output = await currentEditor.save();
    editorDataCache = buildOutput(getItemsFromOutput(output));
  } catch {
    editorDataCache = buildOutput(previewItems.value);
  }

  if (typeof currentEditor.destroy === 'function') {
    currentEditor.destroy();
  }
}

async function rebuildEditor() {
  await unmountEditor();
  await nextTick();
  await mountEditor();
}

async function saveEditor() {
  if (!editor) {
    return editorDataCache;
  }

  const output = await editor.save();
  await syncFromEditorOutput(output);
  return editorDataCache;
}

defineExpose({ saveEditor });

onMounted(async () => {
  await mountEditor();
});

watch(
  previewItems,
  async (nextItems) => {
    if (skipNextPropSync) {
      skipNextPropSync = false;
      return;
    }

    const cachedItems = getItemsFromOutput(editorDataCache);
    if (isSameItems(nextItems, cachedItems)) {
      return;
    }

    isSyncingFromProps = true;
    editorDataCache = buildOutput(nextItems);
    if (editor) {
      await rebuildEditor();
    }
    isSyncingFromProps = false;
  },
  { deep: true }
);

watch(localeValue, async () => {
  if (!editor) return;
  await rebuildEditor();
});

watch(
  () => props.edit,
  async (edit) => {
    if (edit) {
      await nextTick();
      await mountEditor();
      return;
    }

    await unmountEditor();
  }
);

onBeforeUnmount(async () => {
  clearToolbarAlignTimer();
  await unmountEditor();
});
</script>

<template>
  <div
    ref="rootRef"
    class="m-form-editor"
    data-testid="form-editor-wrapper"
    @focusin="scheduleOuterToolbarAlignment"
    @mouseenter="scheduleOuterToolbarAlignment"
    @mousemove="scheduleOuterToolbarAlignment"
  >
    <MFormRenderer v-bind="rendererProps">
      <template #items>
        <div class="m-form-editor__surface" data-testid="form-editor-shell">
          <div ref="holderRef" data-testid="form-editor-surface"></div>
        </div>
      </template>
    </MFormRenderer>
  </div>
</template>

<style scoped>
.m-form-editor { width: 100%; }
.m-form-editor__surface {
  width: 100%;
  min-height: 54px;
  border: 1px dashed rgb(148 163 184 / 0.72);
  border-radius: 8px;
  background: rgb(248 250 252);
  padding: 8px 10px 8px 38px;
}
.m-form-editor :deep(.codex-editor),
.m-form-editor :deep(.codex-editor__redactor) { min-height: 0; }
.m-form-editor :deep(.codex-editor__redactor) { padding-bottom: 0 !important; }
.m-form-editor :deep(.ce-block) { padding: 0; }
.m-form-editor :deep(.ce-block + .ce-block) { margin-top: 10px; }
.m-form-editor :deep(.ce-form-tool--horizontal .codex-editor__redactor) {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.m-form-editor :deep(.ce-form-tool--horizontal .ce-block) {
  flex: 1 1 260px;
  min-width: min(100%, 240px);
}
.m-form-editor :deep(.ce-block__content),
.m-form-editor :deep(.ce-toolbar__content) { max-width: none; margin: 0; }
.m-form-editor :deep(.ce-toolbar__actions) { right: calc(100% + 8px); padding-right: 0; }
.m-form-editor :deep(.ce-popover-item[data-item-name='paragraph']) { display: none; }
.m-form-editor :deep(.ce-paragraph) {
  min-height: 36px;
  padding: 8px 0;
  color: rgb(100 116 139);
  font-size: 14px;
  line-height: 20px;
}
.dark .m-form-editor__surface {
  border-color: rgb(71 85 105 / 0.9);
  background: rgb(15 23 42);
}
</style>
