import { defineEditorTool } from "@/editors/editorToolDefinition";

/**
 * @clientBlockDoc
 * {
 *   "version": 1,
 *   "blockType": "MActionToolbar",
 *   "displayName": "动作工具栏",
 *   "category": "action",
 *   "description": "动作工具栏，支持行内、分组和下拉按钮，保留按钮的加载、禁用、可见性和嵌套动作配置。",
 *   "status": "active",
 *   "registration": {
 *     "sourceKind": "mokelay-components",
 *     "sourcePackage": "mokelay-components",
 *     "componentName": "MActionToolbar",
 *     "toolSymbol": "mActionToolbarEditorTool",
 *     "editorEnabled": true,
 *     "toolboxVisible": true,
 *     "sortOrder": 60
 *   },
 *   "toolbox": {
 *     "title": "动作工具栏",
 *     "icon": "<svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M4 7h10M4 12h16M4 17h8\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"/><path d=\"M17 6l3 3-3 3\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"
 *   },
 *   "defaultData": {
 *     "align": "left",
 *     "size": "medium",
 *     "mode": "inline",
 *     "buttons": [
 *       {
 *         "id": "search",
 *         "label": "搜索",
 *         "variant": "primary",
 *         "align": "left",
 *         "events": []
 *       },
 *       {
 *         "id": "reset",
 *         "label": "重置",
 *         "variant": "secondary",
 *         "align": "left",
 *         "events": []
 *       }
 *     ]
 *   },
 *   "properties": [
 *     {
 *       "key": "toolbar",
 *       "label": "工具栏配置",
 *       "type": "component",
 *       "component": "MActionToolBarEditor",
 *       "source": "submodule/mokelay-components/src/blocks/MActionToolbar.vue",
 *       "declaredInProps": false,
 *       "configurable": true
 *     },
 *     {
 *       "key": "align",
 *       "optional": true,
 *       "tsType": "MActionToolbarAlign | string",
 *       "source": "submodule/mokelay-components/src/blocks/MActionToolbar.vue",
 *       "declaredInProps": true,
 *       "configurable": false,
 *       "label": "对齐方式"
 *     },
 *     {
 *       "key": "size",
 *       "optional": true,
 *       "tsType": "MActionToolbarSize | string",
 *       "source": "submodule/mokelay-components/src/blocks/MActionToolbar.vue",
 *       "declaredInProps": true,
 *       "configurable": false,
 *       "label": "尺寸"
 *     },
 *     {
 *       "key": "mode",
 *       "optional": true,
 *       "tsType": "MActionToolbarMode | string",
 *       "source": "submodule/mokelay-components/src/blocks/MActionToolbar.vue",
 *       "declaredInProps": true,
 *       "configurable": false,
 *       "label": "模式"
 *     },
 *     {
 *       "key": "buttons",
 *       "optional": true,
 *       "tsType": "ToolbarButton[]",
 *       "source": "submodule/mokelay-components/src/blocks/MActionToolbar.vue",
 *       "declaredInProps": true,
 *       "configurable": false,
 *       "label": "按钮配置"
 *     },
 *     {
 *       "key": "actions",
 *       "optional": true,
 *       "tsType": "unknown",
 *       "source": "submodule/mokelay-components/src/blocks/MActionToolbar.vue",
 *       "declaredInProps": true,
 *       "configurable": false,
 *       "label": "动作配置"
 *     }
 *   ],
 *   "events": [
 *     {
 *       "event": "click",
 *       "payload": "payload: ButtonEventPayload & { nativeEvent?: MouseEvent }",
 *       "trigger": "Vue component emit",
 *       "source": "submodule/mokelay-components/src/blocks/MActionToolbar.vue",
 *       "label": "点击按钮",
 *       "description": "运行时点击工具栏按钮时触发；通过 event.buttonId、event.button 和 event.nativeEvent 读取按钮信息及鼠标事件。"
 *     },
 *     {
 *       "event": "before-execute",
 *       "payload": "payload: ButtonEventPayload",
 *       "trigger": "Vue component emit",
 *       "source": "submodule/mokelay-components/src/blocks/MActionToolbar.vue",
 *       "label": "执行前",
 *       "description": "工具栏按钮的点击动作链执行前触发；通过 event.buttonId 和 event.button 读取当前按钮。"
 *     },
 *     {
 *       "event": "execute-success",
 *       "payload": "payload: ButtonEventPayload & { result?: unknown }",
 *       "trigger": "Vue component emit",
 *       "source": "submodule/mokelay-components/src/blocks/MActionToolbar.vue",
 *       "label": "执行成功",
 *       "description": "工具栏按钮的点击动作链执行成功后触发；通过 event.buttonId 和 event.button 读取当前按钮。"
 *     },
 *     {
 *       "event": "execute-error",
 *       "payload": "payload: ButtonEventPayload & { error: unknown }",
 *       "trigger": "Vue component emit",
 *       "source": "submodule/mokelay-components/src/blocks/MActionToolbar.vue",
 *       "label": "执行失败",
 *       "description": "工具栏按钮的点击动作链执行失败时触发；通过 event.error 读取错误，event.buttonId 和 event.button 标识当前按钮。"
 *     }
 *   ],
 *   "methods": [
 *     {
 *       "name": "trigger",
 *       "exposed": true,
 *       "async": true,
 *       "params": [
 *         {
 *           "name": "buttonId",
 *           "label": "按钮",
 *           "type": "string",
 *           "description": "工具栏按钮的 ID；兼容历史 actionId 和 id。",
 *           "optional": false,
 *           "editor": {
 *             "type": "MActionValueEditor",
 *             "data": {}
 *           },
 *           "labelEn": "Button",
 *           "descriptionEn": "ID of the toolbar button. Legacy actionId and id remain supported."
 *         }
 *       ],
 *       "returns": "unknown",
 *       "source": "submodule/mokelay-components/src/blocks/MActionToolbar.vue",
 *       "label": "触发动作",
 *       "actionCallable": true,
 *       "description": "执行指定按钮的点击动作。",
 *       "labelEn": "Trigger button"
 *     },
 *     {
 *       "name": "enable",
 *       "exposed": true,
 *       "async": false,
 *       "params": [
 *         {
 *           "name": "buttonId",
 *           "label": "按钮",
 *           "type": "string",
 *           "description": "工具栏按钮的 ID；兼容历史 actionId 和 id。",
 *           "optional": false,
 *           "editor": {
 *             "type": "MActionValueEditor",
 *             "data": {}
 *           },
 *           "labelEn": "Button",
 *           "descriptionEn": "ID of the toolbar button. Legacy actionId and id remain supported."
 *         }
 *       ],
 *       "returns": "unknown",
 *       "source": "submodule/mokelay-components/src/blocks/MActionToolbar.vue",
 *       "label": "启用",
 *       "actionCallable": true,
 *       "description": "启用指定按钮。",
 *       "labelEn": "Enable button"
 *     },
 *     {
 *       "name": "disable",
 *       "exposed": true,
 *       "async": false,
 *       "params": [
 *         {
 *           "name": "buttonId",
 *           "label": "按钮",
 *           "type": "string",
 *           "description": "工具栏按钮的 ID；兼容历史 actionId 和 id。",
 *           "optional": false,
 *           "editor": {
 *             "type": "MActionValueEditor",
 *             "data": {}
 *           },
 *           "labelEn": "Button",
 *           "descriptionEn": "ID of the toolbar button. Legacy actionId and id remain supported."
 *         }
 *       ],
 *       "returns": "unknown",
 *       "source": "submodule/mokelay-components/src/blocks/MActionToolbar.vue",
 *       "label": "禁用",
 *       "actionCallable": true,
 *       "description": "禁用指定按钮。",
 *       "labelEn": "Disable button"
 *     },
 *     {
 *       "name": "setLoading",
 *       "exposed": true,
 *       "async": false,
 *       "params": [
 *         {
 *           "name": "buttonId",
 *           "label": "按钮",
 *           "type": "string",
 *           "description": "工具栏按钮的 ID；兼容历史 actionId 和 id。",
 *           "optional": false,
 *           "editor": {
 *             "type": "MActionValueEditor",
 *             "data": {}
 *           },
 *           "labelEn": "Button",
 *           "descriptionEn": "ID of the toolbar button. Legacy actionId and id remain supported."
 *         },
 *         {
 *           "name": "loading",
 *           "label": "加载中",
 *           "type": "boolean",
 *           "description": "是否显示按钮加载状态。",
 *           "optional": false,
 *           "editor": {
 *             "type": "MActionValueEditor",
 *             "data": {}
 *           },
 *           "labelEn": "Loading",
 *           "descriptionEn": "Whether the button or form is loading."
 *         }
 *       ],
 *       "returns": "unknown",
 *       "source": "submodule/mokelay-components/src/blocks/MActionToolbar.vue",
 *       "label": "设置加载状态",
 *       "actionCallable": true,
 *       "description": "设置指定按钮的加载状态。",
 *       "labelEn": "Set loading state"
 *     },
 *     {
 *       "name": "setDisabled",
 *       "exposed": true,
 *       "async": false,
 *       "params": [
 *         {
 *           "name": "buttonId",
 *           "label": "按钮",
 *           "type": "string",
 *           "description": "工具栏按钮的 ID；兼容历史 actionId 和 id。",
 *           "optional": false,
 *           "editor": {
 *             "type": "MActionValueEditor",
 *             "data": {}
 *           },
 *           "labelEn": "Button",
 *           "descriptionEn": "ID of the toolbar button. Legacy actionId and id remain supported."
 *         },
 *         {
 *           "name": "disabled",
 *           "label": "禁用",
 *           "type": "boolean",
 *           "description": "是否禁用该按钮。",
 *           "optional": false,
 *           "editor": {
 *             "type": "MActionValueEditor",
 *             "data": {}
 *           },
 *           "labelEn": "Disabled",
 *           "descriptionEn": "Whether interaction is disabled."
 *         }
 *       ],
 *       "returns": "unknown",
 *       "source": "submodule/mokelay-components/src/blocks/MActionToolbar.vue",
 *       "label": "设置禁用状态",
 *       "actionCallable": true,
 *       "description": "设置指定按钮的禁用状态。",
 *       "labelEn": "Set disabled state"
 *     },
 *     {
 *       "name": "getButton",
 *       "exposed": true,
 *       "async": false,
 *       "params": [
 *         {
 *           "name": "buttonId",
 *           "label": "按钮",
 *           "type": "string",
 *           "description": "工具栏按钮的 ID；兼容历史 actionId 和 id。",
 *           "optional": false,
 *           "editor": {
 *             "type": "MActionValueEditor",
 *             "data": {}
 *           },
 *           "labelEn": "Button",
 *           "descriptionEn": "ID of the toolbar button. Legacy actionId and id remain supported."
 *         }
 *       ],
 *       "returns": "unknown",
 *       "source": "submodule/mokelay-components/src/blocks/MActionToolbar.vue",
 *       "label": "获取按钮",
 *       "actionCallable": true,
 *       "description": "读取指定按钮的配置。",
 *       "labelEn": "Read button"
 *     },
 *     {
 *       "name": "getAction",
 *       "exposed": true,
 *       "async": false,
 *       "params": [
 *         {
 *           "name": "buttonId",
 *           "label": "按钮",
 *           "type": "string",
 *           "description": "工具栏按钮的 ID；兼容历史 actionId 和 id。",
 *           "optional": false,
 *           "editor": {
 *             "type": "MActionValueEditor",
 *             "data": {}
 *           },
 *           "labelEn": "Button",
 *           "descriptionEn": "ID of the toolbar button. Legacy actionId and id remain supported."
 *         }
 *       ],
 *       "returns": "unknown",
 *       "source": "submodule/mokelay-components/src/blocks/MActionToolbar.vue",
 *       "label": "获取动作",
 *       "actionCallable": true,
 *       "description": "getButton 的历史别名，读取指定按钮配置。",
 *       "labelEn": "Read button (legacy)"
 *     },
 *     {
 *       "name": "refreshVisibility",
 *       "exposed": true,
 *       "async": false,
 *       "params": [],
 *       "returns": "unknown",
 *       "source": "submodule/mokelay-components/src/blocks/MActionToolbar.vue",
 *       "label": "刷新可见性",
 *       "actionCallable": true,
 *       "description": "重新计算工具栏按钮的显示条件。",
 *       "labelEn": "Refresh visibility"
 *     }
 *   ],
 *   "dataFields": [],
 *   "saveRules": [
 *     {
 *       "key": "serialize",
 *       "type": "function",
 *       "description": "保存时调用该 block 的 serialize(props)，只返回可写入 EditorJS block.data 的字段。"
 *     }
 *   ],
 *   "examples": [
 *     {
 *       "id": "MActionToolbar-example",
 *       "type": "MActionToolbar",
 *       "data": {
 *         "align": "left",
 *         "size": "medium",
 *         "mode": "inline",
 *         "buttons": [
 *           {
 *             "id": "search",
 *             "label": "搜索",
 *             "variant": "primary",
 *             "align": "left",
 *             "events": []
 *           },
 *           {
 *             "id": "reset",
 *             "label": "重置",
 *             "variant": "secondary",
 *             "align": "left",
 *             "events": []
 *           }
 *         ]
 *       }
 *     }
 *   ],
 *   "sourceRefs": [
 *     {
 *       "file": "submodule/mokelay-components/src/blocks/MActionToolbar.vue",
 *       "reason": "Vue component implementation"
 *     },
 *     {
 *       "file": "submodule/mokelay-editor/src/editors/tools/mActionToolbarEditorTool.ts",
 *       "reason": "Editor tool definition"
 *     },
 *     {
 *       "file": "submodule/mokelay-editor/src/editors/editorComponentRegistry.ts",
 *       "reason": "registered editor component"
 *     }
 *   ]
 * }
 */
export const mActionToolbarEditorTool = defineEditorTool({
  documentFieldsOnly: true,
  normalizeProps: (props) => ({ ...props, edit: props.edit ?? false }),
  serialize: (props) => Object.fromEntries(
    Object.entries(props).filter(([key, value]) => !["edit", "currentBlockId", "onChange", "onToolChange"].includes(key) && value !== undefined)
  )
});
