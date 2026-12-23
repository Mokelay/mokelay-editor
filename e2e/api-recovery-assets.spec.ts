import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { resetEditor } from './helpers/editor';

const directory = resolve('../mokelay-server/server/assets/lark/apis/fragment');
const read = (name: string) => JSON.parse(readFileSync(resolve(directory, name + '.json'), 'utf8'));
function closure(name: string, apis = new Map<string, any>()) {
  if (apis.has(name)) return apis;
  const api = read(name); apis.set(name, api);
  for (const block of api.blocks) {
    if (block.inputs?.fragmentUuid) closure(block.inputs.fragmentUuid, apis);
    if (block.inputs?.routing?.fragmentUuid) closure(block.inputs.routing.fragmentUuid, apis);
  }
  return apis;
}

test('actual recovery case Worker graph and staff scope preserve contracts through edit, save, reload and preview', async ({ page }) => {
  const original = read('auth__recovery_case_commit'), definitions = closure(original.uuid);
  definitions.set('auth__review_scope', read('auth__review_scope'));
  const state = await resetEditor(page, { apis: [...definitions.values()].map(api => ({ uuid: api.uuid, name: api.uuid, method: 'FRAGMENT', fragment: true, status: 'draft' as const, apiJson: api })) });
  await page.goto('/#/apis/auth__recovery_case_commit?fragment=true');
  await page.getByTestId('api-flow-node-picker').selectOption('case_ref');
  await page.locator('[data-block-uuid="case_ref"]').click();
  const condition = { template: '{{params.prepared.case_ref}}', processors: ['not_null', { processor: 'compare', param: { operator: 'eq', value: true } }] };
  await page.getByTestId('assert-condition').fill(JSON.stringify(condition));
  await page.getByTestId('assert-condition').press('Tab');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  const expected = structuredClone(original); expected.blocks.find((node: any) => node.uuid === 'case_ref').inputs.condition = condition;
  await expect.poll(() => state.apis.get(original.uuid)?.apiJson).toMatchObject(expected);
  await page.reload(); await page.getByTestId('api-flow-node-picker').selectOption('case_ref');
  await page.locator('[data-block-uuid="case_ref"]').click();
  await expect(page.getByTestId('assert-condition')).toHaveValue(JSON.stringify(condition));
  const preview = await page.evaluate(async api => {
    const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts');
    const options = { moduleErrors: { SUPPORT_ACCESS_DENIED: { statusCode: 403, message: 'Denied' } } };
    return { allowed: await runDryApiTest(api, createRequestSnapshot(api, { params: { matches: ['support.auth.recovery.review'] } }), options),
      denied: await runDryApiTest(api, createRequestSnapshot(api, { params: { matches: [] } }), options) };
  }, definitions.get('auth__review_scope'));
  expect(preview.allowed).toMatchObject({ ok: true, data: { allowed: true } });
  expect(preview.denied).toMatchObject({ ok: false });
});
