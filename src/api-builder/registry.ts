import type {
  ApiBlock,
  ApiController,
  ApiJson,
  EndpointApiJson,
  FragmentApiJson,
  ApiStandardBlock,
  BlockFunctionName,
  Condition,
  ConditionType,
  ControllerFunctionName,
  ProcessorConfig,
  ProcessableKey,
  RequestLocation,
  ResponseConfig,
  ResponseTerminal
} from '@/api-builder/types';

export type BlockGroup = 'query' | 'write' | 'session' | 'utility' | 'fragment';

export type BlockDefinition = {
  functionName: BlockFunctionName;
  title: string;
  shortTitle: string;
  group: BlockGroup;
  description: string;
  outputs: string[];
  defaultInputs: () => Record<string, unknown>;
};

export type ControllerDefinition = {
  functionName: ControllerFunctionName;
  title: string;
  shortTitle: string;
  description: string;
  defaultInputs: () => Record<string, unknown>;
};

export type ProcessorDefinition = {
  name: string;
  title: string;
  description: string;
  needsParam: boolean;
  defaultParam?: unknown;
};

export const requestLocations: Array<{ value: RequestLocation; title: string }> = [
  { value: 'header', title: 'Header' },
  { value: 'query', title: 'Query' },
  { value: 'body', title: 'Body' }
];

export const conditionTypes: Array<{ value: ConditionType; title: string }> = [
  { value: 'ISNULL', title: 'SQL NULL' },
  { value: 'NOTNULL', title: '非 SQL NULL' },
  { value: 'EQ', title: '等于' },
  { value: 'NEQ', title: '不等于' },
  { value: 'GT', title: '大于' },
  { value: 'GE', title: '大于等于' },
  { value: 'LT', title: '小于' },
  { value: 'LE', title: '小于等于' },
  { value: 'IN', title: '包含在' },
  { value: 'NOTIN', title: '不包含在' },
  { value: 'LIKE', title: '模糊包含' },
  { value: 'STARTSWITH', title: '字面前缀（不区分大小写）' },
  { value: 'CONTAINS', title: '字面子串（不区分大小写）' }
];

export const processorDefinitions: ProcessorDefinition[] = [
  { name: 'contact_normalize', title: '规范化联系方式', description: '规范化 phone/email 并生成脱敏显示；保留邮箱本地部分。此计算不证明联系方式拥有权。', needsParam: false },
  { name: 'binary_codec', title: '字节编码转换', description: '支持 UTF-8、Hex、Base64、Base64URL 和运行时字节，默认 1 MiB，可显式调整到 16 MiB。', needsParam: true, defaultParam: { from: 'utf8', to: 'base64url' } },
  { name: 'url_query', title: '构造 HTTPS 查询地址', description: '向已批准的 HTTPS 地址编码追加查询；拒绝重复参数、有损 Unicode 和超出预算。', needsParam: true, defaultParam: { query: { state: '' } } },
  { name: 'domain_normalize', title: '规范化域名', description: 'IDNA转ASCII并校验标签，拒绝URL与IP；不证明所有权。', needsParam: false },
  { name: 'timezone_check', title: '校验IANA时区', description: '校验命名时区并保留合法别名；拒绝任意偏移。', needsParam: false },
  { name: 'range_merge', title: '精确闭区间合并', description: 'canonical正int64文本闭区间，仅重叠/相邻合并，不填空洞、不展开序号。可从明确可信前缀推进水位；默认1000范围，显式预算受宿主与10000硬限。', needsParam: true, defaultParam: { maxRanges: 1000 } },
  { name: 'tree_inspect', title: '受限内容树检查', description: 'schema_check后补跨节点唯一ID、深度、UTF-8、Unicode文本、HTTP(S)URL及字段采集；不作业务授权或网络访问。', needsParam: true, defaultParam: { idKey: 'id', typeKey: 'type', types: { text: { textKeys: ['text'] } }, collections: {} } },
  { name: 'tree_reindex', title: '内容树副本节点重编号', description: '传入内容树 tree 和非负整数 index，在独立副本上稳定重建节点 ID。合并多棵树后需重新校验。', needsParam: true, defaultParam: { idKey: 'id', typeKey: 'type', types: { text: { textKeys: ['text'] } }, collections: {} } },
  { name: 'tree_patch', title: '受控内容树字段映射', description: '输入{tree,patches}，按nodeId/field/before白名单改写隔离副本；失败不改原内容，修改后仍需schema_check。', needsParam: true, defaultParam: { inspection: { idKey: 'id', typeKey: 'type', types: { text: { textKeys: ['text'] } }, collections: {} }, fields: { text: ['text'] }, maxPatches: 1000 } },
  { name: 'array_unique', title: '稳定集合去重', description: '保持首次出现顺序，默认1000项与1MiB；显式maxItems须在宿主及10000硬限内；可选keyPointers以静态复合标量键保留首项，类型敏感。', needsParam: true, defaultParam: { maxItems: 1000 } },
  { name: 'crdt_merge', title: '合并文档增量', description: '在服务端的限时隔离环境中合并 Yjs updateV1 增量，校验渲染结果和引用。输入 state_data、payload 均为标准 Base64。', needsParam: false },
  { name: 'crdt_diff', title: '计算状态差异', description: '根据 state_data 和客户端 state_vector 在服务端计算 Yjs 增量及最新向量。', needsParam: false },
  { name: 'crdt_reset', title: '重新编码文档', description: '将渲染文档编码为独立的 Yjs 状态。复制时可重建块 UUID 和文件绑定。', needsParam: true, defaultParam: {} },
  { name: 'content_block_projection', title: '正文展示投影', description: '过滤附件、成员和文档引用，返回可展示的文档及待授权图片列表。', needsParam: false },
  { name: 'content_text_projection', title: '内容纯文本投影', description: '按 Unicode 码点从正文、表格中提取纯文本或查询摘要。', needsParam: true, defaultParam: {maxCodepoints:260000} },
  { name: 'array_histogram', title: '分组计数与占比', description: '按 JSON 值分组，保持首次出现顺序，返回 value、count、ratio。最多 1000 项和 1 MiB。', needsParam: false },
  { name: 'schedule_calculate', title: '日历排期计算', description: '按有向无环图计算自由调整、固定间距或避免重叠的候选排期与全部关键路径。最多1000个节点、4000条边及100项变化。', needsParam: false },
  { name: 'graph_check', title: '有向图校验', description: '计算无环性、稳定拓扑序和最长路径边数；最多1024节点、4096边及1MiB，提交前仍需锁内复验。', needsParam: false },
  { name: 'datetime_diff', title: '计算时间差', description: '默认完整 UTC 秒数；可选固定 86400 秒天数，向下取整；支持显式时区。', needsParam: true, defaultParam: { from: '2026-01-01T00:00:00Z' } },
  { name: 'url_path', title: '站内返回路径', description: '解码后匹配路径白名单；非法目标改为安全默认路径。', needsParam: true, defaultParam: { allowedPrefixes: ['/'], fallback: '/' } },
  { name: 'canonical_json', title: '规范化 JSON', description: '稳定排序对象键；拒绝非 JSON 值和资源超限。', needsParam: false },
  { name: 'json_parse', title: '解析 JSON 文本', description: '解析有界 JSON 文本，不执行代码。', needsParam: false },
  { name: 'compare', title: '类型化比较', description: '严格标量、精确整数或时间点比较。', needsParam: true, defaultParam: { operator: 'eq', type: 'strict', value: '' } },
  { name: 'equals', title: '判断相等', description: '比较值并返回布尔结果。', needsParam: true, defaultParam: '' },
  { name: 'default_value', title: '默认值', description: 'param 第二项 missing 表示只填充缺失值；默认兼容空值行为。', needsParam: true, defaultParam: ['', 'missing'] },
  { name: 'env_value', title: '公开配置', description: '只读取宿主公开的非敏感配置项。', needsParam: false },
  { name: 'boolean_value', title: '布尔转换', description: '按运行时规则转换布尔值。', needsParam: false },
  { name: 'string_array_check', title: '字符串数组校验', description: '验证每一项为字符串。', needsParam: false },
  { name: 'api_json_when_published', title: '发布 API 契约校验', description: '保存已发布 API 时执行平台契约检查。', needsParam: false },
  { name: 'array_map', title: '集合字段投影', description: '按 JSON Pointer 投影，或用 fields 配置多个 pointer/constant 输出字段；默认1000项、64字段及2MiB输出；显式预算用{projection:原投影,maxItems:5000}，实际宿主可设置更低上限。', needsParam: true, defaultParam: '' },
  { name: 'text_match', title: '字面文本匹配', description: '字面精确/前缀/子串；Unicode规范化与无调全拼，query可引用模板。', needsParam: true, defaultParam: { query: '', mode: 'contains', phonetic: 'none' } },
  { name: 'array_join', title: '拼接文本集合', description: '最多1000项纯文本，单项默认4096码点、可配置至10000，输出1 MiB；拒绝隐式转换。', needsParam: true, defaultParam: { separator: ',' } },
  { name: 'object_merge', title: '组合对象字段', description: '组合互不重名的顶层字段并深复制嵌套值；重复字段拒绝。最多100个对象、1000个结果字段、32层及2 MiB。', needsParam: false },
  { name: 'array_flatten', title: '展开一层集合', description: '一层展开，默认输入输出各1000项；显式maxItems受宿主及10000硬限约束，1MiB/100000节点/64层。超限拒绝、不截断。', needsParam: true, defaultParam: { maxItems: 1000 } },
  { name: 'array_sort', title: '集合稳定排序', description: '可在keys同级声明maxItems，默认1000项，受宿主与10000硬限约束。 显式类型、多字段和空值顺序；整数文本保持精度。', needsParam: true, defaultParam: { keys: [{pointer:'',type:'string',direction:'asc',nulls:'last'}] } },
  { name: 'array_slice', title: '有界集合分批', description: '按起始索引和数量分批；输入最多10000项和8 MiB，输出最多1000项。', needsParam: true, defaultParam: [0, 100] },
  { name: 'string_slice', title: '截取 Unicode 文本', description: '按码点截取；负索引从末尾计数，限制 65536 码点。', needsParam: true, defaultParam: [-4] },
  { name: 'policy_evaluate', title: '合并分层策略', description: '只计算已提供事实：选择最高层级，同层按显式归并规则合并。', needsParam: true, defaultParam: { reducers: { methods: 'intersection', seconds: 'min' } } },
  { name: 'array_filter', title: '按契约筛选集合', description: '默认1000项；增加预算用param:[Schema,{maxItems:5000}]，宿主与10000硬限同时生效。 保留满足 JSON Schema 的项，不修改内容。', needsParam: true, defaultParam: { type: 'object' } },
  { name: 'schema_check', title: '结构化契约校验', description: '校验对象、数组、枚举和联合类型，不改变原值。', needsParam: true, defaultParam: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'csv_parse', title: '有界 CSV 解析', description: '解析带表头的 CSV，保留字符串和行号；显式限制行、列、码点、输入及输出字节。', needsParam: true, defaultParam: { maxRows: 2000, maxColumns: 20, maxFieldLength: 2000, maxBytes: 2097152 } },
  { name: 'digest', title: 'SHA-256 摘要', description: 'UTF-8 字符串摘要，不用于密码存储。', needsParam: true, defaultParam: 'hex' },
  { name: 'time_availability', title: '时间窗口与空闲候选', description: '按命名时区展开工作时段，计算区间并集、补集与网格候选。输入 operation 为 validate、window 或 slots。', needsParam: false },
  { name: 'time_range', title: '精确时间区间平移', description: '按新结束位置平移date/time区间，保留民用日跨度或精确实际时长；起点可为null。', needsParam: true, defaultParam: { operation: 'shift_end', end: '2026-01-01' } },
  { name: 'recurrence_expand', title: '有界循环展开', description: 'IANA时区和原始当地锚点；显式无效日期策略、窗口、扫描预算及续算游标。', needsParam: true, defaultParam: { invalidDay: 'skip', limit: 100, maxPeriods: 256 } },
  { name: 'datetime_normalize', title: '规范化时间点', description: 'UTC时间点与固定窗口，offsetSeconds、subtractDays、subtractMinutes 三者互斥；微秒/纳秒精度显式配置。可按IANA时区显示当地时间；服务器与预览共享算法。', needsParam: true, defaultParam: 0 },
  { name: 'trim', title: '去空格', description: '去除字符串前后空格。', needsParam: false },
  { name: 'is_not_null', title: '必填', description: '不能为空。', needsParam: false },
  { name: 'is_null', title: '必须为空', description: '值必须为空。', needsParam: false },
  { name: 'not_null', title: '是否有值', description: '返回布尔值。', needsParam: false },
  { name: 'email_check', title: '邮箱格式', description: '校验邮箱。', needsParam: false },
  { name: 'integer_add', title: '整数加法', description: '默认安全整数；显式int64模式以十进制字符串保持64位精度。', needsParam: true, defaultParam: 1 },
  { name: 'decimal_fixed', title: '定点小数格式化', description: '按指定位数补零，保留十进制精度。', needsParam: true, defaultParam: 2 },
  { name: 'number_check', title: '数字格式', description: '旧配置保持有限数字校验；json-safe 拒绝 JSON 数字转换时的十进制舍入及不安全范围。', needsParam: true, defaultParam: { mode: 'json-safe' } },
  { name: 'eq', title: '必须等于', description: '值必须等于参数。', needsParam: true, defaultParam: ['expected'] },
  { name: 'min', title: '最小长度', description: '字符串或数组长度下限。', needsParam: true, defaultParam: [1] },
  { name: 'max', title: '最大长度', description: '字符串或数组长度上限。', needsParam: true, defaultParam: [255] },
  { name: 'regex', title: '正则匹配', description: '默认验证字符串；第二项 test 返回布尔匹配结果。', needsParam: true, defaultParam: ['^[a-zA-Z0-9_-]+$'] },
  { name: 'hash_make', title: '生成密码哈希', description: '生成随机盐 PHC；显式 Argon2id 或有界 scrypt。旧配置无参数保持 scrypt。', needsParam: true, defaultParam: { algorithm: 'argon2id', memoryKiB: 65536, iterations: 3, parallelism: 1 } },
  { name: 'hash_check', title: '校验密码', description: '验证 Argon2id/scrypt；test 模式返回布尔值，默认保留旧验证语义。', needsParam: true, defaultParam: [{ template: '{{request.body.password}}' }] }
];

export const blockDefinitions: BlockDefinition[] = [
  {
    functionName: 'aggregate', title: '聚合查询', shortTitle: '聚合', group: 'query',
    description: '在当前事务内统计、求和、求平均值或取极值；结果保留文本精度，分组超限时拒绝部分结果。EXISTS 支持静态父子列等值与有界范围比较，保持精确半连接。', outputs: ['datas'],
    defaultInputs: () => ({ datasource: 'Mokelay', table: 'transactions', metrics: [{ operation: 'sum', field: 'amount', as: 'total' }], groupBy: [], conditions: [], orderBy: [], maxGroups: 1000 })
  },
  { functionName: 'federationCheck', title: '校验身份源配置', shortTitle: '校验身份源配置', group: 'utility', description: '宿主批准 OIDC/SAML 协议配置；映射、版本和防重放由事务 DSL 负责。', outputs: ['valid', 'redirectUri'], defaultInputs: () => ({ profile: { protocol: 'oidc', issuer: '', clientId: '', credentialRef: '', authorizationEndpoint: '', tokenEndpoint: '', jwksUri: '' } }) },
  { functionName: 'federationAuthorize', title: '生成联邦认证跳转', shortTitle: '生成联邦认证跳转', group: 'utility', description: '宿主批准 OIDC/SAML 协议配置；映射、版本和防重放由事务 DSL 负责。', outputs: ['redirectUrl'], defaultInputs: () => ({ profile: { protocol: 'oidc', issuer: '', clientId: '', credentialRef: '', authorizationEndpoint: '', tokenEndpoint: '', jwksUri: '' }, secretReference: '', request: { id: '', createdAt: '' } }) },
  { functionName: 'federationVerify', title: '验证联邦认证响应', shortTitle: '验证联邦认证响应', group: 'utility', description: '宿主批准 OIDC/SAML 协议配置；映射、版本和防重放由事务 DSL 负责。', outputs: ['valid', 'proof'], defaultInputs: () => ({ profile: { protocol: 'oidc', issuer: '', clientId: '', credentialRef: '', authorizationEndpoint: '', tokenEndpoint: '', jwksUri: '' }, secretReference: '', request: { id: '', createdAt: '' }, state: { template: '{{request.body.state}}' }, response: { template: '{{request.body.response}}' } }) },
  { functionName: 'verifyTotp', title: '验证 TOTP', shortTitle: 'TOTP', group: 'utility', description: '宿主密钥引用验证有界时间窗口；时间步消费与失败限流由事务 DSL 承担。', outputs: ['valid', 'step'], defaultInputs: () => ({ credentialRef: '', code: { template: '{{request.body.code}}' }, algorithm: 'sha1', digits: 6, periodSeconds: 30, window: 1 }) },
  { functionName: 'dnsLookup', title: '查询受控DNS记录', shortTitle: 'DNS查询', group: 'utility', description: '宿主批准解析器和资源上限；TXT记录作为外部事实返回。', outputs: ['records', 'errorCode'], defaultInputs: () => ({ resolverRef: '', name: '', recordType: 'TXT' }) },
  { functionName: 'httpRequest', title: '访问登记的供应商', shortTitle: '供应商请求', group: 'utility', description: '宿主决定 targetRef 对应的目标、方法、凭据、超时和响应上限。', outputs: ['status', 'data', 'errorCode'], defaultInputs: () => ({ targetRef: '', body: {}, idempotencyKey: '' }) },
  { functionName: 'putObject', title: '流式写入受控对象', shortTitle: '上传对象', group: 'utility', description: '从宿主批准的字节源流式写入不可变候选，核验实际大小和摘要后返回存储元数据。', outputs: ['sizeBytes', 'sha256', 'versionKey', 'etag', 'errorCode'], defaultInputs: () => ({ providerRef: '', objectKey: '', sourceRef: '', expectedBytes: 0, expectedSha256: '', maxBytes: 104857600 }) },
  { functionName: 'headObject', title: '读取对象元数据', shortTitle: '对象元数据', group: 'utility', description: '读取宿主批准的对象元数据及版本；不存在与失败分别返回，不读取文件内容。', outputs: ['found', 'sizeBytes', 'versionKey', 'etag', 'contentType', 'errorCode'], defaultInputs: () => ({ providerRef: '', objectKey: '' }) },
  { functionName: 'deleteObject', title: '删除受控对象', shortTitle: '删除对象', group: 'utility', description: '物理删除宿主批准的对象或版本；引用、保留锁及GC状态由DSL检查，外部操作不能随事务自动重试。', outputs: ['deleted', 'errorCode'], defaultInputs: () => ({ providerRef: '', objectKey: '' }) },
  { functionName: 'getObject', title: '受控读取对象', shortTitle: '读取对象', group: 'utility', description: '宿主批准对象读取；限制字节并校验摘要/版本，只返回完整候选。', outputs: ['content', 'sizeBytes', 'sha256', 'versionKey', 'errorCode'], defaultInputs: () => ({ providerRef: '', objectKey: '', expectedSha256: '', maxBytes: 2097152, encoding: 'utf8' }) },
  { functionName: 'callDbFunction', title: '调用受控数据库函数', shortTitle: '数据库函数', group: 'query', description: '调用宿主批准的 PostgreSQL 函数，有序参数绑定；写入模式需要独立授权。', outputs: ['data', 'datas'], defaultInputs: () => ({ datasource: 'Lark', functionName: '', args: [], fields: ['tenant_id'], limit: 1 }) },
  { functionName: 'currentTime', title: '读取当前时间', shortTitle: '当前时间', group: 'utility', description: '节点执行时读取宿主时钟，用于锁后的过期复验。', outputs: ['value'], defaultInputs: () => ({}) },
  { functionName: 'readCookies', title: '按前缀读取 Cookie', shortTitle: 'Cookie 集合', group: 'session', description: '读取有界的唯一 Cookie 集合；值未经认证，超出上限拒绝。', outputs: ['items'], defaultInputs: () => ({ prefix: '__Host-auth_', maxItems: 30 }) },
  { functionName: 'readCookie', title: '读取 Cookie', shortTitle: '读 Cookie', group: 'session', description: '读取未认证的 HTTP Cookie，缺失或重复返回 null。', outputs: ['value'], defaultInputs: () => ({ name: '__Host-browser' }) },
  { functionName: 'setCookie', title: '设置 Cookie', shortTitle: '写 Cookie', group: 'session', description: '在事务提交后设置 Cookie；相对秒数或固定到期时间二选一。', outputs: [], defaultInputs: () => ({ name: '__Host-browser', value: '', maxAge: 2592000, path: '/', secure: true, httpOnly: true, sameSite: 'lax' }) },
  { functionName: 'secretCrypto', title: '受控密钥运算', shortTitle: '密钥运算', group: 'utility', description: '使用宿主批准的密钥引用执行 HMAC-SHA256 或 AES-256-GCM；密钥不可读。', outputs: ['value', 'valid'], defaultInputs: () => ({ operation: 'hmac', credentialRef: '', data: '' }) },
  {
    functionName: 'assert', title: '断言条件', shortTitle: '断言', group: 'utility',
    description: '支持宿主注册的模块错误码及结构化详情；模块消息和状态码由宿主契约确定。', outputs: [],
    defaultInputs: () => ({ condition: true, code: 'REQUEST_INVALID_BODY', message: '校验失败。' })
  },
  {
    functionName: 'requireTenantContext', title: '校验企业上下文', shortTitle: '企业上下文', group: 'session',
    description: '读取当前会话的企业并校验资源归属。', outputs: ['enterpriseUuid', 'appUuid'],
    defaultInputs: () => ({ datasource: 'Mokelay' })
  },
  {
    functionName: 'treeQuery', title: '层级查询', shortTitle: '层级', group: 'query',
    description: 'PostgreSQL 祖先或后代查询，遇到环或超限拒绝不完整结果。', outputs: ['datas'],
    defaultInputs: () => ({ datasource: 'Lark', table: 'feishu_admin.department', idField: 'id', parentField: 'parent_id', fields: ['id','parent_id','name'], startIds: [], direction: 'ancestors', maxDepth: 32, maxNodes: 1000 })
  },
  {
    functionName: 'list',
    title: '列表查询',
    shortTitle: '列表',
    group: 'query',
    description: '查询多行数据；可指定 1–10000 行上限，不执行总数查询。',
    outputs: ['datas'],
    defaultInputs: () => ({
      datasource: 'Mokelay',
      table: 'employees',
      fields: ['id', 'name', 'created_at'],
      conditions: [],
      orderBy: [],
      limit: 100
    })
  },
  {
    functionName: 'page',
    title: '分页查询',
    shortTitle: '分页',
    group: 'query',
    description: '查询当前页数据和分页信息。',
    outputs: ['datas', 'total', 'totalPages', 'page', 'pageSize', 'hasPreviousPage', 'hasNextPage'],
    defaultInputs: () => ({
      datasource: 'Mokelay',
      table: 'pages',
      fields: ['uuid', 'name', 'updated_at'],
      page: { template: '{{request.query.page}}' },
      pageSize: { template: '{{request.query.pageSize}}' },
      conditions: [],
      orderBy: [{ fieldName: 'updated_at', direction: 'DESC' }]
    })
  },
  {
    functionName: 'count',
    title: '统计数量',
    shortTitle: '统计',
    group: 'query',
    description: '统计满足条件的记录数。',
    outputs: ['total'],
    defaultInputs: () => ({
      datasource: 'Mokelay',
      table: 'employees',
      conditions: []
    })
  },
  {
    functionName: 'read',
    title: '读取单条',
    shortTitle: '读取',
    group: 'query',
    description: '读取第一条匹配记录。',
    outputs: ['data'],
    defaultInputs: () => ({
      datasource: 'Mokelay',
      table: 'employees',
      fields: ['id', 'name', 'email'],
      conditions: [leafCondition('id', { template: '{{request.query.id}}' })],
      orderBy: []
    })
  },
  {
    functionName: 'create',
    title: '创建数据',
    shortTitle: '创建',
    group: 'write',
    description: '单条插入返回 ID；显式 rows 批量插入同列记录并返回 affected。',
    outputs: ['uuid', 'affected'],
    defaultInputs: () => ({
      datasource: 'Mokelay',
      table: 'employees',
      idField: 'id',
      fields: {
        name: { template: '{{request.body.name}}' }
      }
    })
  },
  {
    functionName: 'upsert',
    title: '创建或更新',
    shortTitle: 'Upsert',
    group: 'write',
    description: '按唯一字段插入或覆盖一条数据。',
    outputs: ['uuid', 'skipped'],
    defaultInputs: () => ({
      datasource: 'Mokelay',
      table: 'employees',
      idField: 'id',
      fields: {
        id: { template: '{{request.body.id}}' },
        name: { template: '{{request.body.name}}' }
      }
    })
  },
  {
    functionName: 'update',
    title: '更新数据',
    shortTitle: '更新',
    group: 'write',
    description: '更新有效条件范围内的数据；可配置精确整数的原子增量。',
    outputs: ['affected'],
    defaultInputs: () => ({
      datasource: 'Mokelay',
      table: 'employees',
      fields: {
        name: { template: '{{request.body.name}}' }
      },
      conditions: [leafCondition('id', { template: '{{request.query.id}}' })]
    })
  },
  {
    functionName: 'delete',
    title: '删除数据',
    shortTitle: '删除',
    group: 'write',
    description: '删除符合条件的数据。',
    outputs: ['affected'],
    defaultInputs: () => ({
      datasource: 'Mokelay',
      table: 'employees',
      conditions: [leafCondition('id', { template: '{{request.body.id}}' })]
    })
  },
  {
    functionName: 'assertUnique',
    title: '唯一性检查',
    shortTitle: '唯一检查',
    group: 'write',
    description: '检查字段值是否冲突，冲突时中断流程。',
    outputs: [],
    defaultInputs: () => ({
      datasource: 'Mokelay',
      table: 'employees',
      fieldName: 'email',
      value: { template: '{{request.body.email}}' },
      message: '记录已存在。'
    })
  },
  {
    functionName: 'createSchema',
    title: '创建 Postgres Schema',
    shortTitle: '建 Schema',
    group: 'write',
    description: '在指定 Postgres 数据源创建 schema。',
    outputs: ['schema', 'created', 'exists'],
    defaultInputs: () => ({
      datasource: 'MokelayFree',
      schema: { template: "{{blocks['random_schema'].outputs.value}}" }
    })
  },
  {
    functionName: 'cascadeDelete',
    title: '级联删除',
    shortTitle: '级联删除',
    group: 'write',
    description: '在一个事务内按显式关系图删除根记录及子记录。',
    outputs: ['affected', 'affectedByNode', 'totalAffected', 'collected'],
    defaultInputs: () => ({
      datasource: 'Mokelay',
      root: {
        id: 'employees',
        table: 'employees',
        keyField: 'id',
        conditions: [leafCondition('id', { template: '{{request.body.id}}' })]
      },
      relations: [
        {
          id: 'employee_auth_identities',
          table: 'employee_auth_identities',
          keyField: 'id',
          parent: 'employees',
          foreignKey: 'employee_id',
          conditions: []
        }
      ],
      collect: [],
      limits: {
        maxRootRows: 1,
        maxAffectedRows: 100000,
        maxCollectedRows: 10000
      }
    })
  },
  {
    functionName: 'dropSchemas',
    title: '删除 Postgres Schemas',
    shortTitle: '删 Schemas',
    group: 'write',
    description: '批量删除指定 Postgres 数据源中的 schema。',
    outputs: ['schemas', 'dropped'],
    defaultInputs: () => ({
      datasource: 'MokelayFree',
      schemas: [],
      cascade: false
    })
  },
  {
    functionName: 'randomId',
    title: '生成随机 ID',
    shortTitle: '随机 ID',
    group: 'utility',
    description: '按前缀、长度和字符表生成随机字符串。',
    outputs: ['value'],
    defaultInputs: () => ({
      prefix: '',
      length: 6,
      alphabet: 'abcdefghijklmnopqrstuvwxyz0123456789',
      lowerCase: true
    })
  },
  {
    functionName: 'addSession',
    title: '写入 Session',
    shortTitle: '写入会话',
    group: 'session',
    description: '把值写入编排 Session。',
    outputs: [],
    defaultInputs: () => ({
      key: 'user',
      value: { template: "{{blocks['read_user'].outputs.data}}" }
    })
  },
  {
    functionName: 'readSession',
    title: '读取 Session',
    shortTitle: '读取会话',
    group: 'session',
    description: '读取 Session key。',
    outputs: ['value'],
    defaultInputs: () => ({
      key: 'user'
    })
  },
  {
    functionName: 'removeSession',
    title: '清除 Session',
    shortTitle: '清除会话',
    group: 'session',
    description: '删除 Session key。',
    outputs: [],
    defaultInputs: () => ({
      key: 'user'
    })
  },
  {
    functionName: 'executeFragment',
    title: '执行 Fragment',
    shortTitle: 'Fragment',
    group: 'fragment',
    description: '执行已发布片段并返回 result；v2 可配置宿主授权的预认证路由、只读对象范围或受控对象写入，调用者身份不变。',
    outputs: ['result'],
    defaultInputs: () => ({
      fragmentUuid: '',
      params: {}
    })
  }
];

export const controllerDefinitions: ControllerDefinition[] = [
  {
    functionName: 'for_each_controller', title: '集合迭代', shortTitle: 'ForEach',
    description: 'DSL v2：按顺序调用 Fragment，独立 item/index 作用域，共享父事务。',
    defaultInputs: () => ({ items: [], fragmentUuid: '', params: {}, maxItems: 100 })
  },
  {
    functionName: 'if_controller',
    title: 'IF 控制器',
    shortTitle: 'IF',
    description: '根据 inputs.value 的真假选择 true / false 分支。',
    defaultInputs: () => ({
      value: { template: '{{request.body.value}}' }
    })
  },
  {
    functionName: 'switch_controller',
    title: 'Switch 控制器',
    shortTitle: 'Switch',
    description: '根据 inputs.value 和 dataType 严格匹配分支，未命中走 DEFAULT。',
    defaultInputs: () => ({
      value: { template: '{{request.body.status}}' },
      dataType: 'string'
    })
  }
];

export function getBlockDefinition(functionName: string) {
  return blockDefinitions.find((definition) => definition.functionName === functionName);
}

export function getControllerDefinition(functionName: string) {
  return controllerDefinitions.find((definition) => definition.functionName === functionName);
}

export function getProcessorDefinition(name: string) {
  return processorDefinitions.find((definition) => definition.name === name);
}

export function supportedOutputKeys(functionName: string) {
  if (functionName === 'for_each_controller') return ['results'];
  return getBlockDefinition(functionName)?.outputs ?? [];
}

export function declarationKey(declaration: ProcessableKey) {
  return typeof declaration === 'string' ? declaration : declaration.key;
}

export function processorName(config: ProcessorConfig) {
  return typeof config === 'string' ? config : config.processor;
}

export function isStarterBlock(block: ApiBlock): block is { uuid: 'starter'; nextBlock?: string | null } {
  return block.uuid === 'starter';
}

export function isControllerBlock(block: ApiBlock): block is ApiController {
  return block.uuid !== 'starter' && 'type' in block && block.type === 'controller';
}

export function isStandardBlock(block: ApiBlock): block is ApiStandardBlock {
  return block.uuid !== 'starter' && (!('type' in block) || block.type !== 'controller');
}

export function isFragmentApiJson(apiJson: ApiJson): apiJson is FragmentApiJson {
  return apiJson.fragment === true;
}

export function isEndpointApiJson(apiJson: ApiJson): apiJson is EndpointApiJson {
  return apiJson.fragment !== true;
}

export function collectResponseTerminals(apiJson: ApiJson): ResponseTerminal[] {
  const terminals: ResponseTerminal[] = [];
  const terminalUuids = new Set<string>();
  const addTerminal = (uuid: string, label: string) => {
    if (terminalUuids.has(uuid)) return;
    terminalUuids.add(uuid);
    terminals.push({ uuid, label });
  };

  for (const block of apiJson.blocks ?? []) {
    if (isStarterBlock(block)) {
      if (block.nextBlock === null) {
        addTerminal('starter', 'Starter');
      }
      continue;
    }

    if (isControllerBlock(block)) {
      for (const node of block.nodes) {
        if (node.nextBlock === null) {
          addTerminal(node.uuid, `${block.alias || block.uuid} / ${controllerNodeLabel(node)}`);
        }
      }
      continue;
    }

    const successTerminal = block.nextBlock === null;
    const errorTerminal = Object.prototype.hasOwnProperty.call(block, 'errorNextBlock') && block.errorNextBlock === null;
    if (successTerminal || errorTerminal) {
      const suffix = errorTerminal && !successTerminal ? ' / 错误' : errorTerminal ? ' / 成功或错误' : '';
      addTerminal(block.uuid, `${block.alias || block.uuid}${suffix}`);
    }
  }

  return terminals;
}

export function hasDefaultResponse(apiJson: ApiJson) {
  return Object.prototype.hasOwnProperty.call(apiJson, 'response');
}

export function getResponseForTerminal(apiJson: ApiJson, terminalUuid: string): ResponseConfig {
  if (apiJson.responses && Object.prototype.hasOwnProperty.call(apiJson.responses, terminalUuid)) {
    return apiJson.responses[terminalUuid] ?? null;
  }

  return hasDefaultResponse(apiJson) ? apiJson.response ?? null : null;
}

export function createStarterBlock(nextBlock: string | null = null): ApiBlock {
  return {
    uuid: 'starter',
    nextBlock
  };
}

export function createBlock(functionName: BlockFunctionName, uuid?: string, alias?: string, apiJson?: ApiJson): ApiStandardBlock {
  const definition = getBlockDefinition(functionName);
  const blockUuid = uuid || `${functionName}_${randomToken()}`;
  const defaultInputs = cloneValue(definition?.defaultInputs() ?? {});

  return {
    uuid: blockUuid,
    alias: alias || definition?.title,
    functionName,
    inputs: apiJson && isFragmentApiJson(apiJson) ? neutralizeRequestTemplates(defaultInputs) : defaultInputs,
    outputs: (definition?.outputs ?? []).map((key) => key),
    nextBlock: null
  };
}

export function createController(functionName: ControllerFunctionName, uuid?: string, alias?: string, apiJson?: ApiJson): ApiController {
  const definition = getControllerDefinition(functionName);
  const controllerUuid = uuid || `${functionName.replace(/_controller$/, '')}_${randomToken()}`;

  return {
    uuid: controllerUuid,
    alias: alias || definition?.title,
    functionName,
    type: 'controller',
    inputs: apiJson && isFragmentApiJson(apiJson)
      ? neutralizeRequestTemplates(cloneValue(definition?.defaultInputs() ?? {}))
      : cloneValue(definition?.defaultInputs() ?? {}),
    nodes: functionName === 'for_each_controller'
      ? [{ uuid: `${controllerUuid}_done`, alias: '完成', value: 'done', nextBlock: null },
         { uuid: `${controllerUuid}_error`, alias: '失败', value: 'error', nextBlock: null }]
      : functionName === 'if_controller'
      ? [
          {
            uuid: `${controllerUuid}_true`,
            alias: 'True',
            value: true,
            nextBlock: null
          },
          {
            uuid: `${controllerUuid}_false`,
            alias: 'False',
            value: false,
            nextBlock: null
          }
        ]
      : [
          {
            uuid: `${controllerUuid}_case`,
            alias: 'Case',
            value: 'published',
            nextBlock: null
          },
          {
            uuid: `${controllerUuid}_default`,
            alias: 'Default',
            type: 'DEFAULT',
            nextBlock: null
          }
        ]
  };
}

export function createEmptyApiJson(): EndpointApiJson {
  return {
    uuid: `api_${randomToken()}`,
    alias: '未命名 API',
    fragment: false,
    method: 'GET',
    request: {
      header: [],
      query: [],
      body: []
    },
    blocks: [createStarterBlock()],
    response: null
  };
}

export function createEmptyFragmentJson(): FragmentApiJson {
  return {
    uuid: `fragment_${randomToken()}`,
    alias: '未命名 Fragment',
    fragment: true,
    params: [],
    blocks: [createStarterBlock()],
    response: {}
  };
}

export function leafCondition(fieldName = 'id', fieldValue: unknown = ''): Condition {
  return {
    group: false,
    fieldName,
    fieldValue,
    conditionType: 'EQ'
  };
}

export function cloneValue<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function randomToken() {
  return Math.random().toString(36).slice(2, 8);
}

function neutralizeRequestTemplates<T>(value: T): T {
  if (Array.isArray(value)) return value.map(neutralizeRequestTemplates) as T;
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    if (typeof record.template === 'string' && /\{\{\s*(?:request\.|header\.|query\.|body\.)/.test(record.template)) {
      return null as T;
    }
    return Object.fromEntries(Object.entries(record).map(([key, item]) => [key, neutralizeRequestTemplates(item)])) as T;
  }
  return value;
}

function controllerNodeLabel(node: { alias?: string; type?: 'DEFAULT'; value?: string | number | boolean }) {
  if (node.alias) return node.alias;
  if (node.type === 'DEFAULT') return 'DEFAULT';
  if (typeof node.value === 'boolean') return node.value ? 'true' : 'false';
  return String(node.value ?? 'case');
}
