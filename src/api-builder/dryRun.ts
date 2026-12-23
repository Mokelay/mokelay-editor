import {contentBlockProjection} from './generated/contentBlocks';
import {contentTextProjection} from './generated/contentText';
import { mergeRanges, validateRangeMergeOptions } from './generated/rangeMerge';
import { inspectTree, reindexTree, patchTree, prepareTreeInspection, prepareTreePatch } from './generated/treeInspection';
import {collectionArguments, collectionParamArguments, collectionLimits, type BoundedCollectionProcessor} from './generated/collectionBudget';
import { matchText } from './generated/textMatch';
import { joinStrings } from './generated/arrayJoin';
import { createBatchError } from './generated/createContract';
import { timeAvailability } from './generated/timeAvailability';
import { shiftTimeRange } from './generated/timeRange';
import { expandRecurrence } from './generated/recurrenceEngine';
import { addInteger } from './generated/integerSum';
import { arrayWindow } from './generated/arrayWindow';
import { projectArray } from './generated/arrayProjection';
import { mergeJsonObjects } from './generated/objectComposition';
import { parseCsv } from './generated/csvParser';
import { normalizeDomain } from './generated/domainName';
import { checkTimezone } from './generated/timezoneName';
import { uniqueScalars, uniqueByPointers } from './generated/arrayUnique';
import { arrayHistogram } from './generated/arrayHistogram';
import { calculateSchedule } from './generated/scheduleEngine';
import { checkDirectedGraph } from './generated/graphCheck';
import { checkFiniteNumber, checkJsonNumber, numberCheckMode } from './generated/jsonNumber';
import { createSHA256 } from 'hash-wasm';
import { appendUrlQuery } from './generated/urlQuery';
import { datetimeDifference, datetimeDifferenceOptions } from './generated/datetimeDiff';
import { flattenArray } from './generated/arrayFlatten'
import { sortArray } from './generated/arraySort'
import { sliceText } from './generated/textSlice';
import { evaluatePolicy } from './generated/policyEvaluate';
import { binaryCodec, normalizeContact, normalizeDatetime } from './valueTransforms';
import { canonicalJson, compareValues, normalizeUrlPath } from './valueTransforms';
import {
  declarationKey,
  getResponseForTerminal,
  isControllerBlock,
  isFragmentApiJson,
  isStandardBlock,
  isStarterBlock,
  processorName,
  supportedOutputKeys
} from '@/api-builder/registry';
import { validateApiJson } from '@/api-builder/validation';
import { checkPreviewContract, filterPreviewCollection } from './jsonContract';
import type {
  ApiController,
  ApiJson,
  ApiStandardBlock,
  ControllerNode,
  DryRunBlockLog,
  DryRunResult,
  FragmentResolver,
  ProcessableKey,
  ProcessorConfig,
  RequestLocation,
  RequestSnapshot
} from '@/api-builder/types';

let previewHasher: Awaited<ReturnType<typeof createSHA256>> | undefined;
let previewHasherInitialization: Promise<void> | undefined;

type DryRunContext = {
  iteration?: { item: unknown; index: number };
  identity?: Record<string, unknown>;
  browser?: { id: string; publicId: string };
  staff?: { issuer: string; subject: string; sessionId: string; tokenId: string; authTime: string; mfaAt: string; expiresAt: string; scopes: readonly string[] };
  service?: { id: string; authentication: 'mtls'; binding: string; providers: readonly string[]; provider?: string };
  job?: { publicId: string; kind: string; owner: string; token: string; attempt: number; workerRole?: string; phase?: 'reserve' | 'prepare' | 'commit' };
  operator?: { id: string; policy: string };
  traceId?: string;
  request: RequestSnapshot;
  params: Record<string, unknown>;
  header: Record<string, unknown>;
  query: Record<string, unknown>;
  body: Record<string, unknown>;
  now: string;
  blocks: Record<string, {
    inputs: Record<string, unknown>;
    outputs: Record<string, unknown>;
  }>;
};

const wholeTemplatePattern = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;
const templatePattern = /\{\{\s*([^}]+?)\s*\}\}/g;

export function createRequestSnapshot(apiJson: ApiJson, current?: RequestSnapshot): RequestSnapshot {
  const params: Record<string, unknown> = { ...current?.params };
  if (isFragmentApiJson(apiJson)) {
    for (const declaration of apiJson.params ?? []) {
      const key = declarationKey(declaration);
      if (Object.prototype.hasOwnProperty.call(current?.params ?? {}, key)) params[key]=current!.params[key];
      else if(apiJson.schemaVersion!==2 || typeof declaration==='string') params[key]=defaultValueForKey(key);
    }
  }

  return {
    header: createLocationSnapshot(apiJson, 'header', current),
    query: createLocationSnapshot(apiJson, 'query', current),
    body: createLocationSnapshot(apiJson, 'body', current),
    params
  };
}

export type DryRunOptions = {
  moduleErrors?: Record<string, { message: string; statusCode: number; detailsSchema?: Record<string, unknown> }>;
  resolveFragment?: FragmentResolver;
  identity?: Record<string, unknown>;
  browser?: { id: string; publicId: string };
  staff?: { issuer: string; subject: string; sessionId: string; tokenId: string; authTime: string; mfaAt: string; expiresAt: string; scopes: readonly string[] };
  service?: { id: string; authentication: 'mtls'; binding: string; providers: readonly string[]; provider?: string };
  job?: { publicId: string; kind: string; owner: string; token: string; attempt: number; workerRole?: string; phase?: 'reserve' | 'prepare' | 'commit' };
  operator?: { id: string; policy: string };
  traceId?: string;
  callStack?: string[];
  /** Preview-only transaction ancestry; never a database transaction handle. */
  inTransaction?: boolean;
  budget?: { remaining: number };
};

export async function runDryApiTest(
  apiJson: ApiJson,
  request: RequestSnapshot,
  options: DryRunOptions = {}
): Promise<DryRunResult> {
  // Initialize once, then every bounded digest is synchronous and isolated by init().
  previewHasherInitialization ??= createSHA256().then(hasher => { previewHasher = hasher; }).catch(error => { previewHasherInitialization = undefined; throw error; });
  await previewHasherInitialization;
  const errors: string[] = [];
  const stack = options.callStack ?? [];
  if (isFragmentApiJson(apiJson) && apiJson.transaction?.mode === 'root' && options.inTransaction) errors.push('独立事务 Fragment 不能加入已有父事务。');
  options = { ...options, inTransaction: Boolean(options.inTransaction || isFragmentApiJson(apiJson) && apiJson.transaction) };
  if (stack.includes(apiJson.uuid) || stack.length >= 16) errors.push('Fragment 调用存在循环或超过 16 层。');
  options = { ...options, callStack: [...stack, apiJson.uuid], budget: options.budget ?? { remaining: 10_000 } };
  const issues = validateApiJson(apiJson);
  for (const issue of issues) {
    if (issue.severity === 'error') {
      errors.push(issue.message);
    }
  }

  const normalizedRequest = createRequestSnapshot(apiJson, request);
  const context: DryRunContext = {
    request: normalizedRequest,
    params: normalizedRequest.params,
    header: normalizedRequest.header,
    query: normalizedRequest.query,
    body: normalizedRequest.body,
    now: new Date().toISOString(),
    blocks: {}
  };
  context.identity = options.identity;
  context.browser = options.browser;
  context.service = options.service;
  context.staff = options.staff;
  context.job = options.job;
  context.operator = options.operator;
  context.traceId = options.traceId;
  const logs: DryRunBlockLog[] = [];
  let terminalUuid = 'starter';

  try {
    applyInputProcessors(apiJson, context);
    if (apiJson.inputSchema) checkPreviewContract(isFragmentApiJson(apiJson) ? context.params : { header: context.header, query: context.query, body: context.body }, apiJson.inputSchema);
  } catch (error) {
    errors.push(readErrorMessage(error));
  }

  if (errors.length) {
    for (const block of apiJson.blocks ?? []) {
      if (isStarterBlock(block)) continue;
      logs.push({
        uuid: block.uuid,
        alias: block.alias || block.uuid,
        functionName: block.functionName,
        inputs: block.inputs ?? {},
        outputs: {},
        status: 'skipped',
        message: '前置校验失败，已跳过。'
      });
    }
  } else {
    terminalUuid = await executeDryRunGraph(apiJson, context, logs, errors, options);
  }

  let data: unknown = null;
  if (!errors.length) {
    try {
      const response = getResponseForTerminal(apiJson, terminalUuid);
      data = response == null ? null : resolveTemplates(response, context);
      if (apiJson.resultSchema) checkPreviewContract(data, apiJson.resultSchema);
    } catch (error) {
      errors.push(readErrorMessage(error));
    }
  }

  return {
    ok: errors.length === 0,
    data,
    errors,
    request: normalizedRequest,
    logs,
    apiJson
  };
}

function createLocationSnapshot(apiJson: ApiJson, location: RequestLocation, current?: RequestSnapshot) {
  const snapshot: Record<string, unknown> = { ...current?.[location] };
  if (isFragmentApiJson(apiJson)) return snapshot;
  for (const declaration of apiJson.request?.[location] ?? []) {
    const key = declarationKey(declaration);
    if(Object.prototype.hasOwnProperty.call(current?.[location] ?? {},key))snapshot[key]=current![location][key];
    else if(apiJson.schemaVersion!==2 || typeof declaration==='string')snapshot[key]=defaultValueForKey(key);
  }
  return snapshot;
}

function applyInputProcessors(apiJson: ApiJson, context: DryRunContext) {
  if (isFragmentApiJson(apiJson)) {
    const declared = new Set((apiJson.params ?? []).map(declarationKey));
    for (const key of Object.keys(context.params)) {
      if (!declared.has(key)) {
        throw new Error(`Fragment 未声明参数 params.${key}`);
      }
    }
    for (const declaration of apiJson.params ?? []) {
      const key = declarationKey(declaration);
      const value = context.params[key];
      if (typeof declaration === 'string') {
        if (isEmpty(value)) throw new Error(`请填写 params.${key}`);
        continue;
      }
      context.params[key] = applyProcessors(value, declaration.processors ?? [], `params.${key}`, context);
      if(apiJson.schemaVersion===2 && context.params[key]===undefined)delete context.params[key];
    }
    return;
  }

  for (const location of ['header', 'query', 'body'] as const) {
    for (const declaration of apiJson.request?.[location] ?? []) {
      const key = declarationKey(declaration);
      const value = context.request[location][key];
      if (typeof declaration === 'string') {
        if (isEmpty(value)) {
          throw new Error(`请填写 ${location}.${key}`);
        }
        continue;
      }
      context.request[location][key] = applyProcessors(value, declaration.processors ?? [], `${location}.${key}`, context);
      if(apiJson.schemaVersion===2 && context.request[location][key]===undefined)delete context.request[location][key];
    }
  }
}

async function executeDryRunGraph(
  apiJson: ApiJson,
  context: DryRunContext,
  logs: DryRunBlockLog[],
  errors: string[],
  options: DryRunOptions
) {
  const blocks = apiJson.blocks ?? [];
  const starter = blocks.find(isStarterBlock);
  const blockMap = new Map(blocks.filter((block) => !isStarterBlock(block)).map((block) => [block.uuid, block]));
  const visited = new Set<string>();
  let nextBlock = starter?.nextBlock ?? null;
  let terminalUuid = 'starter';

  while (nextBlock !== null) {
    if (--options.budget!.remaining < 0) {
      errors.push('执行超过节点预算。');
      return terminalUuid;
    }
    if (visited.has(nextBlock)) {
      errors.push(`流程存在循环：${nextBlock}`);
      return terminalUuid;
    }
    visited.add(nextBlock);

    const block = blockMap.get(nextBlock);
    if (!block) {
      errors.push(`流程指向不存在的节点：${nextBlock}`);
      return terminalUuid;
    }

    if (isControllerBlock(block)) {
      const node = await executeDryRunController(block, context, logs, errors, options, apiJson.schemaVersion);
      if (errors.length || !node) return terminalUuid;
      terminalUuid = node.uuid;
      nextBlock = node.nextBlock ?? null;
      continue;
    }

    if (isStandardBlock(block)) {
      nextBlock = await executeDryRunBlock(block, context, logs, errors, options, Boolean(options.inTransaction));
      if (errors.length) return terminalUuid;
      terminalUuid = block.uuid;
    }
  }

  return terminalUuid;
}

async function executeDryRunBlock(
  block: ApiStandardBlock,
  context: DryRunContext,
  logs: DryRunBlockLog[],
  errors: string[],
  options: DryRunOptions,
  inTransaction: boolean
) {
  try {
    const inputs = resolveTemplates(block.inputs ?? {}, context) as Record<string, unknown>;
    const outputs = block.functionName === 'executeFragment'
      ? await executeDryFragment(inputs, options)
      : createMockOutputs(block, inputs, options);
    context.blocks[block.uuid] = { inputs, outputs };
    logs.push({
      uuid: block.uuid,
      alias: block.alias || block.uuid,
      functionName: block.functionName,
      inputs,
      outputs,
      status: 'success',
      message: '已模拟执行。'
    });
  } catch (error) {
    const message = readErrorMessage(error);
    const catchesError = !inTransaction && Object.prototype.hasOwnProperty.call(block, 'errorNextBlock');
    if (!catchesError) {
      errors.push(message);
    }
    context.blocks[block.uuid] = { inputs: block.inputs ?? {}, outputs: {} };
    logs.push({
      uuid: block.uuid,
      alias: block.alias || block.uuid,
      functionName: block.functionName,
      inputs: block.inputs ?? {},
      outputs: {},
      status: 'error',
      message: catchesError
        ? `${message}；已进入${block.errorNextBlock === null ? '错误终点' : `错误分支 ${block.errorNextBlock}`}`
        : message
    });
    return catchesError ? block.errorNextBlock ?? null : null;
  }

  return block.nextBlock ?? null;
}

async function executeDryRunController(
  controller: ApiController,
  context: DryRunContext,
  logs: DryRunBlockLog[],
  errors: string[],
  options: DryRunOptions,
  schemaVersion?: number
) {
  try {
    if (controller.functionName === 'for_each_controller') {
      const items = resolveTemplates(controller.inputs?.items, context);
      const maximum = controller.inputs?.maxItems ?? 100;
      if (!Array.isArray(items) || !Number.isSafeInteger(maximum) || Number(maximum) < 1 || Number(maximum) > 100 || items.length > Number(maximum)) throw new Error('集合迭代数量超过预算。');
      const results: unknown[] = [];
      for (const [index, item] of items.entries()) {
        if (--options.budget!.remaining < 0) throw new Error('执行超过节点预算。');
        const params = resolveTemplates(controller.inputs?.params ?? {}, { ...context, blocks: {}, iteration: { item, index } });
        const output = await executeDryFragment({ fragmentUuid: controller.inputs?.fragmentUuid, params }, options);
        results.push(output.result);
      }
      context.blocks[controller.uuid] = { inputs: { items }, outputs: { results } };
      const node = controller.nodes.find(node => node.value === 'done')!;
      logs.push({ uuid: controller.uuid, alias: controller.alias || controller.uuid, functionName: controller.functionName, inputs: { items }, outputs: { results }, status: 'success', message: `完成 ${results.length} 项模拟调用` });
      return node;
    }
    const inputs = resolveTemplates(controller.inputs ?? {}, context) as Record<string, unknown>;
    if (schemaVersion === 2 && controller.functionName === 'if_controller' && typeof inputs.value !== 'boolean') throw new Error('DSL v2 的 IF 条件必须为 boolean。');
    const node = selectControllerNode(controller, inputs);
    logs.push({
      uuid: controller.uuid,
      alias: controller.alias || controller.uuid,
      functionName: controller.functionName,
      inputs,
      outputs: {},
      status: 'success',
      message: `命中分支：${node.uuid}`
    });
    return node;
  } catch (error) {
    const message = readErrorMessage(error);
    errors.push(message);
    logs.push({
      uuid: controller.uuid,
      alias: controller.alias || controller.uuid,
      functionName: controller.functionName,
      inputs: controller.inputs ?? {},
      outputs: {},
      status: 'error',
      message
    });
    return null;
  }
}

function selectControllerNode(controller: ApiController, inputs: Record<string, unknown>): ControllerNode {
  if (controller.functionName === 'if_controller') {
    const selectedValue = truthyControllerValue(inputs.value);
    const node = controller.nodes.find((item) => item.value === selectedValue);
    if (!node) throw new Error(`IF 控制器缺少 ${selectedValue ? 'true' : 'false'} 分支`);
    return node;
  }

  if (controller.functionName !== 'switch_controller') {
    throw new Error(`不支持的 Controller 类型：${controller.functionName}`);
  }

  const dataType = inputs.dataType;
  if (dataType !== 'string' && dataType !== 'number' && dataType !== 'boolean') {
    throw new Error('Switch 控制器 dataType 必须是 string、number 或 boolean');
  }
  if (typeof inputs.value !== dataType) {
    throw new Error(`Switch 控制器 value 必须是 ${dataType} 类型`);
  }

  const matched = controller.nodes.find((node) => node.type !== 'DEFAULT' && node.value === inputs.value);
  if (matched) return matched;

  const defaultNode = controller.nodes.find((node) => node.type === 'DEFAULT');
  if (!defaultNode) throw new Error('Switch 控制器缺少 DEFAULT 分支');
  return defaultNode;
}

function truthyControllerValue(value: unknown) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value > 0;
  if (typeof value === 'string') return value.length > 0;
  return false;
}

function createMockOutputs(block: ApiStandardBlock, inputs: Record<string, unknown>, options: DryRunOptions) {
  const fields = Array.isArray(inputs.fields)
    ? inputs.fields.filter((field): field is string => typeof field === 'string')
    : ['id', 'name'];
  const row = Object.fromEntries(fields.map((field) => [field, mockFieldValue(field)]));

  if (block.functionName === 'list') {
    return { datas: [row, { ...row, id: 'mock_2' }].slice(0, typeof inputs.limit === 'number' ? inputs.limit : 2) };
  }
  if (block.functionName === 'page') {
    return {
      datas: [row],
      total: 1,
      totalPages: 1,
      page: Number(inputs.page || 1),
      pageSize: Number(inputs.pageSize || 20),
      hasPreviousPage: false,
      hasNextPage: false
    };
  }
  if (block.functionName === 'count') {
    return { total: 1 };
  }
  if (block.functionName === 'read') {
    return { data: row };
  }
  if (block.functionName === 'create' && Object.hasOwn(inputs, 'rows')) {
    const issue = createBatchError(inputs);
    if (issue) throw new Error(issue);
    return { affected: (inputs.rows as unknown[]).length };
  }
  if (block.functionName === 'create' || block.functionName === 'upsert') {
    return { uuid: 'mock_created_id' };
  }
  if (block.functionName === 'update' || block.functionName === 'delete') {
    if (block.functionName === 'update' && inputs.increments !== undefined) throw new Error('原子增量需要真实数据库验证并发、精度及影响行数。');
    return { affected: 1 };
  }
  if (block.functionName === 'randomId') {
    if (inputs.format === 'uuid') return { value: crypto.randomUUID() };
    if (inputs.format === 'token') {
      const bytes = Number(inputs.bytes ?? 32);
      if (!Number.isInteger(bytes) || bytes < 16 || bytes > 128 || !['hex', 'base64url'].includes(String(inputs.encoding ?? 'base64url'))) throw new Error('安全令牌配置无效。');
      const data = crypto.getRandomValues(new Uint8Array(bytes));
      return { value: inputs.encoding === 'hex' ? Array.from(data, byte => byte.toString(16).padStart(2, '0')).join('') : btoa(String.fromCharCode(...data)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') };
    }
    const prefix = typeof inputs.prefix === 'string' ? inputs.prefix : '';
    const length = typeof inputs.length === 'number' && Number.isInteger(inputs.length) ? inputs.length : 6;
    const alphabet = typeof inputs.alphabet === 'string' && inputs.alphabet.length ? inputs.alphabet : 'abcdefghijklmnopqrstuvwxyz0123456789';
    const seed = Array.from({ length }, (_, index) => alphabet[index % alphabet.length]).join('');
    const value = `${prefix}${seed}`;
    return { value: inputs.lowerCase === false ? value : value.toLowerCase() };
  }
  if (block.functionName === 'currentTime') return { value: new Date().toISOString() };
  if (block.functionName === 'assert') {
    if (typeof inputs.condition !== 'boolean') throw new Error('assert 需要布尔条件。');
    const code = String(inputs.code);
    const definition = Object.prototype.hasOwnProperty.call(options.moduleErrors ?? {}, code) ? options.moduleErrors![code] : undefined;
    if (definition) {
      if (inputs.details !== undefined) {
        if (!definition.detailsSchema) throw new Error('模块错误未声明详情契约。');
        checkPreviewContract(inputs.details, definition.detailsSchema);
      }
      if (!inputs.condition) throw new Error(`${code}: ${definition.message}`);
    } else {
      if (!inputs.message) throw new Error('模块错误需要宿主契约，请连接真实服务验证。');
      if (!inputs.condition) throw new Error(String(inputs.message));
    }
    return {};
  }
  if (block.functionName === 'requireTenantContext') {
    return { enterpriseUuid: 'mock_enterprise', appUuid: inputs.appUuid ?? '' };
  }
  if (block.functionName === 'assertUnique') {
    return {};
  }
  if (block.functionName === 'createSchema') {
    const schema = typeof inputs.schema === 'string' ? inputs.schema : 'mock_schema';
    return { schema, created: true, exists: true };
  }
  if (block.functionName === 'cascadeDelete') {
    const root = isRecord(inputs.root) ? inputs.root : {};
    const relations = Array.isArray(inputs.relations) ? inputs.relations.filter(isRecord) : [];
    const nodeIds = [root, ...relations]
      .map((node) => typeof node.id === 'string' ? node.id : '')
      .filter(Boolean);
    const affectedByNode = Object.fromEntries(nodeIds.map((id) => [id, 1]));
    const collected = Object.fromEntries(
      (Array.isArray(inputs.collect) ? inputs.collect : [])
        .filter(isRecord)
        .map((item) => {
          const key = typeof item.key === 'string' ? item.key : '';
          const declarations = Array.isArray(item.fields)
            ? item.fields.filter((field): field is ProcessableKey => typeof field === 'string' || (isRecord(field) && typeof field.key === 'string'))
            : [];
          if (item.mode === 'values') {
            const field = declarations[0];
            return [key, field ? [mockFieldValue(declarationKey(field))] : []];
          }
          const collectedRow = Object.fromEntries(
            declarations.map((field) => {
              const fieldKey = declarationKey(field);
              return [fieldKey, mockFieldValue(fieldKey)];
            })
          );
          return [key, [collectedRow]];
        })
        .filter(([key]) => Boolean(key))
    );
    return {
      affected: root.id ? 1 : 0,
      affectedByNode,
      totalAffected: Object.values(affectedByNode).reduce((total, value) => total + Number(value), 0),
      collected
    };
  }
  if (block.functionName === 'dropSchemas') {
    const schemas = Array.isArray(inputs.schemas)
      ? Array.from(new Set(inputs.schemas.filter((schema): schema is string => typeof schema === 'string')))
      : [];
    return { schemas, dropped: schemas.length };
  }
  if (block.functionName === 'readSession') {
    return {
      value: {
        id: 'mock_user',
        name: 'Mock User',
        email: 'mock@example.com'
      }
    };
  }
  if (block.functionName === 'aggregate') throw new Error('聚合查询需要真实数据库，请使用服务端接口测试。');
  if (['federationCheck', 'federationAuthorize', 'federationVerify', 'verifyTotp', 'treeQuery', 'dnsLookup', 'getObject', 'putObject', 'headObject', 'deleteObject', 'httpRequest', 'callDbFunction', 'secretCrypto', 'readCookies', 'readCookie', 'setCookie'].includes(block.functionName)) throw new Error(`${block.functionName} 需要服务端运行上下文，请使用真实接口测试；本地模拟不会伪造凭据结果。`);
  return {};
}

async function executeDryFragment(inputs: Record<string, unknown>, options: DryRunOptions) {
  if (inputs.writeScope !== undefined) throw new Error('对象写入范围需要宿主授权、可信调用者与真实 RLS 事务，请使用服务端测试。');
  if (inputs.readScope !== undefined) throw new Error('只读对象范围需要宿主授权、可信调用者与真实 RLS 事务，请使用服务端测试。');
  if (inputs.routing !== undefined) throw new Error('预认证租户路由需要服务端授权与真实 RLS 事务，请使用服务端测试。');
  const fragmentUuid = inputs.fragmentUuid;
  if (typeof fragmentUuid !== 'string' || !fragmentUuid.trim()) {
    throw new Error('ExecuteFragment 缺少 fragmentUuid');
  }
  if (!isRecord(inputs.params)) {
    throw new Error('ExecuteFragment params 必须是对象');
  }
  if (!options.resolveFragment) {
    throw new Error(`Dry-run 无法解析 Fragment：${fragmentUuid}`);
  }

  const fragment = await options.resolveFragment(fragmentUuid);
  if (!isFragmentApiJson(fragment)) {
    throw new Error(`${fragmentUuid} 不是 Fragment`);
  }
  const childRequest = createRequestSnapshot(fragment);
  childRequest.params = { ...inputs.params };
  const result = await runDryApiTest(fragment, childRequest, options);
  if (!result.ok) {
    throw new Error(`Fragment ${fragmentUuid} 执行失败：${result.errors.join('；')}`);
  }
  return { result: result.data };
}

function resolveTemplates(value: unknown, context: DryRunContext): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => resolveTemplates(item, context));
  }
  if (isTemplateObject(value)) {
    const wholeMatch = value.template.match(wholeTemplatePattern);
    const first = value.processors?.[0];
    const rendered = wholeMatch
      ? readPath(context, wholeMatch[1].trim(), typeof first === 'object' && first.processor === 'default_value')
      : value.template.replace(templatePattern, (_match, path) => stringifyTemplateValue(readPath(context, String(path).trim())));
    return applyProcessors(rendered, value.processors ?? [], value.template, context);
  }
  if (isRecord(value)) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, resolveTemplates(item, context)]));
  }
  return value;
}

function readPath(context: DryRunContext, path: string, allowMissingLeaf = false): unknown {
  const normalizedPath = path
    .replace(/^request\./, 'request.')
    .replace(/^header\./, 'request.header.')
    .replace(/^query\./, 'request.query.')
    .replace(/^body\./, 'request.body.');

  const segments = tokenizePath(normalizedPath);
  let cursor: unknown = context;

  for (const [index, segment] of segments.entries()) {
    if (['__proto__', 'prototype', 'constructor'].includes(segment)) throw new Error('模板不能访问原型属性。');
    if (Array.isArray(cursor) && segment === 'length') {
      cursor = cursor.length;
      continue;
    }
    if (isRecord(cursor) && Object.prototype.hasOwnProperty.call(cursor, segment)) {
      cursor = cursor[segment];
      continue;
    }
    if (Array.isArray(cursor) && /^\d+$/.test(segment)) {
      cursor = cursor[Number(segment)];
      continue;
    }
    if (allowMissingLeaf && isRecord(cursor) && index === segments.length - 1) return undefined;
    throw new Error(`变量不存在：${path}`);
  }

  return cursor;
}

function tokenizePath(path: string) {
  const segments: string[] = [];
  let cursor = '';
  for (let index = 0; index < path.length; index += 1) {
    const char = path[index];
    if (char === '.') {
      if (cursor) segments.push(cursor);
      cursor = '';
      continue;
    }
    if (char === '[') {
      if (cursor) segments.push(cursor);
      cursor = '';
      const end = path.indexOf(']', index);
      if (end === -1) {
        throw new Error(`变量路径无效：${path}`);
      }
      const raw = path.slice(index + 1, end).trim();
      segments.push(raw.replace(/^['"]|['"]$/g, ''));
      index = end;
      continue;
    }
    cursor += char;
  }
  if (cursor) segments.push(cursor);
  return segments;
}

function applyProcessors(value: unknown, processors: ProcessorConfig[], label: string, context: DryRunContext) {
  let current = value;
  for (const processor of processors) {
    const name = processorName(processor);
    if (['range_merge','tree_inspect','tree_reindex','tree_patch'].includes(name)) {
      const raw = collectionParamArguments(typeof processor === 'string' ? undefined : processor.param);
      if (raw.length > 1 || name !== 'range_merge' && raw.length !== 1) throw new Error('需要单个静态配置。');
      if (name === 'range_merge') {
        const budget = validateRangeMergeOptions(raw[0],true,collectionLimits.hardItems).maxRanges;
        current = mergeRanges(current,readProcessorParam(processor,context)[0],budget);
      } else if (name === 'tree_inspect' || name === 'tree_reindex') {
        prepareTreeInspection(raw[0],collectionLimits.hardItems);
        current = (name === 'tree_reindex' ? reindexTree : inspectTree)(current,readProcessorParam(processor,context)[0],collectionLimits.hardItems);
      } else {
        prepareTreePatch(raw[0],collectionLimits.hardItems);
        current = patchTree(current,readProcessorParam(processor,context)[0],collectionLimits.hardItems);
      }
      continue;
    }
    if (name === 'datetime_diff') {
      const params=readProcessorParam(processor,context);if(params.length!==1)throw new Error('处理器配置无效');
      const options=datetimeDifferenceOptions(params[0]);current=datetimeDifference(current,options.from,options.unit);continue;
    }
    if (name === 'url_query') {
      const params=readProcessorParam(processor,context), options=params[0];
      if(params.length!==1||!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).length!==1||!Object.prototype.hasOwnProperty.call(options,'query'))throw new Error('处理器配置无效');
      current=appendUrlQuery(current,(options as {query:unknown}).query); continue;
    }
    if (['domain_normalize','timezone_check'].includes(name)) { if(readProcessorParam(processor,context).length)throw new Error('处理器不接受参数'); current=name==='domain_normalize'?normalizeDomain(current):checkTimezone(current); continue; }
    const boundedCollection = (kind: BoundedCollectionProcessor) => {
      const node = collectionArguments(kind, collectionParamArguments(typeof processor === 'string' ? undefined : processor.param), collectionLimits.hardItems, true);
      return collectionArguments(kind, readProcessorParam(processor, context), node.maxItems);
    };
    if (name === 'array_unique') { const bounded=boundedCollection(name); current=bounded.argument===undefined?uniqueScalars(current,bounded.maxItems):uniqueByPointers(current,bounded.argument,bounded.maxItems); continue; }
    if (name === 'content_block_projection') { current=contentBlockProjection(current,readProcessorParam(processor,context)); continue; }
    if (name === 'content_text_projection') { current=contentTextProjection(current,readProcessorParam(processor,context)); continue; }
    if (name === 'crdt_reset'||name==='crdt_diff'||name==='crdt_merge') throw new Error('协作增量处理需要受限 Yjs 服务端计算环境，请使用服务端测试。');
    if (name === 'time_availability') { if (readProcessorParam(processor, context).length) throw new Error('处理器不接受参数'); current = timeAvailability(current); continue; }
    if (name === 'array_histogram') { if (readProcessorParam(processor, context).length) throw new Error('处理器不接受参数'); current = arrayHistogram(current); continue; }
    if (name === 'schedule_calculate') { if (readProcessorParam(processor, context).length) throw new Error('处理器不接受参数'); current = calculateSchedule(current); continue; }
    if (name === 'graph_check') { if (readProcessorParam(processor, context).length) throw new Error('处理器不接受参数'); current = checkDirectedGraph(current); continue; }
    if (name === 'array_flatten') { const bounded=boundedCollection(name); current=flattenArray(current,bounded.maxItems); continue; }
    if (name === 'array_slice') { current=arrayWindow(current,readProcessorParam(processor,context)); continue; }
    if (name === 'text_match' || name === 'array_join') {
      const params = readProcessorParam(processor, context);
      if (name === 'text_match' ? params.length !== 1 : params.length > 1) throw new Error('文本处理器参数数量无效。');
      current = name === 'text_match' ? matchText(current, params[0]) : joinStrings(current, params[0]); continue;
    }
    if (name === 'object_merge') { current=mergeJsonObjects(current); continue; }
    if (name === 'array_sort') { const bounded=boundedCollection(name); current=sortArray(current,bounded.argument,bounded.maxItems); continue; }
    if (name === 'string_slice') { const params=readProcessorParam(processor,context); if(params.length<1||params.length>2)throw new Error('截取参数无效'); current=sliceText(current,params[0],params[1]); continue; }
    if (name === 'policy_evaluate') { current = evaluatePolicy(current, readProcessorParam(processor, context)[0]); continue; }
    if (name === 'canonical_json') current = canonicalJson(current);
    else if (name === 'csv_parse') {
      const params = readProcessorParam(processor, context);
      if (params.length !== 1) throw new Error('CSV 需要一个资源预算配置。');
      current = parseCsv(current, params[0]);
    }
    else if (name === 'json_parse') {
      if (typeof current !== 'string' || new TextEncoder().encode(current).length > 2 * 1024 * 1024) throw new Error('需要预算内 JSON 文本。');
      current = JSON.parse(current); canonicalJson(current);
    } else if (name === 'compare') current = compareValues(current, readProcessorParam(processor, context)[0]);
    else if (name === 'contact_normalize') current = normalizeContact(current);
    else if (name === 'binary_codec') current = binaryCodec(current, readProcessorParam(processor, context)[0]);
    else if (name === 'url_path') current = normalizeUrlPath(current, readProcessorParam(processor, context)[0]);
    else if (name === 'array_map') {
      const bounded=boundedCollection(name);
      checkPreviewContract(current, { type: 'array', maxItems: bounded.maxItems });
      current = projectArray(current, bounded.argument, bounded.maxItems);
    } else if (name === 'array_filter') {
      const bounded=boundedCollection(name), schema=bounded.argument;
      if (!isRecord(schema)) throw new Error('array_filter 需要 JSON Schema。');
      checkPreviewContract(current, { type: 'array', maxItems: bounded.maxItems });
      current = filterPreviewCollection(current, schema, bounded.maxItems);
    } else if (name === 'schema_check') {
      const schema = readProcessorParam(processor, context)[0];
      if (!isRecord(schema)) throw new Error('schema_check 需要 JSON Schema。');
      current = checkPreviewContract(current, schema);
    } else if (name === 'digest') {
      const params = readProcessorParam(processor, context), encoding = params[0] ?? 'hex';
      if (params.length > 1 || !['hex', 'base64url'].includes(String(encoding))) throw new Error('digest 编码必须是 hex 或 base64url。');
      if (typeof current === 'string' ? new TextEncoder().encode(current).length > 1024 * 1024 : !(current instanceof Uint8Array) || current.byteLength > 1024 * 1024) throw new Error('digest 必须为不超过 1MiB 的 UTF-8 字符串或字节。');
      const hasher = previewHasher!.init().update(current as string | Uint8Array);
      current = encoding === 'hex' ? hasher.digest('hex') : btoa(String.fromCharCode(...hasher.digest('binary'))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    } else if (name === 'time_range') {
      const args = readProcessorParam(processor, context);
      if (args.length !== 1) throw new Error('time_range 需要一个参数。');
      current = shiftTimeRange(current, args[0]);
    } else if (name === 'recurrence_expand') {
      const args = readProcessorParam(processor, context);
      if (args.length !== 1) throw new Error('recurrence_expand 需要一个参数。');
      current = expandRecurrence(current, args[0]);
    } else if (name === 'datetime_normalize') {
      const args = readProcessorParam(processor, context);
      if (args.length > 1) throw new Error('datetime_normalize 最多接受一个参数。');
      current = normalizeDatetime(current, args[0]);
    } else if (name === 'trim' && typeof current === 'string') {
      current = current.trim();
    } else if (name === 'is_not_null') {
      if (isEmpty(current)) throw new Error(`请填写 ${label}`);
    } else if (name === 'is_null') {
      if (!isEmpty(current)) throw new Error(`${label} 必须为空`);
    } else if (name === 'not_null') {
      current = current !== undefined && current !== null;
    } else if (name === 'email_check') {
      if (typeof current !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(current)) {
        throw new Error(`${label} 需要是邮箱格式`);
      }
    } else if (name === 'default_value') {
      const params = readProcessorParam(processor, context);
      if (params.length < 1 || params.length > 2 || (params.length === 2 && params[1] !== 'missing')) throw new Error('默认值参数无效。');
      if (params[1] === 'missing' ? current === undefined : isEmpty(current)) current = params[0];
    } else if (name === 'equals') {
      current = sameJsonValue(current, readProcessorParam(processor, context)[0]);
    } else if (name === 'integer_add') {
      const args = readProcessorParam(processor, context);
      if (args.length !== 1) throw new Error('integer_add 需要一个参数。');
      current = addInteger(current, args[0]);
    } else if (name === 'decimal_fixed') {
      const [scale] = readProcessorParam(processor, context);
      const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(String(current));
      const fraction = (match?.[3] ?? '').replace(/0+$/, '');
      if ((typeof current !== 'string' && typeof current !== 'number') || !match || typeof scale !== 'number' || !Number.isInteger(scale) || scale < 0 || scale > 100
        || fraction.length > scale) throw new Error(`${label} 定点小数格式无效`);
      const whole = match[2].replace(/^0+(?=\d)/, '');
      const sign = match[1] === '-' && (whole !== '0' || fraction) ? '-' : '';
      current = sign + whole + (scale ? '.' + fraction.padEnd(scale, '0') : '');
    } else if (name === 'number_check') {
      const mode = numberCheckMode(readProcessorParam(processor, context));
      current = mode === 'json-safe' ? checkJsonNumber(current) : checkFiniteNumber(current);
    } else if (name === 'min') {
      const limit = Number(readProcessorParam(processor, context)[0]);
      if ((typeof current === 'string' || Array.isArray(current)) && current.length < limit) {
        throw new Error(`${label} 长度不能小于 ${limit}`);
      }
    } else if (name === 'max') {
      const limit = Number(readProcessorParam(processor, context)[0]);
      if ((typeof current === 'string' || Array.isArray(current)) && current.length > limit) {
        throw new Error(`${label} 长度不能大于 ${limit}`);
      }
    } else if (name === 'eq') {
      const expected = readProcessorParam(processor, context)[0];
      if (!sameJsonValue(current, expected)) {
        throw new Error(`${label} 必须等于 ${JSON.stringify(expected)}`);
      }
    } else if (name === 'regex') {
      const params = readProcessorParam(processor, context), pattern = params[0];
      if (typeof pattern !== 'string' || !pattern || params.length > 2 || (params.length === 2 && params[1] !== 'test')) throw new Error('正则参数无效');
      const delimiter = pattern.startsWith('/') ? pattern.lastIndexOf('/') : -1;
      const regex = delimiter > 0 ? new RegExp(pattern.slice(1, delimiter), pattern.slice(delimiter + 1)) : new RegExp(pattern);
      const matches = typeof current === 'string' && regex.test(current);
      if (params[1] === 'test') current = matches;
      else if (!matches) throw new Error(`${label} 不符合正则规则`);
    } else if (name === 'hash_make' || name === 'hash_check') {
      throw new Error('密码计算需要真实服务验证；本地预览不模拟验证成功。');
    }
  }
  return current;
}

function sameJsonValue(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (Array.isArray(left) && Array.isArray(right)) {
    return left.length === right.length && left.every((value, index) => sameJsonValue(value, right[index]));
  }
  if (!isRecord(left) || !isRecord(right)) return false;
  return Object.keys(left).length === Object.keys(right).length &&
    Object.keys(left).every(key => Object.prototype.hasOwnProperty.call(right, key) && sameJsonValue(left[key], right[key]));
}

function readProcessorParam(processor: ProcessorConfig, context: DryRunContext) {
  if (typeof processor === 'string' || processor.param === undefined) return [];
  const param = resolveTemplates(processor.param, context);
  return Array.isArray(param) ? param : [param];
}

function defaultValueForKey(key: string) {
  const lowerKey = key.toLowerCase();
  if (lowerKey.includes('email')) return 'mock@example.com';
  if (lowerKey.includes('password')) return 'password123';
  if (lowerKey.includes('pageSize'.toLowerCase())) return '20';
  if (lowerKey === 'page') return '1';
  if (lowerKey.endsWith('id') || lowerKey.includes('uuid')) return 'mock_id';
  if (lowerKey.includes('blocks')) return [];
  return `mock_${key}`;
}

function mockFieldValue(field: string) {
  const lowerField = field.toLowerCase();
  if (lowerField === 'id' || lowerField === 'row_version') return '1';
  if (lowerField.includes('email')) return 'mock@example.com';
  if (lowerField.includes('created') || lowerField.includes('updated')) return new Date().toISOString();
  if (lowerField.endsWith('id') || lowerField === 'uuid') return 'mock_id';
  if (lowerField.includes('blocks')) return [];
  if (lowerField.includes('total')) return 1;
  return `mock_${field}`;
}

function stringifyTemplateValue(value: unknown) {
  if (value === undefined || value === null) return '';
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}

function isTemplateObject(value: unknown): value is { template: string; processors?: ProcessorConfig[] } {
  return isRecord(value) && typeof value.template === 'string';
}

function isEmpty(value: unknown) {
  return value === undefined || value === null || value === '';
}

function readErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : '测试执行失败';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
