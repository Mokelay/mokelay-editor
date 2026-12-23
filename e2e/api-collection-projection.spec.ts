import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';

test('read ordering and collection contracts survive visual editing and reload', async ({ page }) => {
  const api = { uuid: 'collection-editor', schemaVersion: 2, module: 'auth', fragment: true,
    params: [{ key: 'rows', processors: [{ processor: 'array_map', param: '/agreement' }, { processor: 'array_filter', param: { type: 'object', properties: { code: { type: 'string' } }, required: ['code'] } }] }],
    transaction: { datasource: 'Lark' }, blocks: [{ uuid: 'starter', nextBlock: 'read' },
      { uuid: 'read', functionName: 'read', inputs: { datasource: 'Lark', table: 'items', fields: ['id'], orderBy: [{ fieldName: 'published_at', direction: 'DESC' }] }, outputs: ['data'], nextBlock: null }],
    response: { rows: { template: '{{params.rows}}' } } };
  const state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: 'Collection', fragment: true, method: 'FRAGMENT', status: 'draft', apiJson: api }] });
  await page.goto('/#/apis/collection-editor?fragment=true');
  await page.locator('[data-block-uuid="read"]').click();
  await page.getByTestId('api-ordering').locator('input').fill('created_at');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.blocks[1].inputs.orderBy).toEqual([{ fieldName: 'created_at', direction: 'DESC' }]);
  await page.reload();
  await page.locator('[data-block-uuid="read"]').click();
  await expect(page.getByTestId('api-ordering').locator('input')).toHaveValue('created_at');
  expect(state.apis.get(api.uuid)?.apiJson.params[0].processors).toEqual(api.params[0].processors);
});

test('collection preview matches server projection and missing-only defaults', async ({ page }) => {
  await resetEditor(page);
  const results = await page.evaluate(async () => {
    const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts');
    const api = { uuid: 'collection-preview', schemaVersion: 2, module: 'auth', fragment: true,
      params: [{ key: 'rows', processors: [{ processor: 'array_map', param: '/value' }, { processor: 'array_filter', param: { type: ['boolean', 'number'] } }] },
        { key: 'optional', processors: [{ processor: 'default_value', param: ['fallback', 'missing'] }] }],
      blocks: [{ uuid: 'starter', nextBlock: null }], response: { rows: { template: '{{params.rows}}' }, optional: { template: '{{params.optional}}' } } };
    return await Promise.all([null, '', false, 0].map(async optional => runDryApiTest(api, createRequestSnapshot(api,
      { params: { rows: [{ value: null }, { value: false }, { value: 0 }, { value: '0' }], optional }, header: {}, query: {}, body: {} }))));
  });
  expect(results.every(result => result.ok), JSON.stringify(results)).toBe(true);
  expect(results.map(result => result.data)).toEqual([null, '', false, 0].map(optional => ({ rows: [false, 0], optional })));
});

test('collection length survives save and reload and exposes no prototype in preview', async ({ page }) => {
  const api = { uuid: 'array-length', schemaVersion: 2, module: 'auth', fragment: true, params: ['rows'], blocks: [{ uuid: 'starter', nextBlock: null }], response: { count: { template: '{{params.rows.length}}' } } };
  const state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: '集合数量', fragment: true, method: 'FRAGMENT', status: 'draft', apiJson: api }] });
  await page.goto('/#/apis/array-length?fragment=true');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.response).toEqual(api.response);
  await page.reload();
  const results = await page.evaluate(async api => {
    const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts');
    const request = createRequestSnapshot(api, { params: { rows: [1, 2, 3] }, header: {}, query: {}, body: {} });
    return await Promise.all(['length', 'map', 'constructor', '__proto__'].map(property => runDryApiTest({ ...api, response: { count: { template: '{{params.rows.' + property + '}}' } } }, request)));
  }, api);
  expect(results[0]).toMatchObject({ ok: true, data: { count: 3 } });
  expect(results.slice(1).every(result => !result.ok)).toBe(true);
});

test('object projections visually configure, roundtrip and share bounded runtime behavior', async ({ page }) => {
  const api = { uuid: 'object-projection', schemaVersion: 2, module: 'organization', fragment: true,
    params: [{ key: 'rows', processors: [{ processor: 'array_map', param: '/id' }] }],
    blocks: [{ uuid: 'starter', nextBlock: null }], response: { rows: { template: '{{params.rows}}' } } };
  const state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: '范围选择器投影', fragment: true, method: 'FRAGMENT', status: 'draft', apiJson: api }] });
  await page.goto('/#/apis/object-projection?fragment=true'); await page.getByRole('button', { name: 'Params', exact: true }).click();
  await page.getByTestId('projection-mode').selectOption('fields');
  const first = page.getByTestId('projection-field-0');
  await first.locator('input').nth(0).fill('id'); await first.locator('input').nth(0).press('Tab');
  await first.locator('input').nth(1).fill('/public_id'); await first.locator('input').nth(1).press('Tab');
  await page.getByTestId('projection-add').click(); const second = page.getByTestId('projection-field-1');
  await second.locator('input').nth(0).fill('include_descendants'); await second.locator('input').nth(0).press('Tab');
  await second.locator('select').selectOption('constant'); await second.locator('input').nth(1).fill('false'); await second.locator('input').nth(1).press('Tab');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.params[0].processors[0].param).toEqual({ fields: { id: { pointer: '/public_id' }, include_descendants: { constant: false } } });
  await page.reload(); await page.getByRole('button', { name: 'Params', exact: true }).click();
  await expect(page.getByTestId('projection-field-1').locator('input').nth(1)).toHaveValue('false');
  const results = await page.evaluate(async saved => {
    const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts');
    const run = (definition: any, rows: unknown[]) => runDryApiTest(definition, createRequestSnapshot(definition, { params: { rows } }));
    const invalid = structuredClone(saved); invalid.params[0].processors[0].param = { fields: { x: { pointer: '/x', constant: 0 } } };
    const amplified = structuredClone(saved); amplified.params[0].processors[0].param = { fields: Object.fromEntries(Array.from({ length: 64 }, (_, i) => ['k' + i, { pointer: '/text' }])) };
    return Promise.all([run(saved, [{ public_id: '9007199254740993' }]), run(saved, [{}]), run(invalid, []), run(amplified, [{ text: '汉'.repeat(12000) }])]);
  }, state.apis.get(api.uuid)!.apiJson);
  expect(results[0]).toMatchObject({ ok: true, data: { rows: [{ id: '9007199254740993', include_descendants: false }] } });
  expect(results.slice(1).map(result => result.ok)).toEqual([false, false, false]);
});
