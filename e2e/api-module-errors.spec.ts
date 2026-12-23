import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';

test('module assertion and trusted context survive visual edit and reload', async ({ page }) => {
  const api = { uuid: 'module_error', schemaVersion: 2, module: 'auth', fragment: true, params: [],
    blocks: [{ uuid: 'starter', nextBlock: 'assert_version' }, { uuid: 'assert_version', functionName: 'assert', inputs: { condition: true, code: 'VERSION_CONFLICT', details: { field: 'version' } }, nextBlock: null }],
    response: { browser: { template: '{{browser.publicId}}' }, trace: { template: '{{traceId}}' } } };
  const state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: '模块错误', fragment: true, method: 'FRAGMENT', status: 'draft', apiJson: api }] });
  await page.goto('/#/apis/module_error?fragment=true');
  await page.locator('[data-block-uuid="assert_version"]').click();
  await page.getByTestId('assert-code').fill('RESOURCE_CONFLICT');
  await page.getByTestId('assert-details').fill('{"field":"resource.version"}');
  await page.getByTestId('assert-details').press('Tab');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.blocks[1].inputs).toEqual({ condition: true, code: 'RESOURCE_CONFLICT', details: { field: 'resource.version' } });
  await page.reload(); await page.locator('[data-block-uuid="assert_version"]').click();
  await expect(page.getByTestId('assert-code')).toHaveValue('RESOURCE_CONFLICT');
  expect(state.apis.get(api.uuid)?.apiJson.response).toEqual(api.response);
});

test('preview requires supplied module contract and preserves simulated host context', async ({ page }) => {
  await resetEditor(page);
  const result = await page.evaluate(async () => {
    const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts');
    const { buildVariableOptions } = await import('/src/api-builder/variables.ts');
    const api = { uuid: 'preview_error', schemaVersion: 2, module: 'auth', fragment: true, params: [],
      blocks: [{ uuid: 'starter', nextBlock: 'assert' }, { uuid: 'assert', functionName: 'assert', inputs: { condition: true, code: 'RESOURCE_CONFLICT', details: { field: 'version' } }, nextBlock: null }],
      response: { browser: { template: '{{browser.publicId}}' }, trace: { template: '{{traceId}}' } } };
    const request = createRequestSnapshot(api);
    const options = { browser: { id: '1', publicId: '00000000-0000-4000-8000-000000000001' }, traceId: 'simulated-trace', moduleErrors: { RESOURCE_CONFLICT: { statusCode: 409, message: '版本冲突', detailsSchema: { type: 'object', properties: { field: { const: 'version' } }, required: ['field'], additionalProperties: false } } } };
    const missing = await runDryApiTest(api, request);
    const passed = await runDryApiTest(api, request, options);
    api.blocks[1].inputs.condition = false;
    const rejected = await runDryApiTest(api, request, options);
    return { missing, passed, rejected, variables: buildVariableOptions(api).map(item => item.path) };
  });
  expect(result.missing.ok).toBe(false); expect(result.passed.data).toEqual({ browser: '00000000-0000-4000-8000-000000000001', trace: 'simulated-trace' });
  expect(result.rejected.ok).toBe(false); expect(JSON.stringify(result.rejected)).toContain('RESOURCE_CONFLICT');
  expect(result.variables).toEqual(expect.arrayContaining(['browser.id', 'browser.publicId', 'traceId']));
});
