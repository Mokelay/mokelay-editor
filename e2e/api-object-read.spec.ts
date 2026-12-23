import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';
const definition = () => ({ uuid: 'object-reader', schemaVersion: 2, module: 'files', fragment: true, params: ['key'], blocks: [{ uuid: 'starter', nextBlock: 'read' }, { uuid: 'read', functionName: 'getObject', inputs: { providerRef: 'lark.files.private', objectKey: { template: '{{params.key}}' }, versionKey: 'v1', expectedSha256: 'a'.repeat(64), maxBytes: 2097152, encoding: 'utf8' }, outputs: ['content', 'errorCode'], nextBlock: null }], response: { content: { template: '{{blocks.read.outputs.content}}' } } });
test('approved object read visually edits, saves and reloads templates and never performs preview I/O', async ({ page }) => {
  const api = definition(), state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: '读取受控对象', fragment: true, method: 'FRAGMENT', status: 'draft', apiJson: api }] });
  await page.goto('/#/apis/object-reader?fragment=true'); await page.locator('[data-block-uuid="read"]').click();
  await page.getByTestId('object-maxBytes').fill('4194304'); await page.getByTestId('object-maxBytes').press('Tab');
  await page.getByTestId('object-versionKey').fill(''); await page.getByTestId('object-versionKey').press('Tab'); await page.getByTestId('object-encoding').selectOption('base64');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  const expected = { providerRef: 'lark.files.private', objectKey: { template: '{{params.key}}' }, expectedSha256: 'a'.repeat(64), maxBytes: 4194304, encoding: 'base64' };
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.blocks[1].inputs).toEqual(expected);
  await page.reload(); await page.locator('[data-block-uuid="read"]').click(); await expect(page.getByTestId('object-maxBytes')).toHaveValue('4194304'); await expect(page.getByTestId('object-objectKey')).toHaveValue(JSON.stringify(expected.objectKey)); await expect(page.getByTestId('object-versionKey')).toHaveValue('');
  const result = await page.evaluate(async api => { const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts'); return runDryApiTest(api, createRequestSnapshot(api, { params: { key: 'synthetic/key' } })); }, state.apis.get(api.uuid)!.apiJson);
  expect(result.ok).toBe(false); expect(JSON.stringify(result)).toContain('需要服务端运行上下文');
});
test('embedded object read is readonly and validates the shared bounded input contract', async ({ page }) => {
  await resetEditor(page); const api = definition();
  const issues = await page.evaluate(async api => { const { validateApiJson } = await import('/src/api-builder/validation.ts'); const invalid: any = structuredClone(api); invalid.blocks[1].inputs.maxBytes = 8388609; return validateApiJson(invalid); }, api);
  expect(issues.some(issue => issue.severity === 'error' && issue.message.includes('getObject'))).toBe(true);
  await page.evaluate(async api => { const vue = '/@id/vue', component = '/src/api-builder/MApiOrchestrationEditorBlock.vue', store = '/src/api-builder/store.ts'; const { createApp } = await import(vue), { default: editor } = await import(component), { createDraft } = await import(store); const host = document.createElement('div'); host.id = 'object-harness'; host.style.cssText = 'position:absolute;inset:0;z-index:10000;background:white'; document.body.appendChild(host); createApp(editor, { draft: createDraft(api), mode: 'readonly', context: 'embedded' }).mount(host); }, api);
  const panel = page.locator('#object-harness'); await panel.locator('[data-block-uuid="read"]').click(); await expect(panel.getByTestId('object-objectKey')).toBeDisabled(); await expect(panel.getByTestId('object-encoding')).toBeDisabled(); await expect(panel.getByTestId('object-expectedSha256')).toHaveValue('a'.repeat(64));
});
