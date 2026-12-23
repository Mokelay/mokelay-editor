import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { resetEditor } from './helpers/editor';

const read = (uuid: string) => JSON.parse(readFileSync(resolve('../mokelay-server/server/assets/lark/apis/fragment', uuid + '.json'), 'utf8'));
function closure(uuid: string, result = new Map<string, any>()) {
  if (result.has(uuid)) return result;
  const api = read(uuid); result.set(uuid, api);
  for (const block of api.blocks) if (block.inputs?.fragmentUuid) closure(block.inputs.fragmentUuid, result);
  return result;
}

test('actual Messenger handoff retains all owner and epoch dependencies when transaction settings are saved and reloaded', async ({ page }) => {
  const original = read('messenger__offboarding_owner'), definitions = closure(original.uuid);
  const state = await resetEditor(page, { apis: [...definitions.values()].map(api => ({ uuid: api.uuid, name: api.uuid, fragment: true, method: 'FRAGMENT', status: 'draft', apiJson: api })) });
  await page.goto('/#/apis/' + original.uuid + '?fragment=true');
  await page.getByTestId('fragment-transaction-mode').selectOption('savepoint');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  const expected = structuredClone(original); expected.transaction.mode = 'savepoint';
  await expect.poll(() => state.apis.get(original.uuid)?.apiJson).toMatchObject(expected);
  await page.reload();
  await expect(page.getByTestId('fragment-transaction-mode')).toHaveValue('savepoint');
  expect(state.apis.get(original.uuid)?.apiJson.blocks).toEqual(original.blocks);
  expect(definitions.size).toBeGreaterThan(10);
});

test('actual tenant lock ordering compares full int64 identities numerically and removes duplicates', async ({ page }) => {
  await resetEditor(page);
  const results = await page.evaluate(async api => {
    const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts');
    return Promise.all([['10', '2'], ['9007199254740993', '9007199254740992'], ['2', '2']].map(ids =>
      runDryApiTest(api, createRequestSnapshot(api, { params: { ids } }))));
  }, read('messenger__lock_tenants_order'));
  expect(results).toMatchObject([
    { ok: true, data: { tenants: ['2', '10'] } },
    { ok: true, data: { tenants: ['9007199254740992', '9007199254740993'] } },
    { ok: true, data: { tenants: ['2'] } },
  ]);
});
