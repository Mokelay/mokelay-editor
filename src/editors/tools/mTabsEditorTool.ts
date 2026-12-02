import { defineEditorTool } from "@/editors/editorToolDefinition";
import {
  normalizeTabs,
  type MTabsProps
} from 'mokelay-components/blocks/MTabs.vue';

/**
 * @clientBlockDoc
 * {
 *   "version": 1,
 *   "blockType": "MTabs",
 *   "displayName": "页签",
 *   "category": "content",
 *   "description": "页签容器，按配置渲染多个页面或内容区，并支持当前页签切换。",
 *   "status": "active",
 *   "registration": {
 *     "sourceKind": "mokelay-components",
 *     "sourcePackage": "mokelay-components",
 *     "componentName": "MTabs",
 *     "toolSymbol": "mTabsEditorTool",
 *     "editorEnabled": true,
 *     "toolboxVisible": true,
 *     "sortOrder": 200
 *   },
 *   "toolbox": {
 *     "title": {
 *       "zh": "页签",
 *       "en": "Tabs"
 *     },
 *     "icon": "<svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><rect x=\"3\" y=\"6\" width=\"18\" height=\"12\" rx=\"3\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"/><path d=\"M10 6v12M3 11h7\" stroke=\"currentColor\" stroke-width=\"2\"/></svg>"
 *   },
 *   "defaultData": {
 *     "tabs": [],
 *     "activeTabId": ""
 *   },
 *   "properties": [
 *     {
 *       "key": "tabs",
 *       "optional": true,
 *       "tsType": "MTabsTab[]",
 *       "source": "submodule/mokelay-components/src/blocks/MTabs.vue",
 *       "declaredInProps": true,
 *       "configurable": true,
 *       "localizablePaths": [
 *         "[].name"
 *       ],
 *       "label": "页签配置",
 *       "type": "component",
 *       "component": "MTabsConfigEditor"
 *     },
 *     {
 *       "key": "activeTabId",
 *       "optional": true,
 *       "tsType": "string",
 *       "source": "submodule/mokelay-components/src/blocks/MTabs.vue",
 *       "declaredInProps": true,
 *       "configurable": false,
 *       "label": "激活页签 ID"
 *     }
 *   ],
 *   "events": [
 *     {
 *       "event": "change",
 *       "label": "页签变化",
 *       "description": "切换到不同的有效页签并通知变更时触发；通过 event.activeTabId 和 event.tabs 读取活动页签及列表。",
 *       "payload": "payload: MTabsProps",
 *       "trigger": "Public onChange callback",
 *       "source": "submodule/mokelay-components/src/blocks/MTabs.vue"
 *     }
 *   ],
 *   "methods": [
 *     {
 *       "name": "getData",
 *       "exposed": true,
 *       "async": false,
 *       "params": [],
 *       "returns": "unknown",
 *       "source": "submodule/mokelay-components/src/blocks/MTabs.vue",
 *       "label": "获取数据",
 *       "actionCallable": true,
 *       "description": "读取当前组件的数据快照，供后续动作引用。",
 *       "labelEn": "Read data"
 *     },
 *     {
 *       "name": "setActiviTabId",
 *       "exposed": true,
 *       "async": false,
 *       "params": [
 *         {
 *           "name": "activeTabId",
 *           "label": "目标页签",
 *           "type": "string",
 *           "description": "要激活的页签 ID；保留原方法名和 tabId/id 参数兼容。",
 *           "optional": false,
 *           "editor": {
 *             "type": "MActionValueEditor",
 *             "data": {}
 *           },
 *           "labelEn": "Target tab",
 *           "descriptionEn": "ID of the tab to activate; legacy tabId and id remain supported."
 *         }
 *       ],
 *       "returns": "unknown",
 *       "source": "submodule/mokelay-components/src/blocks/MTabs.vue",
 *       "label": "设置激活页签",
 *       "actionCallable": true,
 *       "description": "激活指定页签并同步运行时数据。",
 *       "labelEn": "Activate tab"
 *     }
 *   ],
 *   "dataFields": [
 *     {
 *       "label": {
 *         "raw": "i18n.t('tabs.dataFields.activeTabId')",
 *         "zh": "激活页签 ID",
 *         "en": "Active tab ID"
 *       },
 *       "variable": "activeTabId",
 *       "dataType": "string",
 *       "source": "submodule/mokelay-components/src/blocks/MTabs.vue"
 *     },
 *     {
 *       "label": {
 *         "raw": "i18n.t('tabs.dataFields.activeTab')",
 *         "zh": "激活页签",
 *         "en": "Active tab"
 *       },
 *       "variable": "activeTab",
 *       "dataType": "object",
 *       "source": "submodule/mokelay-components/src/blocks/MTabs.vue"
 *     },
 *     {
 *       "label": {
 *         "raw": "i18n.t('tabs.dataFields.tabs')",
 *         "zh": "页签列表",
 *         "en": "Tabs"
 *       },
 *       "variable": "tabs",
 *       "dataType": "array",
 *       "source": "submodule/mokelay-components/src/blocks/MTabs.vue"
 *     }
 *   ],
 *   "saveRules": [
 *     {
 *       "key": "serialize",
 *       "type": "function",
 *       "description": "保存时调用该 block 的 serialize(props)，只返回可写入 EditorJS block.data 的字段。"
 *     }
 *   ],
 *   "examples": [
 *     {
 *       "id": "MTabs-example",
 *       "type": "MTabs",
 *       "data": {
 *         "tabs": [],
 *         "activeTabId": ""
 *       }
 *     }
 *   ],
 *   "sourceRefs": [
 *     {
 *       "file": "submodule/mokelay-components/src/blocks/MTabs.vue",
 *       "reason": "Vue component implementation"
 *     },
 *     {
 *       "file": "submodule/mokelay-editor/src/editors/tools/mTabsEditorTool.ts",
 *       "reason": "Editor tool definition"
 *     },
 *     {
 *       "file": "submodule/mokelay-editor/src/editors/editorComponentRegistry.ts",
 *       "reason": "registered editor component"
 *     }
 *   ]
 * }
 */
export const mTabsEditorTool = defineEditorTool<MTabsProps>({
  documentFieldsOnly: true,
  normalizeProps: (props) => ({
    ...props,
    edit: props.edit ?? false,
    tabs: normalizeTabs(props.tabs)
  }),
  serialize: (props) => Object.fromEntries(
    Object.entries({
      ...props,
      tabs: normalizeTabs(props.tabs)
    }).filter(([key, value]) => !["edit", "currentBlockId", "onChange", "onToolChange"].includes(key) && value !== undefined)
  )
});
