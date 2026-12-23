import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';

test('object composition config survives visual editing, save/reload and shared-runtime preview', async ({ page }) => {
  const api = { uuid: 'object-merge-preview', schemaVersion: 2, module: 'organization', fragment: true, params: [{ key: 'parts', processors: ['object_merge'] }], blocks: [{ uuid: 'starter', nextBlock: null }], response: { data: { template: '{{params.parts}}' } } };
  const state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: '组合可选响应字段', fragment: true, method: 'FRAGMENT', status: 'draft', apiJson: api }] });
  await page.goto('/#/apis/object-merge-preview?fragment=true');
  await page.getByRole('button', { name: 'Params', exact: true }).click();
  const row = page.getByTestId('fragment-param-key').first().locator('..').locator('..');
  const chip = row.locator('span').filter({ hasText: '组合对象字段' });
  await expect(chip).toHaveCount(1);
  await chip.getByRole('button', { name: '×', exact: true }).click();
  await row.locator('select').selectOption('object_merge');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.params).toEqual(api.params);
  await page.reload();
  const results = await page.evaluate(async saved => {
    const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts');
    const { validateApiJson } = await import('/src/api-builder/validation.ts');
    return {
      previews: await Promise.all([[{ id: 'item' }, {}, { enabled: false, count: 0, nullable: null }], [], [{ id: 'a' }, { id: 'b' }], JSON.parse('[{"__proto__":{"polluted":true}}]')].map(parts => runDryApiTest(saved, createRequestSnapshot(saved, { params: { parts } })))),
      invalid: validateApiJson({ ...saved, params: [{ key: 'parts', processors: [{ processor: 'object_merge', param: { overwrite: true } }] }] })
    };
  }, state.apis.get(api.uuid)!.apiJson);
  expect(results.previews[0]).toMatchObject({ ok: true, data: { data: { id: 'item', enabled: false, count: 0, nullable: null } } });
  expect(results.previews[1]).toMatchObject({ ok: true, data: { data: {} } });
  expect(results.previews.slice(2).map(result => result.ok)).toEqual([false, false]);
  expect(results.invalid.some(issue => issue.severity === 'error' && issue.message.includes('object_merge'))).toBe(true);
});
