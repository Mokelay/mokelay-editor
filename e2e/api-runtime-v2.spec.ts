import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';

test('edits and reloads v2 module, transaction and collection contracts', async ({ page }) => {
  const child = { uuid: 'item_fragment', fragment: true, schemaVersion: 2, module: 'tasks', params: ['item'], blocks: [{ uuid: 'starter', nextBlock: null }], response: { value: { template: '{{params.item}}' } } };
  const api = { uuid: 'v2_fragment', alias: 'V2 Fragment', schemaVersion: 2, module: 'tasks', fragment: true, params: [], transaction: { datasource: 'Lark', mode: 'join', rls: true, retries: 2 }, blocks: [
    { uuid: 'starter', nextBlock: 'each' },
    { uuid: 'each', alias: '集合处理', type: 'controller', functionName: 'for_each_controller', inputs: { items: [1, 2], fragmentUuid: 'item_fragment', params: { item: { template: '{{iteration.item}}' } }, maxItems: 10 }, nodes: [{ uuid: 'done', value: 'done', nextBlock: null }] },
  ], response: { results: { template: "{{blocks['each'].outputs.results}}" } } };
  const state = await resetEditor(page, { apis: [
    { uuid: api.uuid, name: 'V2 Fragment', fragment: true, method: 'FRAGMENT', status: 'draft', apiJson: api },
    { uuid: child.uuid, name: 'Item Fragment', fragment: true, method: 'FRAGMENT', status: 'published', apiJson: child },
  ] });
  await page.goto('/#/apis/v2_fragment?fragment=true');
  await expect(page.getByTestId('api-schema-version')).toHaveValue('2');
  await expect(page.getByTestId('fragment-transaction-datasource')).toHaveValue('Lark');
  await page.getByTestId('api-module').fill('calendar');
  await page.getByTestId('fragment-transaction-mode').selectOption('savepoint');
  await page.locator('[data-block-uuid="each"]').click();
  await expect(page.getByTestId('foreach-items')).toHaveValue('[1,2]');
  await page.getByTestId('foreach-maxItems').fill('20');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson).toMatchObject({ schemaVersion: 2, module: 'calendar', transaction: { mode: 'savepoint', rls: true }, blocks: expect.arrayContaining([expect.objectContaining({ uuid: 'each', inputs: expect.objectContaining({ maxItems: 20 }) })]) });
  await page.reload();
  await expect(page.getByTestId('api-module')).toHaveValue('calendar');
  await expect(page.getByTestId('fragment-transaction-mode')).toHaveValue('savepoint');
  await page.locator('[data-block-uuid="each"]').click();
  await expect(page.getByTestId('foreach-maxItems')).toHaveValue('20');
});

test('roundtrips composite upsert inputs without implicit timestamps', async ({ page }) => {
  const api = { uuid: 'v2_upsert', alias: 'Upsert', schemaVersion: 2, module: 'tasks', fragment: true, params: [], transaction: { datasource: 'Lark', rls: true }, blocks: [
    { uuid: 'starter', nextBlock: 'write' },
    { uuid: 'write', functionName: 'upsert', inputs: { datasource: 'Lark', table: 'items', idField: 'id', fields: { id: '1', tenant_id: '1', title: 'title' }, conflictFields: ['tenant_id', 'id'], updateFields: ['title'] }, outputs: ['uuid', 'skipped'], nextBlock: null },
  ], response: { id: { template: '{{blocks.write.outputs.uuid}}' } } };
  const state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: 'Upsert', method: 'FRAGMENT', fragment: true, status: 'draft', apiJson: api }] });
  await page.goto('/#/apis/v2_upsert?fragment=true');
  await page.locator('[data-block-uuid="write"]').click();
  await expect(page.getByTestId('upsert-conflictFields')).toHaveValue('["tenant_id","id"]');
  await page.getByTestId('upsert-conflictAction').fill('doNothing');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.blocks).toMatchObject(expect.arrayContaining([expect.objectContaining({ inputs: expect.objectContaining({ conflictAction: 'doNothing', conflictFields: ['tenant_id', 'id'] }) })]));
  await page.reload();
  await page.locator('[data-block-uuid="write"]').click();
  await expect(page.getByTestId('upsert-conflictAction')).toHaveValue('doNothing');
});

test('dry-run preserves v2 collection results and rejects recursive fragments', async ({ page }) => {
  await resetEditor(page);
  const result = await page.evaluate(async () => {
    // Exercise the same bundled simulator used by the editor, including its shared budget.
    const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts');
    const child = { uuid: 'item', schemaVersion: 2, module: 'tasks', fragment: true, params: ['value'], blocks: [{ uuid: 'starter', nextBlock: null }], response: { value: { template: '{{params.value}}' } } };
    const root = { uuid: 'root', schemaVersion: 2, module: 'tasks', fragment: true, params: [], blocks: [
      { uuid: 'starter', nextBlock: 'loop' },
      { uuid: 'loop', type: 'controller', functionName: 'for_each_controller', inputs: { items: [0, 2], fragmentUuid: 'item', params: { value: { template: '{{iteration.item}}' } }, maxItems: 2 }, nodes: [{ uuid: 'done', value: 'done', nextBlock: null }] },
    ], response: { values: { template: '{{blocks.loop.outputs.results}}' } } };
    const good = await runDryApiTest(root, createRequestSnapshot(root), { resolveFragment: async () => child });
    const cyclic = { ...root, blocks: [{ uuid: 'starter', nextBlock: 'call' }, { uuid: 'call', functionName: 'executeFragment', inputs: { fragmentUuid: 'root', params: {} }, outputs: ['result'], nextBlock: null }], response: { success: true } };
    const bad = await runDryApiTest(cyclic, createRequestSnapshot(cyclic), { resolveFragment: async () => cyclic });
    return { good, bad };
  });
  expect(result.good).toMatchObject({ ok: true, data: { values: [{ value: 0 }, { value: 2 }] } });
  expect(result.bad.ok).toBe(false);
  expect(result.bad.errors.join(' ')).toContain('循环');
});


test('edits and reloads explicit identity creation while preserving ID templates', async ({ page }) => {
  const api = { uuid: 'v2_create_identity', schemaVersion: 2, module: 'organization', fragment: true, params: ['id'], transaction: { datasource: 'Lark', rls: true }, blocks: [
    { uuid: 'starter', nextBlock: 'write' },
    { uuid: 'write', functionName: 'create', inputs: { datasource: 'Lark', table: 'tenant', idField: 'id', fields: { id: { template: '{{params.id}}' }, name: 'Example' } }, outputs: ['uuid'], nextBlock: null },
  ], response: { id: { template: '{{blocks.write.outputs.uuid}}' } } };
  const state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: 'Identity', method: 'FRAGMENT', fragment: true, status: 'draft', apiJson: api }] });
  await page.goto('/#/apis/v2_create_identity?fragment=true');
  await page.locator('[data-block-uuid="write"]').click();
  await expect(page.getByTestId('create-overrideSystemValue')).not.toBeChecked();
  await page.getByTestId('create-overrideSystemValue').check();
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.blocks[1].inputs).toMatchObject({ overrideSystemValue: true, fields: { id: { template: '{{params.id}}' } } });
  await page.reload();
  await page.locator('[data-block-uuid="write"]').click();
  await expect(page.getByTestId('create-overrideSystemValue')).toBeChecked();
  await page.getByTestId('create-overrideSystemValue').uncheck();
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.blocks[1].inputs.overrideSystemValue).toBe(false);
  await page.reload();
  await page.locator('[data-block-uuid="write"]').click();
  await expect(page.getByTestId('create-overrideSystemValue')).not.toBeChecked();
});


test('roundtrips explicit database function write mode without changing argument templates', async ({ page }) => {
  const api = { uuid: 'v2_db_function', schemaVersion: 2, module: 'auth', fragment: true, params: [], transaction: { datasource: 'Lark', rls: true }, blocks: [
    { uuid: 'starter', nextBlock: 'call' },
    { uuid: 'call', functionName: 'callDbFunction', inputs: { datasource: 'Lark', functionName: 'app.reserve', args: [], fields: ['id'] }, outputs: ['data'], nextBlock: null },
  ], response: { id: { template: '{{blocks.call.outputs.data.id}}' } } };
  const state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: 'Function', method: 'FRAGMENT', fragment: true, status: 'draft', apiJson: api }] });
  await page.goto('/#/apis/v2_db_function?fragment=true');
  await page.locator('[data-block-uuid="call"]').click();
  await expect(page.getByTestId('db-function-mode')).toHaveValue('read');
  await page.getByTestId('db-function-mode').selectOption('write');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.blocks[1].inputs).toMatchObject({ mode: 'write', functionName: 'app.reserve', args: [], fields: ['id'] });
  await page.reload();
  await page.locator('[data-block-uuid="call"]').click();
  await expect(page.getByTestId('db-function-mode')).toHaveValue('write');
});
