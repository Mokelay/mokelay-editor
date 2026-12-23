import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';
function definition(operation: 'headObject' | 'deleteObject') {
  const output = operation === 'headObject' ? 'found' : 'deleted';
  return { uuid: 'object-' + operation.toLowerCase(), schemaVersion: 2, module: 'files', fragment: true, params: ['key'], blocks: [{ uuid: 'starter', nextBlock: 'storage' }, { uuid: 'storage', functionName: operation, inputs: { providerRef: 'lark.files.private', objectKey: { template: '{{params.key}}' }, versionKey: 'original-version' }, outputs: [output, 'errorCode'], nextBlock: null }], response: { done: { template: '{{blocks.storage.outputs.' + output + '}}' } } };
}
for (const operation of ['headObject', 'deleteObject'] as const) {
  test(operation + ' visually edits, saves and reloads object/version templates while preview performs no storage I/O', async ({ page }) => {
    const api = definition(operation), state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: operation === 'headObject' ? '读取对象元数据' : '删除受控对象', fragment: true, method: 'FRAGMENT', status: 'draft', apiJson: api }] });
    await page.goto('/#/apis/' + api.uuid + '?fragment=true'); await page.locator('[data-block-uuid="storage"]').click();
    await expect(page.getByTestId('object-maxBytes')).toHaveCount(0); await expect(page.getByTestId('object-encoding')).toHaveCount(0);
    await page.getByTestId('object-providerRef').fill('approved.private'); await page.getByTestId('object-providerRef').press('Tab');
    await page.getByTestId('object-versionKey').fill(''); await page.getByTestId('object-versionKey').press('Tab');
    await page.getByRole('button', { name: '保存', exact: true }).click();
    const expected = { providerRef: 'approved.private', objectKey: { template: '{{params.key}}' } };
    await expect.poll(() => state.apis.get(api.uuid)?.apiJson.blocks[1].inputs).toEqual(expected);
    await page.reload(); await page.locator('[data-block-uuid="storage"]').click();
    await expect(page.getByTestId('object-objectKey')).toHaveValue(JSON.stringify(expected.objectKey)); await expect(page.getByTestId('object-versionKey')).toHaveValue('');
    const result = await page.evaluate(async api => { const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts'); return runDryApiTest(api, createRequestSnapshot(api, { params: { key: 'synthetic/private/key' } })); }, state.apis.get(api.uuid)!.apiJson);
    expect(result.ok).toBe(false); expect(JSON.stringify(result)).toContain('需要服务端运行上下文');
  });
  test(operation + ' embedded controls remain readonly and use the shared literal/template validation', async ({ page }) => {
    await resetEditor(page); const api = definition(operation);
    const issues = await page.evaluate(async api => { const { validateApiJson } = await import('/src/api-builder/validation.ts'); const invalid: any = structuredClone(api); invalid.blocks[1].inputs.versionKey = 'v\n1'; return validateApiJson(invalid); }, api);
    expect(issues.some(issue => issue.severity === 'error' && issue.message.includes(operation))).toBe(true);
    await page.evaluate(async api => { const vue = '/@id/vue', component = '/src/api-builder/MApiOrchestrationEditorBlock.vue', store = '/src/api-builder/store.ts'; const { createApp } = await import(vue), { default: editor } = await import(component), { createDraft } = await import(store); const host = document.createElement('div'); host.id = 'object-metadata-harness'; host.style.cssText = 'position:absolute;inset:0;z-index:10000;background:white'; document.body.appendChild(host); createApp(editor, { draft: createDraft(api), mode: 'readonly', context: 'embedded' }).mount(host); }, api);
    const panel = page.locator('#object-metadata-harness'); await panel.locator('[data-block-uuid="storage"]').click();
    await expect(panel.getByTestId('object-providerRef')).toBeDisabled(); await expect(panel.getByTestId('object-versionKey')).toBeDisabled(); await expect(panel.getByTestId('object-versionKey')).toHaveValue('original-version');
  });
}
test('streaming putObject edits byte-source and digest bounds without embedding file contents and survives save/reload', async ({ page }) => {
  const api: any = definition('headObject'); api.uuid = 'streaming-upload'; api.params = ['key', 'bytes']; api.blocks[1].functionName = 'putObject'; api.blocks[1].inputs = { providerRef: 'private.candidates', objectKey: { template: '{{params.key}}' }, sourceRef: 'request.body', expectedBytes: 23, expectedSha256: 'a'.repeat(64), maxBytes: 104857600 }; api.blocks[1].outputs = ['sha256', 'errorCode']; api.response = { sha256: { template: '{{blocks.storage.outputs.sha256}}' } };
  const state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: '流式写入受控对象', fragment: true, method: 'FRAGMENT', status: 'draft', apiJson: api }] });
  await page.goto('/#/apis/' + api.uuid + '?fragment=true'); await page.locator('[data-block-uuid="storage"]').click();
  await expect(page.getByTestId('object-versionKey')).toHaveCount(0); await expect(page.getByTestId('object-encoding')).toHaveCount(0);
  await page.getByTestId('object-sourceRef').fill('approved.request'); await page.getByTestId('object-sourceRef').press('Tab');
  await page.getByTestId('object-expectedBytes').fill('{"template":"{{params.bytes}}"}'); await page.getByTestId('object-expectedBytes').press('Tab');
  await page.getByTestId('object-maxBytes').fill('2097152'); await page.getByTestId('object-maxBytes').press('Tab');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  const expected = { ...api.blocks[1].inputs, sourceRef: 'approved.request', expectedBytes: { template: '{{params.bytes}}' }, maxBytes: 2097152 };
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.blocks[1].inputs).toEqual(expected);
  await page.reload(); await page.locator('[data-block-uuid="storage"]').click(); await expect(page.getByTestId('object-expectedBytes')).toHaveValue(JSON.stringify(expected.expectedBytes));
  const results = await page.evaluate(async api => { const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts'); const { validateApiJson } = await import('/src/api-builder/validation.ts'); const invalid = structuredClone(api); invalid.blocks[1].inputs.expectedBytes = 2097153; return { issues: validateApiJson(invalid), preview: await runDryApiTest(api, createRequestSnapshot(api, { params: { key: 'synthetic/candidate', bytes: 23 } })) }; }, state.apis.get(api.uuid)!.apiJson);
  expect(results.issues.some(issue => issue.severity === 'error' && issue.message.includes('putObject'))).toBe(true); expect(results.preview.ok).toBe(false); expect(JSON.stringify(results.preview)).toContain('需要服务端运行上下文');
});
test('streaming putObject embedded byte-source and size controls are readonly', async ({ page }) => {
  await resetEditor(page); const api: any = definition('headObject'); api.blocks[1].functionName = 'putObject'; api.blocks[1].inputs = { providerRef: 'private.candidates', objectKey: { template: '{{params.key}}' }, sourceRef: 'request.body', expectedBytes: 0, expectedSha256: 'a'.repeat(64), maxBytes: 104857600 }; api.blocks[1].outputs = ['sha256', 'errorCode']; api.response = { sha256: { template: '{{blocks.storage.outputs.sha256}}' } };
  await page.evaluate(async api => { const vue = '/@id/vue', component = '/src/api-builder/MApiOrchestrationEditorBlock.vue', store = '/src/api-builder/store.ts'; const { createApp } = await import(vue), { default: editor } = await import(component), { createDraft } = await import(store); const host = document.createElement('div'); host.id = 'object-put-harness'; host.style.cssText = 'position:absolute;inset:0;z-index:10000;background:white'; document.body.appendChild(host); createApp(editor, { draft: createDraft(api), mode: 'readonly', context: 'embedded' }).mount(host); }, api);
  const panel = page.locator('#object-put-harness'); await panel.locator('[data-block-uuid="storage"]').click();
  await expect(panel.getByTestId('object-sourceRef')).toBeDisabled(); await expect(panel.getByTestId('object-expectedBytes')).toBeDisabled(); await expect(panel.getByTestId('object-expectedBytes')).toHaveValue('0');
});
