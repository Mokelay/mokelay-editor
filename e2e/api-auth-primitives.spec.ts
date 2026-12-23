import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';

test('edits and reloads secure cookie, credential reference and token entropy', async ({ page }) => {
  const api = { uuid: 'auth_primitives', alias: '安全基础组件', schemaVersion: 2, module: 'auth', method: 'GET',
    request: { header: [], query: [], body: [] }, blocks: [
      { uuid: 'starter', nextBlock: 'token' },
      { uuid: 'token', functionName: 'randomId', inputs: { format: 'token', bytes: 32 }, outputs: ['value'], nextBlock: 'mac' },
      { uuid: 'mac', functionName: 'secretCrypto', inputs: { operation: 'hmac', credentialRef: 'test.ref', data: { template: '{{blocks.token.outputs.value}}' } }, outputs: ['value', 'valid'], nextBlock: 'cookie' },
      { uuid: 'cookie', functionName: 'setCookie', inputs: { name: '__Host-test', value: { template: '{{blocks.token.outputs.value}}' }, maxAge: 60, secure: true, httpOnly: true, sameSite: 'lax', path: '/' }, outputs: [], nextBlock: null },
    ], response: { value: { template: '{{blocks.mac.outputs.value}}' } } };
  const state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: api.alias, method: 'GET', status: 'draft', apiJson: api }] });
  await page.goto('/#/apis/auth_primitives');
  await page.locator('[data-block-uuid="token"]').click();
  await expect(page.getByTestId('random-id-format')).toHaveValue('token');
  await page.getByTestId('random-id-bytes').fill('48');
  await page.locator('[data-block-uuid="mac"]').click();
  await page.getByTestId('crypto-credential-ref').fill('approved.ref');
  await page.locator('[data-block-uuid="cookie"]').click();
  await page.getByTestId('cookie-max-age').fill('120');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.blocks).toMatchObject(expect.arrayContaining([
    expect.objectContaining({ uuid: 'token', inputs: expect.objectContaining({ format: 'token', bytes: 48 }) }),
    expect.objectContaining({ uuid: 'mac', inputs: expect.objectContaining({ credentialRef: 'approved.ref' }) }),
    expect.objectContaining({ uuid: 'cookie', inputs: expect.objectContaining({ maxAge: 120, secure: true, httpOnly: true }) }),
  ]));
  await page.reload();
  await page.locator('[data-block-uuid="mac"]').click();
  await expect(page.getByTestId('crypto-credential-ref')).toHaveValue('approved.ref');
  await page.locator('[data-block-uuid="cookie"]').click();
  await expect(page.getByTestId('cookie-max-age')).toHaveValue('120');
  await page.getByTestId('cookie-expiration-mode').selectOption('absolute');
  await page.getByTestId('cookie-expires').fill('{"template":"{{request.header.expires}}"}');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.blocks[3].inputs).toMatchObject({ expires: { template: '{{request.header.expires}}' } });
  expect(state.apis.get(api.uuid)?.apiJson.blocks[3].inputs.maxAge).toBeUndefined();
  await page.reload(); await page.locator('[data-block-uuid="cookie"]').click();
  await expect(page.getByTestId('cookie-expires')).toHaveValue('{"template":"{{request.header.expires}}"}');
  await page.getByTestId('cookie-expiration-mode').selectOption('relative');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.blocks[3].inputs.expires).toBeUndefined();

});

test('roundtrips nested input and result schemas through the visual contract editor', async ({ page }) => {
  const api = { uuid: 'schema_roundtrip', schemaVersion: 2, module: 'auth', fragment: true, params: ['payload'],
    blocks: [{ uuid: 'starter', nextBlock: null }], response: { accepted: true },
    inputSchema: { type: 'object', required: ['payload'], additionalProperties: false, properties: {
      payload: { type: 'object', properties: { id: { type: 'string', format: 'uuid' }, state: { type: 'string', enum: ['ready', 'pending'] } }, required: ['id'], additionalProperties: false },
    } }, resultSchema: { type: 'object', properties: { accepted: { type: 'boolean' } }, required: ['accepted'], additionalProperties: false } };
  const state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: 'Schema', fragment: true, method: 'FRAGMENT', status: 'draft', apiJson: api }] });
  await page.goto('/#/apis/schema_roundtrip?fragment=true');
  await page.getByTestId('api-json-contracts').locator('summary').first().click();
  const editor = page.getByTestId('editor-inputSchema');
  await expect(editor.getByTestId('schema-property-name').first()).toHaveValue('payload');
  const stateName = editor.getByTestId('schema-property-name').filter({ visible: true }).nth(2);
  await stateName.fill('status'); await stateName.press('Tab');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.inputSchema).toMatchObject({ properties: { payload: { properties: { status: { enum: ['ready', 'pending'] } }, required: ['id'], additionalProperties: false } } });
  await page.reload();
  await page.getByTestId('api-json-contracts').locator('summary').first().click();
  await expect(page.getByTestId('editor-inputSchema').getByTestId('schema-property-name').nth(2)).toHaveValue('status');
});

test('preview enforces schemas and preserves null/false/zero', async ({ page }) => {
  await resetEditor(page);
  const results = await page.evaluate(async () => {
    const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts');
    const schema = { type: 'object', additionalProperties: false, required: ['payload'], properties: { payload: { anyOf: [{ type: 'integer' }, { type: 'boolean' }, { type: 'null' }] } } };
    const api = { uuid: 'schema-preview', schemaVersion: 2, module: 'auth', fragment: true, params: [{ key: 'payload' }], inputSchema: schema,
      blocks: [{ uuid: 'starter', nextBlock: null }], response: { payload: { template: '{{params.payload}}' } } };
    return await Promise.all([null, false, 0, '0'].map(async value => runDryApiTest(api, createRequestSnapshot(api, { header: {}, query: {}, body: {}, params: { payload: value } }))));
  });
  expect(results.slice(0, 3).map(result => result.data)).toEqual([{ payload: null }, { payload: false }, { payload: 0 }]);
  expect(results[3].ok).toBe(false);
});

test('embedded cookie editor preserves absolute deadlines and disables changes in readonly mode', async ({ page }) => {
  await resetEditor(page);
  const api = { uuid: 'cookie_embedded', schemaVersion: 2, module: 'auth', method: 'GET', request: { header: [], query: [], body: [] },
    blocks: [{ uuid: 'starter', nextBlock: 'cookie' }, { uuid: 'cookie', functionName: 'setCookie', inputs: { name: '__Host-test', value: 'test', maxAge: 60 }, outputs: [], nextBlock: null }], response: { ok: true } };
  await page.evaluate(async api => {
    const vuePath = '/@id/vue', componentPath = '/src/api-builder/MApiOrchestrationEditorBlock.vue', storePath = '/src/api-builder/store.ts';
    const { createApp } = await import(vuePath), { default: component } = await import(componentPath), { createDraft } = await import(storePath);
    const host = document.createElement('div'); host.id = 'cookie-editor-harness'; host.style.cssText = 'position:absolute;inset:0;z-index:10000;background:white'; document.body.appendChild(host);
    const state = window as any; state.cookieDraft = createDraft(api);
    state.cookieMount = (mode: string) => { state.cookieApp?.unmount(); state.cookieApp = createApp(component, { draft: state.cookieDraft, mode, context: 'embedded', onChange: (draft: any) => { state.cookieDraft = draft; } }); state.cookieApp.mount(host); };
    state.cookieMount('edit');
  }, api);
  const editor = page.locator('#cookie-editor-harness');
  await editor.locator('[data-block-uuid="cookie"]').click();
  await editor.getByTestId('cookie-expiration-mode').selectOption('absolute');
  await editor.getByTestId('cookie-expires').fill('2026-12-31T00:00:00Z');
  await expect.poll(() => page.evaluate(() => (window as any).cookieDraft.apiJson.blocks[1].inputs)).toMatchObject({ expires: '2026-12-31T00:00:00Z' });
  expect(await page.evaluate(() => (window as any).cookieDraft.apiJson.blocks[1].inputs.maxAge)).toBeUndefined();
  await page.evaluate(() => (window as any).cookieMount('readonly'));
  await editor.locator('[data-block-uuid="cookie"]').click();
  await expect(editor.getByTestId('cookie-expires')).toHaveValue('2026-12-31T00:00:00Z');
  await expect(editor.getByTestId('cookie-expires')).toBeDisabled();
  await expect(editor.getByTestId('cookie-expiration-mode')).toBeDisabled();
});

test('prefix cookie collection roundtrips in the main and embedded editors and refuses local credential simulation', async ({ page }) => {
  const api = { uuid: 'cookie_collection', schemaVersion: 2, module: 'auth', method: 'GET', request: { header: [], query: [], body: [] },
    blocks: [{ uuid: 'starter', nextBlock: 'cookies' }, { uuid: 'cookies', functionName: 'readCookies', inputs: { prefix: '__Host-auth_', maxItems: 30 }, outputs: ['items'], nextBlock: null }], response: { count: 1 } };
  const state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: 'Cookie 集合', method: 'GET', status: 'draft', apiJson: api }] });
  await page.goto('/#/apis/cookie_collection'); await page.locator('[data-block-uuid="cookies"]').click();
  await page.getByTestId('cookies-prefix').fill('__Host-test_'); await page.getByTestId('cookies-max-items').fill('12');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.blocks[1].inputs).toEqual({ prefix: '__Host-test_', maxItems: 12 });
  await page.reload(); await page.locator('[data-block-uuid="cookies"]').click();
  await expect(page.getByTestId('cookies-prefix')).toHaveValue('__Host-test_'); await expect(page.getByTestId('cookies-max-items')).toHaveValue('12');
  const error = await page.evaluate(async api => {
    const dryPath = '/src/api-builder/dryRun.ts', { runDryApiTest, createRequestSnapshot } = await import(dryPath);
    return await runDryApiTest(api, createRequestSnapshot(api, { header: {}, query: {}, body: {}, params: {} }));
  }, api);
  expect(error.ok).toBe(false); expect(JSON.stringify(error)).toContain('需要服务端运行上下文');
  await page.evaluate(async api => {
    const vuePath = '/@id/vue', componentPath = '/src/api-builder/MApiOrchestrationEditorBlock.vue', storePath = '/src/api-builder/store.ts';
    const { createApp } = await import(vuePath), { default: component } = await import(componentPath), { createDraft } = await import(storePath);
    const host = document.createElement('div'); host.id = 'cookie-list-harness'; host.style.cssText = 'position:absolute;inset:0;z-index:10000;background:white'; document.body.appendChild(host);
    const state = window as any; state.cookieListDraft = createDraft(api);
    state.cookieListMount = (mode: string) => { state.cookieListApp?.unmount(); state.cookieListApp = createApp(component, { draft: state.cookieListDraft, mode, context: 'embedded', onChange: (draft: any) => { state.cookieListDraft = draft; } }); state.cookieListApp.mount(host); }; state.cookieListMount('edit');
  }, api);
  const embedded = page.locator('#cookie-list-harness'); await embedded.locator('[data-block-uuid="cookies"]').click();
  await embedded.getByTestId('cookies-prefix').fill('__Host-embedded_'); await embedded.getByTestId('cookies-max-items').fill('8');
  await expect.poll(() => page.evaluate(() => (window as any).cookieListDraft.apiJson.blocks[1].inputs)).toEqual({ prefix: '__Host-embedded_', maxItems: 8 });
  await page.evaluate(() => (window as any).cookieListMount('readonly')); await embedded.locator('[data-block-uuid="cookies"]').click();
  await expect(embedded.getByTestId('cookies-prefix')).toHaveValue('__Host-embedded_'); await expect(embedded.getByTestId('cookies-max-items')).toBeDisabled();
});
