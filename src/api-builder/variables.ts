import {
  declarationKey,
  isFragmentApiJson,
  isControllerBlock,
  isStarterBlock,
  isStandardBlock,
  supportedOutputKeys
} from '@/api-builder/registry';
import type { ApiJson, ApiStandardBlock, ApiController, VariableOption } from '@/api-builder/types';

export function buildVariableOptions(apiJson: ApiJson, beforeBlockUuid?: string): VariableOption[] {
  const options: VariableOption[] = [];

  if (isFragmentApiJson(apiJson)) {
    for (const declaration of apiJson.params ?? []) {
      const key = declarationKey(declaration);
      options.push({
        id: `params-${key}`,
        label: `Fragment 参数 ${key}`,
        path: `params.${key}`,
        source: 'params'
      });
    }
  } else {
    for (const location of ['header', 'query', 'body'] as const) {
      for (const declaration of apiJson.request?.[location] ?? []) {
        const key = declarationKey(declaration);
        options.push({
          id: `request-${location}-${key}`,
          label: `请求 ${location}.${key}`,
          path: `request.${location}.${key}`,
          source: 'request'
        });
      }
    }
  }

  for (const block of orderedReachableBlocks(apiJson)) {
    if (beforeBlockUuid && block.uuid === beforeBlockUuid) {
      break;
    }

    const outputKeys = isStandardBlock(block) && block.outputs?.length
      ? block.outputs.map(declarationKey)
      : supportedOutputKeys(block.functionName);

    for (const output of outputKeys) {
      options.push({
        id: `block-${block.uuid}-${output}`,
        label: `${block.alias || block.uuid}.${output}`,
        path: `blocks['${block.uuid}'].outputs.${output}`,
        source: 'block'
      });

      if (output === 'data') {
        options.push({
          id: `block-${block.uuid}-${output}-field`,
          label: `${block.alias || block.uuid}.data.字段`,
          path: `blocks['${block.uuid}'].outputs.data.id`,
          source: 'block'
        });
      }
    }

    if (block.functionName === 'cascadeDelete') {
      const inputs = block.inputs ?? {};
      if (outputKeys.includes('affectedByNode')) {
        for (const nodeId of cascadeNodeIds(inputs)) {
          options.push({
            id: `block-${block.uuid}-affectedByNode-${nodeId}`,
            label: `${block.alias || block.uuid}.affectedByNode.${nodeId}`,
            path: `blocks['${block.uuid}'].outputs.affectedByNode.${nodeId}`,
            source: 'block'
          });
        }
      }
      if (outputKeys.includes('collected')) {
        for (const collectKey of cascadeCollectKeys(inputs)) {
          options.push({
            id: `block-${block.uuid}-collected-${collectKey}`,
            label: `${block.alias || block.uuid}.collected.${collectKey}`,
            path: `blocks['${block.uuid}'].outputs.collected.${collectKey}`,
            source: 'block'
          });
        }
      }
    }
  }

  options.push({
    id: 'system-now',
    label: '系统时间 now',
    path: 'now',
    source: 'system'
  });

  if (apiJson.schemaVersion === 2) {
    for (const path of ['subject.tenantId', 'subject.memberId', 'subject.partition', 'operator.id', 'operator.policy', 'staff.issuer', 'staff.subject', 'staff.sessionId', 'staff.tokenId', 'staff.authTime', 'staff.mfaAt', 'staff.expiresAt', 'staff.scopes', 'service.id', 'service.authentication', 'service.binding', 'service.providers', 'service.provider', 'job.publicId', 'job.kind', 'job.owner', 'job.token', 'job.attempt', 'job.workerRole', 'job.phase', 'requestSource.ip', 'browser.id', 'browser.publicId', 'traceId', 'identity.tenantId', 'identity.memberId', 'identity.memberPublicId', 'identity.accountId', 'error.code', 'error.message', 'iteration.item', 'iteration.index']) {
      options.push({ id: `context-${path}`, label: path, path, source: 'system' });
    }
  }

  return options;
}

export function makeTemplate(path: string) {
  return {
    template: `{{${path}}}`
  };
}

function orderedReachableBlocks(apiJson: ApiJson) {
  const blocks = apiJson.blocks ?? [];
  const starter = blocks.find(isStarterBlock);
  const executableBlocks = blocks.filter(isStandardBlock);
  const blockMap = new Map(blocks.filter((block) => !isStarterBlock(block)).map((block) => [block.uuid, block]));
  const ordered: Array<ApiStandardBlock | ApiController> = [];
  const visited = new Set<string>();

  const visit = (uuid: string | null | undefined) => {
    if (!uuid || visited.has(uuid)) return;
    visited.add(uuid);

    const block = blockMap.get(uuid);
    if (!block) return;

    if (isStandardBlock(block)) {
      ordered.push(block);
      visit(block.nextBlock);
      return;
    }

    if (isControllerBlock(block)) {
      if (block.functionName === 'for_each_controller') ordered.push(block);
      for (const node of block.nodes) {
        visit(node.nextBlock);
      }
    }
  };

  visit(starter?.nextBlock);

  for (const block of executableBlocks) {
    if (!visited.has(block.uuid)) {
      ordered.push(block);
    }
  }

  return ordered;
}

function cascadeNodeIds(inputs: Record<string, unknown>) {
  const nodes = [inputs.root, ...(Array.isArray(inputs.relations) ? inputs.relations : [])];
  return Array.from(new Set(nodes.flatMap((node) => {
    if (!isRecord(node) || typeof node.id !== 'string' || !node.id.trim()) return [];
    return [node.id.trim()];
  })));
}

function cascadeCollectKeys(inputs: Record<string, unknown>) {
  if (!Array.isArray(inputs.collect)) return [];
  return Array.from(new Set(inputs.collect.flatMap((item) => {
    if (!isRecord(item) || typeof item.key !== 'string' || !item.key.trim()) return [];
    return [item.key.trim()];
  })));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
