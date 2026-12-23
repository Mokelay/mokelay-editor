import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';

const child = { uuid: 'owner-write', schemaVersion: 2, module: 'people', fragment: true, params: [], blocks: [{ uuid: 'starter', nextBlock: null }], response: { ok: true } };
const proof = { ...child, uuid: 'owner-proof', params: ['pair'], response: { tenantId: '2', memberId: '8' } };
const api = { uuid: 'scoped-write', schemaVersion: 2, module: 'people', fragment: true, params: ['pair'], transaction: { datasource: 'Lark' }, blocks: [{ uuid: 'starter', nextBlock: 'call' }, { uuid: 'call', functionName: 'executeFragment', inputs: { fragmentUuid: child.uuid, params: {} }, outputs: ['result'], nextBlock: null }], response: { result: { template: '{{blocks.call.outputs.result}}' } } };
const scope = { fragmentUuid: proof.uuid, params: { pair: { template: '{{params.pair}}' } } };

test('write scope supports structured proof editing, save, reload, resolver loading and server-only preview', async ({ page }) => {
  const state = await resetEditor(page, { apis: [api, child, proof].map(value => ({ uuid: value.uuid, name: value.uuid, fragment: true, method: 'FRAGMENT', status: 'published', apiJson: value })) });
  await page.goto('/#/apis/scoped-write?fragment=true');
  await page.locator('[data-block-uuid="call"]').click();
  await page.getByTestId('write-scope-enabled').check();
  await page.getByTestId('write-scope-resolver').fill(proof.uuid);
  await page.getByTestId('write-scope-add-param').click();
  await page.getByTestId('write-scope-param-name-0').fill('pair');
  await page.getByTestId('write-scope-param-name-0').press('Tab');
  await page.getByTestId('write-scope-param-value-0').fill(JSON.stringify(scope.params.pair));
  await page.getByTestId('write-scope-param-value-0').press('Tab');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.blocks[1].inputs.writeScope).toEqual(scope);
  await page.reload();
  await page.locator('[data-block-uuid="call"]').click();
  await expect(page.getByTestId('write-scope-enabled')).toBeChecked();
  await expect(page.getByTestId('write-scope-resolver')).toHaveValue(proof.uuid);
  await expect(page.getByTestId('write-scope-param-name-0')).toHaveValue('pair');
  await expect(page.getByTestId('write-scope-param-value-0')).toHaveValue(JSON.stringify(scope.params.pair));
  const result = await page.evaluate(async ({ api, scope }) => {
    const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts');
    (api.blocks[1].inputs as any).writeScope = scope;
    return runDryApiTest(api, createRequestSnapshot(api));
  }, { api, scope });
  expect(result.ok).toBe(false);
  expect(result.errors.join(' ')).toContain('真实 RLS 事务');
  await page.getByTestId('write-scope-enabled').uncheck();
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.blocks[1].inputs).toEqual({ fragmentUuid: child.uuid, params: {} });
});

test('scope validation rejects ambiguous, forged and legacy settings without combining read and write grants', async ({ page }) => {
  await resetEditor(page); await page.goto('/');
  const result = await page.evaluate(async ({ api, scope }) => {
    const { validateApiJson } = await import('/src/api-builder/validation.ts');
    const inputs: any = api.blocks[1].inputs;
    const invalid = [null, { fragmentUuid: '{{params.pair}}', params: {} }, { fragmentUuid: 'owner-proof', params: [] }, { ...scope, tenantId: '2' }, { ...scope, partition: 'tenant' }];
    const errors = invalid.map(value => { inputs.writeScope = value; return validateApiJson(api).filter(e => e.severity === 'error').map(e => e.message); });
    inputs.writeScope = scope;
    for (const key of ['routing', 'readScope']) { inputs[key] = scope; errors.push(validateApiJson(api).filter(e => e.severity === 'error').map(e => e.message)); delete inputs[key]; }
    api.schemaVersion = 1; errors.push(validateApiJson(api).filter(e => e.severity === 'error').map(e => e.message));
    return errors;
  }, { api, scope });
  expect(result).toHaveLength(8);
  for (const errors of result) expect(errors.join(' ')).toContain('对象写入范围');
});

test('embedded write scope edits proof parameters and keeps a readonly reloaded draft unchanged', async ({ page }) => {
  await resetEditor(page); await page.goto('/');
  await page.evaluate(async ({ api, scope }) => {
    const vue = '/@id/vue', componentPath = '/src/api-builder/MApiOrchestrationEditorBlock.vue', store = '/src/api-builder/store.ts';
    const { createApp } = await import(vue), { default: component } = await import(componentPath), { createDraft } = await import(store);
    (api.blocks[1].inputs as any).writeScope = scope;
    const host = document.createElement('div'); host.id = 'write-scope-harness'; host.style.cssText = 'position:absolute;inset:0;z-index:10000;background:white'; document.body.appendChild(host);
    const state = window as any; state.scopeDraft = createDraft(api);
    state.mountScope = (mode: string) => { state.scopeApp?.unmount(); state.scopeApp = createApp(component, { draft: state.scopeDraft, mode, context: 'embedded', onChange: (draft: any) => state.scopeDraft = draft }); state.scopeApp.mount(host); };
    state.mountScope('edit');
  }, { api, scope });
  const embedded = page.locator('#write-scope-harness');
  await embedded.locator('[data-block-uuid="call"]').click();
  await embedded.getByTestId('write-scope-resolver').fill('another_proof');
  await embedded.getByTestId('write-scope-add-param').click();
  await embedded.getByTestId('write-scope-param-name-1').fill('purpose');
  await embedded.getByTestId('write-scope-param-name-1').press('Tab');
  await embedded.getByTestId('write-scope-param-value-1').fill('"relationship"');
  await embedded.getByTestId('write-scope-param-value-1').press('Tab');
  const expected = { fragmentUuid: 'another_proof', params: { ...scope.params, purpose: 'relationship' } };
  await expect.poll(() => page.evaluate(() => (window as any).scopeDraft.apiJson.blocks[1].inputs.writeScope)).toEqual(expected);
  await page.evaluate(() => { const state = window as any; state.scopeDraft = JSON.parse(JSON.stringify(state.scopeDraft)); state.mountScope('readonly'); });
  await embedded.locator('[data-block-uuid="call"]').click();
  for (const id of ['write-scope-enabled', 'write-scope-resolver', 'write-scope-add-param', 'write-scope-param-name-0', 'write-scope-param-value-0']) await expect(embedded.getByTestId(id)).toBeDisabled();
  await expect(embedded.getByTestId('write-scope-resolver')).toHaveValue(expected.fragmentUuid);
  await expect(embedded.getByTestId('write-scope-param-value-1')).toHaveValue('"relationship"');
  expect(await page.evaluate(() => (window as any).scopeDraft.apiJson.blocks[1].inputs.writeScope)).toEqual(expected);
});

test('tenant proof and partition variable survive editing without putting the host grant in DSL', async ({page}) => {
  const resolver={...proof,uuid:'tenant-proof',params:[],response:{tenantId:'42'},resultSchema:{type:'object',properties:{tenantId:{type:'string'}},required:['tenantId'],additionalProperties:false}};
  const definition=structuredClone(api),binding={fragmentUuid:resolver.uuid,params:{}};
  (definition.blocks[1].inputs as any).writeScope=binding;
  const state=await resetEditor(page,{apis:[definition,child,resolver].map(value=>({uuid:value.uuid,name:value.uuid,fragment:true,method:'FRAGMENT',status:'draft',apiJson:value}))});
  await page.goto('/#/apis/scoped-write?fragment=true');await page.locator('[data-block-uuid="call"]').click();
  await expect(page.getByTestId('fragment-write-scope-editor')).toContainText('分区类型不能在 DSL 或请求中配置');
  await page.getByRole('button',{name:'保存',exact:true}).click();await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.blocks[1].inputs.writeScope).toEqual(binding);await page.reload();await page.locator('[data-block-uuid="call"]').click();await expect(page.getByTestId('write-scope-resolver')).toHaveValue(resolver.uuid);
  const paths=await page.evaluate(async definition=>{const {buildVariableOptions}=await import('/src/api-builder/variables.ts');return buildVariableOptions(definition as any).map((v:any)=>v.path)},definition);
  expect(paths).toContain('subject.partition');expect(state.apis.get(api.uuid)?.apiJson.blocks[1].inputs.writeScope).not.toHaveProperty('partition');
});
