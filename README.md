# Mokelay Editor

前端初始化模板：`Vue 3 + Vite + TypeScript`

## 技术栈

- 核心：Editor.js、Tailwind CSS、Headless UI、Reka UI
- 数据：Axios / Fetch、Vue Query（已接入，可按需使用）

## 本地开发

```bash
npm install
npm run dev
```

或使用 Yarn：

```bash
yarn install
yarn dev
```

工作区联调时，在 `mokelay-workspace` 根目录执行 `npm run dev`。编辑器使用 [HTTPS 5173](https://127.0.0.1:5173/)，未登录时跳到 [官网登录](https://127.0.0.1:3000/login)，登录后回到原页面。从 `localhost:5173` 打开时会自动转到 `127.0.0.1`，以便登录 Cookie 与后端同站。首次使用本机开发证书时，先打开 [服务健康检查](https://127.0.0.1:8787/health) 并确认本机证书。

工作区通过 `LARK_DEV_TLS_CERT` 和 `LARK_DEV_TLS_KEY` 传入共享 PEM 文件路径。单独运行编辑器时，Vite 默认生成临时证书。开发 API 默认为 `https://127.0.0.1:8787`，可通过 `VITE_MOKELAY_API_BASE_URL` 和 `VITE_MOKELAY_WEBSITE_BASE_URL` 指定 API 与官网地址。生产构建保留独立域名配置。

## 常用命令

```bash
npm run typecheck
npm run build
npm run publish:npm
npm run preview
npm run e2e
```

对应 Yarn 命令：

```bash
yarn typecheck
yarn build
yarn preview
```

## 发布到 npm

发布包名和版本来自根目录 `package.json`。`npm run build` 会先生成 `dist/`，再自动写入 `dist/package.json`，其中 `private` 会被设置为 `false`，避免发布根项目。

发布前先确认已登录 npm：

```bash
npm login
npm whoami
```

执行发布：

```bash
npm run publish:npm
```

该命令会依次执行构建、`npm pack --dry-run ./dist` 和 `npm publish ./dist`。如果 npm 要求浏览器认证，请按终端提示打开链接并完成授权。

发布成功后可以检查线上版本：

```bash
npm view mokelay-editor version
```

再次发布前需要先修改根目录 `package.json` 的 `version`，因为 npm 不允许重复发布同一个版本。

## E2E 测试

首次执行请先安装 Playwright 浏览器：

```bash
npm run e2e:install
```

运行端到端测试：

```bash
npm run e2e
```

常规 Playwright 用例在独立的 4173 端口运行，编辑器界面测试使用受控接口。要验证实际工作区，请启动工作区服务后在本目录运行 `npm run check:dev`，检查 HTTPS、热更新连接、`/api/mokelay/me` 的跨域响应与官网登录跳转。

如需可视化调试：

```bash
npm run e2e:headed
```

## 目录说明

- `src/components/EditorPanel.vue`：Editor.js 编辑器示例
- `src/composables/useApi.ts`：Axios + Fetch API 封装
- `docs/editor-block-development.md`：自定义 Editor.js block 开发与 toolbar 定位测试规范
- `docs/datasource-processors.md`：数据源字段 Processor 配置、执行 API 与数据预览文档
- `docs/global-calls.md`：`$alert`、`$confirm`、`$message` 全局调用函数使用文档

### Block 方法字典与 Action 调用

公开方法与事件统一维护在对应 Editor tool 的 `@clientBlockDoc` 中；运行时实现仍归 `mokelay-components`，不得导入 IDE 组件。`methods` 每项声明 `name`、`label`、`description`、`params`、`returns`、`async`、`exposed`、`actionCallable`；参数必须声明 `name`、`label`、`description`、`type`、`optional`、`editor: { type, data }`。无参数使用 `params: []`。IDE 专用方法使用 `actionCallable: false`。可提供 `labelEn`、`descriptionEn`，以及参数的 `defaultValue`、`properties`、`items`。

`src/utils/clientBlockMethods.mjs` 是 IDE 与文档导入的共享校验、兼容归一化入口。导入器同时核对运行时 `defineExpose` 的方法和别名，禁止未登记方法或不存在的方法进入业务调用列表。远端旧式字符串签名保留为未知参数结构，使用通用编辑器降级。

`CallBlockMethodInputs.vue` 从当前页面的 Block 快照选择目标及方法。`getAvailableActionBlocks` 仅传递编辑上下文，不序列化进 DSL；收集嵌套布局、表单字段和表格内容，不加载远端页面。参数编辑由 MForm 和方法字典驱动，类型只读，模板及 Processor 继续使用 Action 原格式。

新配置使用 `inputs: { blockId, method, args: { 参数名: 值 } }`。已有直接参数（如 `inputs.value`、`inputs.values`、`inputs.path`）保持原位置；切换目标不删除原方法或参数。MForm `setValues`/`reset` 的 `values` 和 `setFieldOptions` 的 `options` 使用 `MActionFormValuesEditor`，按目标字段定义展开；安全输入控件不携带业务事件或运行时上下文。整个对象仍可引用变量或通过高级 JSON 编辑。

文档库 `method_schema` 保留原方法字典，导入器在 `raw_meta.methodParameters` 派生扁平参数表供详情页展示，无需数据库迁移。执行 `node ../mokelay-server/scripts/import-block-component-docs.mjs --dry-run` 可校验字典及运行时注册覆盖，不写入数据库。
