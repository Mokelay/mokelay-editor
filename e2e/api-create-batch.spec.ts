import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';
const base = () => ({ uuid: 'batch_create', schemaVersion: 2, module: 'organization', fragment: true, params: ['rows'], transaction: { datasource: 'Lark' }, blocks: [
  { uuid: 'starter', nextBlock: 'insert' },
  { uuid: 'insert', alias: '批量写入关联', functionName: 'create', inputs: { datasource: 'Lark', table: 'items', rows: [{ name: 'First', enabled: false }] }, outputs: ['affected'], nextBlock: null },
], response: { affected: { template: '{{blocks.insert.outputs.affected}}' } } });
test('edits batch rows and templates, saves, reloads and previews exact affected counts', async ({ page }) => {
  const api = base();
  const state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: 'Batch', method: 'FRAGMENT', fragment: true, status: 'draft', apiJson: api }] });
  await page.goto('/#/apis/batch_create?fragment=true');
  await page.locator('[data-block-uuid="insert"]').click();
  await expect(page.getByTestId('create-mode')).toHaveValue('batch');
  await expect(page.getByTestId('create-overrideSystemValue')).toHaveCount(0);
  await page.getByTestId('create-add-row').click();
  await page.getByTestId('create-cell-1-0').fill('Second');
  await page.getByTestId('create-cell-1-1').fill('true');
  await page.getByTestId('create-add-column').click();
  await page.getByTestId('create-column-2').fill('score');
  await page.getByTestId('create-cell-0-2').fill('0');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  const rows = [{ name: 'First', enabled: false, score: 0 }, { name: 'Second', enabled: true, score: null }];
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.blocks[1].inputs.rows).toEqual(rows);
  await page.reload(); await page.locator('[data-block-uuid="insert"]').click();
  await expect(page.getByTestId('create-cell-0-2')).toHaveValue('0');
  await expect(page.getByTestId('create-cell-1-2')).toHaveValue('null');
  const saved = state.apis.get(api.uuid)!.apiJson;
  const result = await page.evaluate(async api => { const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts'); return runDryApiTest(api, createRequestSnapshot(api)); }, saved);
  expect(result).toMatchObject({ ok: true, data: { affected: 2 } });
  await page.getByTestId('create-rows-source').selectOption('template');
  await page.getByTestId('create-rows-template').fill('{{params.rows}}');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.blocks[1].inputs.rows).toEqual({ template: '{{params.rows}}' });
  await page.reload(); await page.locator('[data-block-uuid="insert"]').click();
  await expect(page.getByTestId('create-rows-template')).toHaveValue('{{params.rows}}');
});
test('retains collection processors while editing expressions and rejects invalid batches in preview', async ({ page }) => {
  const api: any = base(); api.params.push('source');
  const processors = [{ processor: 'array_map', param: { fields: { name: { pointer: '/name' }, enabled: { constant: false } } } }];
  api.blocks[1].inputs.rows = { template: '{{params.rows}}', processors };
  const state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: 'Batch', method: 'FRAGMENT', fragment: true, status: 'draft', apiJson: api }] });
  await page.goto('/#/apis/batch_create?fragment=true'); await page.locator('[data-block-uuid="insert"]').click();
  await page.getByTestId('create-rows-template').fill('{{params.source}}');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.blocks[1].inputs.rows).toEqual({ template: '{{params.source}}', processors });
  await page.reload(); await page.locator('[data-block-uuid="insert"]').click();
  await expect(page.getByTestId('create-rows-template')).toHaveValue('{{params.source}}');
  const results = await page.evaluate(async api => {
    const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts');
    const output = [];
    for (const patch of [{ rows: [] }, { rows: [{ a: 1 }, { b: 1 }] }, { rows: [{ a: 1 }], idField: 'id' }]) {
      const invalid = structuredClone(api); invalid.blocks[1].inputs = { datasource: 'Lark', table: 'items', ...patch };
      output.push(await runDryApiTest(invalid, createRequestSnapshot(invalid)));
    }
    return output;
  }, api);
  for (const result of results) expect(result.ok).toBe(false);
});
