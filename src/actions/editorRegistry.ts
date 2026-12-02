import { defineAsyncComponent, type Component } from 'vue';
import { isRegisteredEditorComponent, loadEditorComponentDefinition } from '@/editors/editorComponentRegistry';

// Action-only editors live in the IDE. Runtime metadata references these names only.
export const actionInputEditors: Record<string, Component> = {
  MActionFormValuesEditor: defineAsyncComponent(() => import('./components/ActionFormValuesEditor.vue')),
  MActionValueEditor: defineAsyncComponent(() => import('./components/ActionValueEditor.vue')),
  MActionTargetEditor: defineAsyncComponent(() => import('./components/ActionTargetEditor.vue')),
  MActionPageReferenceEditor: defineAsyncComponent(() => import('./components/ActionPageReferenceEditor.vue')),
  MActionMethodArgumentsEditor: defineAsyncComponent(() => import('./components/ActionMethodArgumentsEditor.vue')),
  MDatasourceEditor: defineAsyncComponent(async () => (await loadEditorComponentDefinition('MDatasourceEditor'))!.component)
};
const customEditors = new Map<string, Component>();
export function resolveActionInputEditor(name: string): Component | undefined {
  if (actionInputEditors[name]) return actionInputEditors[name];
  if (!isRegisteredEditorComponent(name)) return undefined;
  if (!customEditors.has(name)) customEditors.set(name,
    defineAsyncComponent(async () => (await loadEditorComponentDefinition(name))!.component));
  return customEditors.get(name);
}
