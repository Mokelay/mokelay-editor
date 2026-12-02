import { defineEditorTool } from "@/editors/editorToolDefinition";

/**
 * @clientBlockDoc
 * {
 *   "version": 1,
 *   "blockType": "MUploadImport",
 *   "displayName": "上传导入",
 *   "category": "content",
 *   "description": "上传导入 Block，支持文件选择、解析导入、进度、结果汇总和错误反馈。",
 *   "status": "active",
 *   "registration": {
 *     "sourceKind": "mokelay-components",
 *     "sourcePackage": "mokelay-components",
 *     "componentName": "MUploadImport",
 *     "toolSymbol": "mUploadImportEditorTool",
 *     "editorEnabled": true,
 *     "toolboxVisible": true,
 *     "sortOrder": 310
 *   },
 *   "toolbox": {
 *     "title": "上传导入",
 *     "icon": "<svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><rect x=\"4\" y=\"6\" width=\"16\" height=\"12\" rx=\"2\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"/><path d=\"M8 12h8\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"/></svg>"
 *   },
 *   "defaultData": {
 *     "mode": "file",
 *     "accept": "",
 *     "multiple": false,
 *     "maxCount": 1,
 *     "maxSizeMB": 20,
 *     "drag": true,
 *     "autoUpload": false,
 *     "uploadAction": [],
 *     "parsePreview": false,
 *     "value": []
 *   },
 *   "properties": [
 *     {
 *       "key": "mode",
 *       "optional": true,
 *       "tsType": "MUploadImportMode | string",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "declaredInProps": true,
 *       "configurable": true,
 *       "label": "模式",
 *       "type": "select",
 *       "options": [
 *         {
 *           "value": "file",
 *           "label": "普通文件"
 *         },
 *         {
 *           "value": "image",
 *           "label": "图片"
 *         },
 *         {
 *           "value": "excel",
 *           "label": "Excel"
 *         },
 *         {
 *           "value": "csv",
 *           "label": "CSV"
 *         },
 *         {
 *           "value": "batchText",
 *           "label": "批量文本"
 *         }
 *       ]
 *     },
 *     {
 *       "key": "accept",
 *       "optional": true,
 *       "tsType": "string",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "declaredInProps": true,
 *       "configurable": true,
 *       "label": "文件类型",
 *       "type": "text",
 *       "placeholder": ".xlsx,.xls,.csv"
 *     },
 *     {
 *       "key": "multiple",
 *       "optional": true,
 *       "tsType": "boolean",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "declaredInProps": true,
 *       "configurable": true,
 *       "label": "允许多文件",
 *       "type": "checkbox"
 *     },
 *     {
 *       "key": "maxCount",
 *       "optional": true,
 *       "tsType": "number",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "declaredInProps": true,
 *       "configurable": true,
 *       "label": "最多文件数",
 *       "type": "text"
 *     },
 *     {
 *       "key": "maxSizeMB",
 *       "optional": true,
 *       "tsType": "number",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "declaredInProps": true,
 *       "configurable": true,
 *       "label": "单文件大小 MB",
 *       "type": "text"
 *     },
 *     {
 *       "key": "drag",
 *       "optional": true,
 *       "tsType": "boolean",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "declaredInProps": true,
 *       "configurable": true,
 *       "label": "拖拽上传",
 *       "type": "checkbox"
 *     },
 *     {
 *       "key": "autoUpload",
 *       "optional": true,
 *       "tsType": "boolean",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "declaredInProps": true,
 *       "configurable": true,
 *       "label": "选择后自动上传",
 *       "type": "checkbox"
 *     },
 *     {
 *       "key": "parsePreview",
 *       "optional": true,
 *       "tsType": "boolean",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "declaredInProps": true,
 *       "configurable": true,
 *       "label": "本地预览",
 *       "type": "checkbox"
 *     },
 *     {
 *       "key": "template",
 *       "optional": true,
 *       "tsType": "MUploadImportTemplate",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "declaredInProps": true,
 *       "configurable": true,
 *       "label": "模板配置 JSON",
 *       "type": "textarea",
 *       "valueType": "json",
 *       "validationMessage": "请输入有效模板 JSON。"
 *     },
 *     {
 *       "key": "uploadAction",
 *       "optional": true,
 *       "tsType": "ActionConfig[]",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "declaredInProps": true,
 *       "configurable": true,
 *       "label": "上传 Action",
 *       "type": "component",
 *       "component": "MActionEditor"
 *     },
 *     {
 *       "key": "value",
 *       "optional": true,
 *       "tsType": "MUploadImportUploadedFile[]",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "declaredInProps": true,
 *       "configurable": true,
 *       "label": "值 JSON",
 *       "validationMessage": "请输入有效值 JSON。",
 *       "type": "textarea",
 *       "valueType": "json"
 *     },
 *     {
 *       "key": "result",
 *       "optional": true,
 *       "tsType": "MUploadImportResult",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "declaredInProps": true,
 *       "configurable": false,
 *       "label": "结果数据"
 *     }
 *   ],
 *   "events": [
 *     {
 *       "event": "change",
 *       "payload": "payload: MUploadImportProps & { files: MUploadImportUploadedFile[] }",
 *       "trigger": "Vue component emit",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "label": "变更",
 *       "description": "文件列表或上传状态变化时触发；通过 event.files 读取文件列表及状态。"
 *     },
 *     {
 *       "event": "before-upload",
 *       "payload": "payload: { files: MUploadImportUploadedFile[] }",
 *       "trigger": "Vue component emit",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "label": "上传前",
 *       "description": "开始上传请求前触发；通过 event.files 读取本次文件列表。"
 *     },
 *     {
 *       "event": "upload-progress",
 *       "payload": "payload: { file: MUploadImportUploadedFile; percent: number }",
 *       "trigger": "Vue component emit",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "label": "上传进度",
 *       "description": "上传组件更新上传进度时触发；通过 event.file 和 event.percent 读取文件及进度百分比。"
 *     },
 *     {
 *       "event": "upload-success",
 *       "payload": "payload: { result: MUploadImportResult; files: MUploadImportUploadedFile[] }",
 *       "trigger": "Vue component emit",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "label": "上传成功",
 *       "description": "上传请求成功后触发；通过 event.result 和 event.files 读取返回结果与文件列表。"
 *     },
 *     {
 *       "event": "upload-error",
 *       "payload": "payload: { error: Error; file?: MUploadImportUploadedFile }",
 *       "trigger": "Vue component emit",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "label": "上传失败",
 *       "description": "上传请求失败时触发；通过 event.error 和 event.file 读取错误与相关文件。"
 *     },
 *     {
 *       "event": "template-download",
 *       "payload": "payload: { template?: MUploadImportTemplate }",
 *       "trigger": "Vue component emit",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "label": "下载模板",
 *       "description": "点击下载模板时触发；通过 event.template 读取模板配置。"
 *     }
 *   ],
 *   "methods": [
 *     {
 *       "name": "selectFiles",
 *       "exposed": true,
 *       "async": false,
 *       "params": [],
 *       "returns": "unknown",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "label": "选择文件",
 *       "actionCallable": true,
 *       "description": "打开文件选择窗口。",
 *       "labelEn": "Select files"
 *     },
 *     {
 *       "name": "upload",
 *       "exposed": true,
 *       "async": true,
 *       "params": [],
 *       "returns": "unknown",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "label": "上传",
 *       "actionCallable": true,
 *       "description": "上传当前待上传文件并更新文件状态。",
 *       "labelEn": "Upload files"
 *     },
 *     {
 *       "name": "clear",
 *       "exposed": true,
 *       "async": false,
 *       "params": [],
 *       "returns": "unknown",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "label": "清空",
 *       "actionCallable": true,
 *       "description": "清空当前值并更新组件。",
 *       "labelEn": "Clear"
 *     },
 *     {
 *       "name": "removeFile",
 *       "exposed": true,
 *       "async": false,
 *       "params": [
 *         {
 *           "name": "fileId",
 *           "label": "文件标识",
 *           "type": "string",
 *           "description": "待移除文件的 ID 或文件名。",
 *           "optional": false,
 *           "editor": {
 *             "type": "MActionValueEditor",
 *             "data": {}
 *           },
 *           "labelEn": "File ID",
 *           "descriptionEn": "ID or name of the file to remove."
 *         }
 *       ],
 *       "returns": "unknown",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "label": "移除文件",
 *       "actionCallable": true,
 *       "description": "从当前列表及待上传文件中移除指定文件。",
 *       "labelEn": "Remove file"
 *     },
 *     {
 *       "name": "downloadTemplate",
 *       "exposed": true,
 *       "async": true,
 *       "params": [],
 *       "returns": "unknown",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "label": "下载模板",
 *       "actionCallable": true,
 *       "description": "下载配置中的导入模板。",
 *       "labelEn": "Download template"
 *     },
 *     {
 *       "name": "parseFiles",
 *       "exposed": true,
 *       "async": true,
 *       "params": [],
 *       "returns": "unknown",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "label": "解析文件",
 *       "actionCallable": true,
 *       "description": "解析当前文件并更新预览数据。",
 *       "labelEn": "Parse files"
 *     },
 *     {
 *       "name": "setValue",
 *       "exposed": true,
 *       "async": false,
 *       "params": [
 *         {
 *           "name": "files",
 *           "label": "文件列表",
 *           "type": "object[]",
 *           "description": "替换已上传文件列表，清空本地待上传文件。",
 *           "optional": false,
 *           "editor": {
 *             "type": "MActionValueEditor",
 *             "data": {}
 *           },
 *           "items": {
 *             "type": "object",
 *             "properties": {
 *               "name": {
 *                 "type": "string"
 *               },
 *               "size": {
 *                 "type": "number"
 *               },
 *               "type": {
 *                 "type": "string"
 *               },
 *               "url": {
 *                 "type": "string"
 *               },
 *               "status": {
 *                 "type": "string"
 *               },
 *               "response": {
 *                 "type": "unknown"
 *               },
 *               "error": {
 *                 "type": "string"
 *               }
 *             }
 *           },
 *           "labelEn": "Files",
 *           "descriptionEn": "Replace the uploaded file list and clear pending local uploads."
 *         }
 *       ],
 *       "returns": "unknown",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "label": "设置值",
 *       "actionCallable": true,
 *       "description": "设置已上传文件列表并通知状态变更。",
 *       "labelEn": "Set value"
 *     },
 *     {
 *       "name": "getData",
 *       "exposed": true,
 *       "async": false,
 *       "params": [],
 *       "returns": "unknown",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "label": "获取数据",
 *       "actionCallable": true,
 *       "description": "读取当前组件的数据快照，供后续动作引用。",
 *       "labelEn": "Read data"
 *     }
 *   ],
 *   "dataFields": [
 *     {
 *       "label": {
 *         "raw": "'文件列表'",
 *         "zh": "文件列表",
 *         "en": "文件列表"
 *       },
 *       "variable": "files",
 *       "dataType": "array",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue"
 *     },
 *     {
 *       "label": {
 *         "raw": "'URL 列表'",
 *         "zh": "URL 列表",
 *         "en": "URL 列表"
 *       },
 *       "variable": "urls",
 *       "dataType": "array",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue"
 *     },
 *     {
 *       "label": {
 *         "raw": "'上传结果'",
 *         "zh": "上传结果",
 *         "en": "上传结果"
 *       },
 *       "variable": "result",
 *       "dataType": "object",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue"
 *     },
 *     {
 *       "label": {
 *         "raw": "'批量文本'",
 *         "zh": "批量文本",
 *         "en": "批量文本"
 *       },
 *       "variable": "text",
 *       "dataType": "string",
 *       "source": "submodule/mokelay-components/src/blocks/MUploadImport.vue"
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
 *       "id": "MUploadImport-example",
 *       "type": "MUploadImport",
 *       "data": {
 *         "mode": "file",
 *         "accept": "",
 *         "multiple": false,
 *         "maxCount": 1,
 *         "maxSizeMB": 20,
 *         "drag": true,
 *         "autoUpload": false,
 *         "uploadAction": [],
 *         "parsePreview": false,
 *         "value": []
 *       }
 *     }
 *   ],
 *   "sourceRefs": [
 *     {
 *       "file": "submodule/mokelay-components/src/blocks/MUploadImport.vue",
 *       "reason": "Vue component implementation"
 *     },
 *     {
 *       "file": "submodule/mokelay-editor/src/editors/tools/mUploadImportEditorTool.ts",
 *       "reason": "Editor tool definition"
 *     },
 *     {
 *       "file": "submodule/mokelay-editor/src/editors/editorComponentRegistry.ts",
 *       "reason": "registered editor component"
 *     }
 *   ]
 * }
 */
export const mUploadImportEditorTool = defineEditorTool({
  documentFieldsOnly: true,
  normalizeProps: (props) => ({ ...props, edit: props.edit ?? false }),
  serialize: (props) => Object.fromEntries(
    Object.entries(props).filter(([key, value]) => !["edit", "currentBlockId", "onChange", "onToolChange"].includes(key) && value !== undefined)
  )
});
