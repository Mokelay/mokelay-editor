import { inject, type ComputedRef, type InjectionKey } from 'vue';
import type { ActionConfig, ActionInputDefinition } from 'mokelay-components/actions';
import type { BlockDataSource } from 'mokelay-components/runtime';
import type { ActionBlockTarget, EditorToolComponentProps } from '@/editors/editorToolDefinition';
import { useI18n } from '@/i18n';

export type JsonDraft = { text: string; source: string; error: boolean; typeError?: string; open?: boolean };
export type ValueDraft = { fixed?: unknown; template?: unknown; enabled?: boolean; source?: 'fixed' | 'template' };
export interface ActionInputContext {
  action: ComputedRef<ActionConfig>;
  actions: ComputedRef<ActionConfig[]>;
  blocks: ComputedRef<BlockDataSource[]>;
  actionBlocks: ComputedRef<ActionBlockTarget[]>;
  host: EditorToolComponentProps;
  drafts: Map<string, JsonDraft>;
  valueDrafts: Map<string, ValueDraft>;
  replaceInputs: (inputs: Record<string, unknown>) => void;
}
export const ActionInputContextKey: InjectionKey<ActionInputContext> = Symbol('ActionInputContext');
export function useActionInputContext() {
  const context = inject(ActionInputContextKey);
  if (!context) throw new Error('Action field requires an Action Input context');
  return context;
}
export function useActionText() {
  const { locale } = useI18n();
  return (zh: string, en: string) => locale.value === 'en' ? en : zh;
}
export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
export function valueKind(value: unknown): string {
  if (value === undefined) return 'unset';
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (isRecord(value) && typeof value.template === 'string') return 'template';
  return typeof value;
}
export function genericField(key: string, type = 'unknown', description = ''): ActionInputDefinition {
  return { key, type, displayName: key, description: description || '额外参数：原有配置会保留。',
    descriptionEn: description || 'Additional parameter; existing values are preserved.', supportsTemplate: true,
    supportsProcessors: true, editor: { type: 'MActionValueEditor', data: { valueType: type } } };
}
export function patchRecord(value: Record<string, unknown>, key: string, next: unknown) {
  const result = { ...value };
  if (next === undefined) delete result[key];
  else Object.defineProperty(result, key, { value: next, enumerable: true, configurable: true, writable: true });
  return result;
}

// Drafts belong to the value being edited, including when its object key or
// array index changes. Remap both source alternatives and unfinished JSON.
export function moveValueDrafts(context: ActionInputContext, path: string, rename: (segment: string) => string | undefined) {
  const prefix = `${context.action.value.uuid}:${path}/`;
  for (const drafts of [context.drafts, context.valueDrafts]) {
    const moved: Array<[string, JsonDraft | ValueDraft]> = [];
    for (const [key, draft] of drafts) {
      if (!key.startsWith(prefix)) continue;
      const suffix = key.slice(prefix.length);
      const segment = suffix.split(/[/:]/, 1)[0];
      const next = rename(segment);
      if (next === segment) continue;
      drafts.delete(key);
      if (next !== undefined) moved.push([`${prefix}${next}${suffix.slice(segment.length)}`, draft]);
    }
    for (const [key, draft] of moved) (drafts as Map<string, JsonDraft | ValueDraft>).set(key, draft);
  }
}
