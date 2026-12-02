import { resolveLocalizedValue } from 'mokelay-components/runtime';
import { getContentEditingLocale, getContentLocaleConfig } from '@/composables/useContentLocalization';
import type { ActionBlockTarget } from '@/editors/editorToolDefinition';
import { isRecord } from './inputContext';

/** Traverse stored block slots only. Business values, events and remote pages
 * are deliberately not traversed as layout structure. */
export function collectActionBlocks(blocks: unknown): ActionBlockTarget[] {
  const targets = new Map<string, ActionBlockTarget>();
  const label = (value: unknown): string => resolveLocalizedValue(value, getContentEditingLocale(), getContentLocaleConfig())
    || (isRecord(value) ? String(value.zh ?? value.en ?? value.raw ?? '') : '');
  const visit = (value: unknown, ancestors: string[]) => {
    if (Array.isArray(value)) { value.forEach(child => visit(child, ancestors)); return; }
    if (!isRecord(value)) return;
    if (typeof value.type !== 'string' || typeof value.id !== 'string' || !value.id) return;
    const data = isRecord(value.data) ? value.data : {};
    const blockLabel = label(data.label ?? data.title ?? data.labelName ?? data.name) || value.type;
    const path = [...ancestors, blockLabel];
    if (!targets.has(value.id)) targets.set(value.id, {
      blockId: value.id, blockType: value.type, blockLabel, path: path.join(' / '), data
    });
    if (['MPage', 'MLayoutGrid'].includes(value.type)) visit(data.value, path);
    visit(data.blocks, path);
    if (Array.isArray(data.areas)) data.areas.forEach(area => { if (isRecord(area)) visit(area.blocks, path); });
    if (Array.isArray(data.cols)) data.cols.forEach(col => { if (isRecord(col)) visit(col.blocks, path); });
    if (Array.isArray(data.columns)) data.columns.forEach(col => { if (isRecord(col)) visit(col.columnContent, path); });
    if (Array.isArray(data.tabs)) data.tabs.forEach(tab => {
      if (isRecord(tab)) { visit(tab.content, path); visit(tab.value, path); }
    });
    if (value.type === 'MForm' && Array.isArray(data.items)) data.items.forEach(item => {
      if (isRecord(item)) visit(item.editor, [...path, label(item.labelName) || String(item.variableName || '')]);
    });
    if (value.type === 'MFormItem') visit(data.editor, path);
    if (value.type === 'MEditorSelector') visit(data.value, path);
  };
  visit(blocks, []);
  return [...targets.values()];
}
