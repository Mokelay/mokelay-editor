import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { resetEditor } from './helpers/editor';
const directory = resolve('../mokelay-server/server/assets/lark/apis/fragment');
const read = (name: string) => JSON.parse(readFileSync(resolve(directory, name + '.json'), 'utf8'));
function closure(name: string, apis = new Map<string, any>()) {
  if (apis.has(name)) return apis; const api = read(name); apis.set(name, api);
  for (const block of api.blocks) if (block.inputs?.fragmentUuid) closure(block.inputs.fragmentUuid, apis);
  return apis;
}
test('actual delivery retry graph preserves service checks and attempt budget through edit, reload and preview', async ({ page }) => {
  const original = read('auth__delivery_retry'), definitions = closure(original.uuid);
  const state = await resetEditor(page, { apis: [...definitions.values()].map(api => ({ uuid: api.uuid, name: api.uuid, method: 'FRAGMENT', fragment: true, status: 'draft' as const, apiJson: api })) });
  await page.goto('/#/apis/auth__delivery_retry?fragment=true');
  await page.getByTestId('api-flow-node-picker').selectOption('budget'); await page.locator('[data-block-uuid="budget"]').click();
  const edited = structuredClone(original.blocks.find((node: any) => node.uuid === 'budget').inputs.condition);
  edited.processors[0].param.value = 4;
  await page.getByTestId('assert-condition').fill(JSON.stringify(edited)); await page.getByTestId('assert-condition').press('Tab');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(original.uuid)?.apiJson.blocks.find((node: any) => node.uuid === 'budget')?.inputs.condition).toEqual(edited);
  const expected = structuredClone(original); expected.blocks.find((node: any) => node.uuid === 'budget').inputs.condition = edited;
  expect(state.apis.get(original.uuid)?.apiJson).toMatchObject(expected);
  await page.reload(); await page.getByTestId('api-flow-node-picker').selectOption('budget'); await page.locator('[data-block-uuid="budget"]').click();
  await expect(page.getByTestId('assert-condition')).toHaveValue(JSON.stringify(edited));
  const preview = await page.evaluate(async configs => {
    const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts');
    const api = configs.find(api => api.uuid === 'auth__delivery_provider_allowed');
    const options = { resolveFragment: async (uuid: string) => configs.find(api => api.uuid === uuid),
      service: { id: 'delivery-test', authentication: 'mtls', binding: 'auth.delivery.retry', providers: ['controlled-test'] },
      moduleErrors: { DELIVERY_NOT_VISIBLE: { statusCode: 404, message: 'Not visible' } } };
    return { allowed: await runDryApiTest(api, createRequestSnapshot(api, { params: { provider: 'controlled-test' } }), options),
      denied: await runDryApiTest(api, createRequestSnapshot(api, { params: { provider: 'other' } }), options) };
  }, [...definitions.values()]);
  expect(preview.allowed).toMatchObject({ ok: true, data: { allowed: true } });
  expect(preview.denied).toMatchObject({ ok: false });
});
