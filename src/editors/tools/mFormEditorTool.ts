import { defineEditorTool } from '@/editors/editorToolDefinition';
import {
  normalizeMFormItems,
  normalizeMFormProps,
  serializeMFormProps,
  type MFormProps
} from 'mokelay-components/blocks';
import { normalizeVariableDataType, resolveLocalizedValue } from 'mokelay-components/runtime';
import { getContentEditingLocale, getContentLocaleConfig } from '@/composables/useContentLocalization';

/**
 * @clientBlockDoc
 * {
 *   "version": 1,
 *   "blockType": "MForm",
 *   "displayName": "表单",
 *   "category": "container",
 *   "description": "表单容器，负责字段布局、校验和表单项的嵌套编辑；子组件工具由客户端 Block 文档 API 的元数据创建。",
 *   "status": "active",
 *   "registration": {
 *     "sourceKind": "mokelay-components",
 *     "sourcePackage": "mokelay-components",
 *     "componentName": "MForm",
 *     "toolSymbol": "mFormEditorTool",
 *     "editorEnabled": true,
 *     "toolboxVisible": true,
 *     "sortOrder": 30
 *   },
 *   "toolbox": {
 *     "title": {
 *       "zh": "表单",
 *       "en": "Form"
 *     },
 *     "icon": "<svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><rect x=\"4\" y=\"4\" width=\"16\" height=\"16\" rx=\"2\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"/><path d=\"M8 8h8M8 12h8M8 16h4\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"/></svg>"
 *   },
 *   "defaultData": {
 *     "layout": "Vertical",
 *     "itemWidthMode": "stretch",
 *     "items": []
 *   },
 *   "properties": [
 *     {
 *       "key": "layout",
 *       "optional": true,
 *       "tsType": "MFormLayout",
 *       "source": "submodule/mokelay-editor/src/editors/tools/mFormEditorTool.ts",
 *       "declaredInProps": true,
 *       "configurable": true,
 *       "label": "布局方式",
 *       "type": "select",
 *       "options": [
 *         {
 *           "value": "Vertical",
 *           "label": {
 *             "zh": "垂直",
 *             "en": "Vertical"
 *           }
 *         },
 *         {
 *           "value": "Horizontal",
 *           "label": {
 *             "zh": "水平",
 *             "en": "Horizontal"
 *           }
 *         }
 *       ]
 *     },
 *     {
 *       "key": "itemWidthMode",
 *       "optional": true,
 *       "tsType": "MFormItemWidthMode",
 *       "source": "submodule/mokelay-editor/src/editors/tools/mFormEditorTool.ts",
 *       "declaredInProps": true,
 *       "configurable": true,
 *       "label": "横向项宽度",
 *       "type": "select",
 *       "options": [
 *         {
 *           "value": "stretch",
 *           "label": {
 *             "zh": "撑满",
 *             "en": "Stretch"
 *           }
 *         },
 *         {
 *           "value": "compact",
 *           "label": {
 *             "zh": "紧凑",
 *             "en": "Compact"
 *           }
 *         }
 *       ]
 *     },
 *     {
 *       "key": "items",
 *       "optional": true,
 *       "tsType": "MFormItemData[]",
 *       "source": "submodule/mokelay-editor/src/editors/tools/mFormEditorTool.ts",
 *       "declaredInProps": true,
 *       "configurable": true,
 *       "localizablePaths": [
 *         "[].labelName"
 *       ],
 *       "label": "表单项配置",
 *       "type": "component",
 *       "component": "MFormItemsEditor"
 *     },
 *     {
 *       "key": "actionBar",
 *       "optional": true,
 *       "tsType": "MFormActionBarData",
 *       "source": "submodule/mokelay-editor/src/editors/tools/mFormEditorTool.ts",
 *       "declaredInProps": true,
 *       "configurable": true,
 *       "label": "操作栏配置",
 *       "type": "component",
 *       "component": "MActionToolBarEditor"
 *     },
 *     {
 *       "key": "toolbar",
 *       "optional": true,
 *       "tsType": "MFormActionBarData",
 *       "source": "submodule/mokelay-editor/src/editors/tools/mFormEditorTool.ts",
 *       "declaredInProps": true,
 *       "configurable": false,
 *       "label": "工具栏配置"
 *     },
 *     {
 *       "key": "values",
 *       "optional": true,
 *       "tsType": "Record<string, unknown>",
 *       "source": "submodule/mokelay-editor/src/editors/tools/mFormEditorTool.ts",
 *       "declaredInProps": true,
 *       "configurable": false,
 *       "label": "表单值"
 *     },
 *     {
 *       "key": "defaultValues",
 *       "optional": true,
 *       "tsType": "Record<string, unknown>",
 *       "source": "submodule/mokelay-editor/src/editors/tools/mFormEditorTool.ts",
 *       "declaredInProps": true,
 *       "configurable": false,
 *       "label": "默认值"
 *     },
 *     {
 *       "key": "submit",
 *       "optional": true,
 *       "tsType": "MFormSubmitData",
 *       "source": "submodule/mokelay-editor/src/editors/tools/mFormEditorTool.ts",
 *       "declaredInProps": true,
 *       "configurable": false,
 *       "label": "提交配置"
 *     },
 *     {
 *       "key": "processors",
 *       "optional": true,
 *       "tsType": "MFormProcessorsData",
 *       "source": "submodule/mokelay-editor/src/editors/tools/mFormEditorTool.ts",
 *       "declaredInProps": true,
 *       "configurable": false,
 *       "label": "处理器配置"
 *     }
 *   ],
 *   "events": [
 *     {
 *       "event": "init",
 *       "payload": "payload: { values: Record<string, unknown> }",
 *       "trigger": "All initial field controls rendered and registered (runtime only)",
 *       "source": "submodule/mokelay-components/src/blocks/MForm.vue",
 *       "label": "初始化完成",
 *       "description": "初始可见字段渲染并注册完成后触发一次，仅在运行时执行；通过 event.values 读取初始表单值。"
 *     },
 *     {
 *       "event": "change",
 *       "payload": "payload: { values: Record<string, unknown>; changedFields: string[]; source: 'user' | 'programmatic'; valid: boolean; errors: unknown[] }",
 *       "trigger": "Vue component emit",
 *       "source": "submodule/mokelay-components/src/blocks/MForm.vue",
 *       "label": "字段值变化",
 *       "description": "用户修改字段值时触发；通过 event.values、event.changedFields、event.source、event.valid 和 event.errors 读取值、变更来源及校验结果。setValues/reset 默认静默，显式 emitChange: true 时才触发程序变更。"
 *     },
 *     {
 *       "event": "reset",
 *       "payload": "payload: { values: Record<string, unknown> }",
 *       "trigger": "Vue component emit",
 *       "source": "submodule/mokelay-components/src/blocks/MForm.vue",
 *       "label": "重置",
 *       "description": "调用 reset 方法重置表单后触发；通过 event.values 读取重置后的值。默认不会同时触发 change。"
 *     },
 *     {
 *       "event": "submit",
 *       "payload": "payload: { values: Record<string, unknown>; valid: boolean; errors: unknown[] }",
 *       "trigger": "Vue component emit",
 *       "source": "submodule/mokelay-components/src/blocks/MForm.vue",
 *       "label": "提交",
 *       "description": "调用 submit 方法完成校验后触发，无论校验是否通过；通过 event.values、event.valid 和 event.errors 读取结果。提交方法本身不请求接口。"
 *     }
 *   ],
 *   "methods": [
 *     {
 *       "name": "getData",
 *       "exposed": true,
 *       "async": true,
 *       "params": [],
 *       "returns": "unknown",
 *       "source": "submodule/mokelay-components/src/blocks/MForm.vue",
 *       "label": "获取数据",
 *       "actionCallable": true,
 *       "description": "读取当前组件的数据快照，供后续动作引用。",
 *       "labelEn": "Read data"
 *     },
 *     {
 *       "name": "setValues",
 *       "exposed": true,
 *       "async": true,
 *       "params": [
 *         {
 *           "name": "values",
 *           "label": "字段赋值",
 *           "type": "Record<string, unknown>",
 *           "description": "按目标表单字段设置值；也可引用整个对象。",
 *           "optional": true,
 *           "editor": {
 *             "type": "MActionFormValuesEditor",
 *             "data": {
 *               "mode": "values"
 *             }
 *           },
 *           "labelEn": "Field assignments",
 *           "descriptionEn": "Assign target form fields individually or reference an entire object."
 *         },
 *         {
 *           "name": "emitChange",
 *           "label": "触发值变更事件",
 *           "type": "boolean",
 *           "description": "默认静默回填；开启后触发字段 change 事件。",
 *           "optional": true,
 *           "editor": {
 *             "type": "MActionValueEditor",
 *             "data": {}
 *           },
 *           "defaultValue": false,
 *           "labelEn": "Emit change event",
 *           "descriptionEn": "By default, field assignments are silent. Enable to emit change events."
 *         }
 *       ],
 *       "returns": "unknown",
 *       "source": "submodule/mokelay-components/src/blocks/MForm.vue",
 *       "label": "设置表单值",
 *       "description": "合并指定字段的值；未指定字段保持不变，默认不触发 change。",
 *       "actionCallable": true,
 *       "labelEn": "Set form values",
 *       "descriptionEn": "Merge the supplied field values, preserving all other fields. Does not emit change by default."
 *     },
 *     {
 *       "name": "reset",
 *       "exposed": true,
 *       "async": true,
 *       "params": [
 *         {
 *           "name": "values",
 *           "label": "字段赋值",
 *           "type": "Record<string, unknown>",
 *           "description": "按目标表单字段设置值；也可引用整个对象。",
 *           "optional": true,
 *           "editor": {
 *             "type": "MActionFormValuesEditor",
 *             "data": {
 *               "mode": "values"
 *             }
 *           },
 *           "labelEn": "Field assignments",
 *           "descriptionEn": "Assign target form fields individually or reference an entire object."
 *         },
 *         {
 *           "name": "emitChange",
 *           "label": "触发值变更事件",
 *           "type": "boolean",
 *           "description": "默认静默回填；开启后触发字段 change 事件。",
 *           "optional": true,
 *           "editor": {
 *             "type": "MActionValueEditor",
 *             "data": {}
 *           },
 *           "defaultValue": false,
 *           "labelEn": "Emit change event",
 *           "descriptionEn": "By default, field assignments are silent. Enable to emit change events."
 *         }
 *       ],
 *       "returns": "unknown",
 *       "source": "submodule/mokelay-components/src/blocks/MForm.vue",
 *       "label": "重置",
 *       "description": "重置到指定值，未指定 values 时恢复默认及初始值，并触发 reset。",
 *       "actionCallable": true,
 *       "labelEn": "Reset form",
 *       "descriptionEn": "Reset to the supplied values or the initial defaults, and emit reset."
 *     },
 *     {
 *       "name": "submit",
 *       "exposed": true,
 *       "async": true,
 *       "params": [],
 *       "returns": "unknown",
 *       "source": "submodule/mokelay-components/src/blocks/MForm.vue",
 *       "label": "提交",
 *       "actionCallable": true,
 *       "description": "校验当前表单并触发 submit，返回 values、valid 和 errors；不自动发送请求。",
 *       "labelEn": "Submit form",
 *       "descriptionEn": "Validate and emit submit, returning values, valid and errors. Does not send a request."
 *     },
 *     {
 *       "name": "setFieldOptions",
 *       "label": "设置字段选项",
 *       "params": [
 *         {
 *           "name": "options",
 *           "label": "字段选项",
 *           "type": "Record<string, unknown[]>",
 *           "description": "按目标表单字段替换选择项。",
 *           "optional": false,
 *           "editor": {
 *             "type": "MActionFormValuesEditor",
 *             "data": {
 *               "mode": "options"
 *             }
 *           },
 *           "labelEn": "Field options",
 *           "descriptionEn": "Replace option lists by target form field."
 *         }
 *       ],
 *       "returns": "object",
 *       "async": false,
 *       "exposed": true,
 *       "source": "submodule/mokelay-components/src/blocks/MForm.vue",
 *       "actionCallable": true,
 *       "description": "更新指定字段的可选项，保留其他字段选项。",
 *       "labelEn": "Set field options",
 *       "descriptionEn": "Replace options for the specified fields and preserve other options."
 *     },
 *     {
 *       "name": "setStatus",
 *       "label": "设置表单状态",
 *       "params": [
 *         {
 *           "name": "disabled",
 *           "label": "禁用表单",
 *           "type": "boolean",
 *           "description": "是否禁用表单交互。",
 *           "optional": true,
 *           "editor": {
 *             "type": "MActionValueEditor",
 *             "data": {}
 *           },
 *           "labelEn": "Disabled",
 *           "descriptionEn": "Whether interaction is disabled."
 *         },
 *         {
 *           "name": "loading",
 *           "label": "加载中",
 *           "type": "boolean",
 *           "description": "是否显示加载状态。",
 *           "optional": true,
 *           "editor": {
 *             "type": "MActionValueEditor",
 *             "data": {}
 *           },
 *           "labelEn": "Loading",
 *           "descriptionEn": "Whether the button or form is loading."
 *         },
 *         {
 *           "name": "showHints",
 *           "label": "显示提示",
 *           "type": "boolean",
 *           "description": "控制字段 rules.hint 的显隐；不改变字段值。",
 *           "optional": true,
 *           "editor": {
 *             "type": "MActionValueEditor",
 *             "data": {}
 *           },
 *           "labelEn": "Show hints",
 *           "descriptionEn": "Show or hide field hints without changing values."
 *         },
 *         {
 *           "name": "errors",
 *           "label": "字段错误",
 *           "type": "object[]",
 *           "description": "设置校验错误；空数组清除错误。",
 *           "optional": true,
 *           "editor": {
 *             "type": "MActionValueEditor",
 *             "data": {}
 *           },
 *           "items": {
 *             "type": "object",
 *             "properties": {
 *               "field": {
 *                 "type": "string"
 *               },
 *               "message": {
 *                 "type": "string"
 *               }
 *             },
 *             "additionalProperties": false
 *           },
 *           "labelEn": "Field errors",
 *           "descriptionEn": "Set field validation errors; an empty array clears them."
 *         }
 *       ],
 *       "description": "showHints 控制字段 rules.hint 的显隐，不改变值、不触发 change，也不影响常驻说明。",
 *       "returns": "object",
 *       "async": false,
 *       "exposed": true,
 *       "source": "submodule/mokelay-components/src/blocks/MForm.vue",
 *       "actionCallable": true,
 *       "labelEn": "Set form status",
 *       "descriptionEn": "Update disabled, loading, hints and validation errors without changing values."
 *     }
 *   ],
 *   "dataFields": [
 *     {
 *       "label": {
 *         "raw": "item.labelName"
 *       },
 *       "variable": "item.variableName",
 *       "dataType": "normalizeVariableDataType(item.fieldDataType)",
 *       "source": "submodule/mokelay-editor/src/editors/tools/mFormEditorTool.ts"
 *     },
 *     {
 *       "label": {
 *         "zh": "表单项字段",
 *         "en": "Form item field",
 *         "raw": "normalizeMFormItems(context.data.items)"
 *       },
 *       "variable": "<item.variableName>",
 *       "dataType": "dynamic",
 *       "source": "submodule/mokelay-editor/src/editors/tools/mFormEditorTool.ts",
 *       "notes": "getDataFields maps each configured form item to its variableName and labelName."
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
 *       "id": "MForm-example",
 *       "type": "MForm",
 *       "data": {
 *         "layout": "Vertical",
 *         "items": []
 *       }
 *     }
 *   ],
 *   "sourceRefs": [
 *     {
 *       "file": "submodule/mokelay-components/src/blocks/MForm.vue",
 *       "reason": "Vue component implementation"
 *     },
 *     {
 *       "file": "submodule/mokelay-editor/src/editors/tools/mFormEditorTool.ts",
 *       "reason": "Editor tool definition"
 *     },
 *     {
 *       "file": "submodule/mokelay-editor/src/editors/editorComponentRegistry.ts",
 *       "reason": "registered editor component"
 *     }
 *   ]
 * }
 */
export const mFormEditorTool = defineEditorTool<MFormProps>({
  getDataFields: ({ data }) => {
    const fields = normalizeMFormItems(data.items).map((item) => ({
      label: typeof item.labelName === 'string'
        ? item.labelName
        : resolveLocalizedValue(item.labelName, getContentEditingLocale(), getContentLocaleConfig()),
      variable: item.variableName,
      dataType: normalizeVariableDataType(item.fieldDataType)
    }));
    return fields;
  },
  normalizeProps: (props) => normalizeMFormProps(props),
  serialize: (props) => serializeMFormProps(props)
});
