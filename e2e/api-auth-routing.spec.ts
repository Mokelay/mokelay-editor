import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';
test('TOTP secret references and time-window options roundtrip without simulated authentication', async ({ page }) => {
  const api = { uuid:'totp_editor',schemaVersion:2,module:'auth',fragment:true,params:['credential'],blocks:[{uuid:'starter',nextBlock:'totp'},{uuid:'totp',functionName:'verifyTotp',inputs:{credentialRef:'vault://test',code:'123456',digits:6,periodSeconds:30,window:1},outputs:['valid','step'],nextBlock:null}],response:{valid:{template:'{{blocks.totp.outputs.valid}}'}} };
  const state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'TOTP 配置',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});await page.goto('/#/apis/totp_editor?fragment=true');await page.locator('[data-block-uuid="totp"]').click();
  await page.getByTestId('totp-credentialRef').fill('{"template":"{{params.credential}}"}');await page.getByTestId('totp-at').fill('{"template":"{{now}}"}');await page.getByTestId('totp-algorithm').selectOption('sha256');await page.getByTestId('totp-digits').selectOption('8');await page.getByTestId('totp-window').fill('2');await page.getByRole('button',{name:'保存',exact:true}).click();
  await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.blocks[1].inputs).toMatchObject({credentialRef:{template:'{{params.credential}}'},at:{template:'{{now}}'},algorithm:'sha256',digits:8,window:2});await page.reload();await page.locator('[data-block-uuid="totp"]').click();await expect(page.getByTestId('totp-digits')).toHaveValue('8');await expect(page.getByTestId('totp-at')).toHaveValue('{"template":"{{now}}"}');
  await page.getByTestId('totp-at').fill('');await page.getByRole('button',{name:'保存',exact:true}).click();await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.blocks[1].inputs.at).toBeUndefined();
  const result=await page.evaluate(async(api)=>{const {runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');return runDryApiTest(api as any,{...createRequestSnapshot(api as any),params:{credential:'vault://test'}},{});},api);expect(JSON.stringify(result)).toContain('需要服务端运行上下文');
});
test('approved function parameters and authenticated encryption survive visual editing and reload', async ({ page }) => {
  const api = { uuid: 'routing_editor', schemaVersion: 2, module: 'auth', fragment: true, params: ['context'], transaction: { datasource: 'Lark' }, blocks: [
    { uuid: 'starter', nextBlock: 'route' },
    { uuid: 'route', functionName: 'callDbFunction', inputs: { datasource: 'Lark', functionName: 'feishu_admin.resolve_web_session_route', args: [{ template: '{{params.context}}' }], fields: ['tenant_id'], limit: 1 }, outputs: ['data'], nextBlock: 'cipher' },
    { uuid: 'cipher', functionName: 'secretCrypto', inputs: { operation: 'encrypt', credentialRef: 'approved.ref', data: 'test', aad: 'purpose' }, outputs: ['value'], nextBlock: null },
  ], response: { tenant: { template: '{{blocks.route.outputs.data.tenant_id}}' } } };
  const state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: '认证路由', fragment: true, method: 'FRAGMENT', status: 'draft', apiJson: api }] });
  await page.goto('/#/apis/routing_editor?fragment=true');
  await page.locator('[data-block-uuid="route"]').click();
  await expect(page.getByTestId('db-function-functionName')).toHaveValue('feishu_admin.resolve_web_session_route');
  await page.getByTestId('db-function-add-arg').click(); await page.getByTestId('db-function-arg-1').fill('{"template":"{{browser.id}}"}');
  await page.getByTestId('db-function-limit').fill('2');
  await page.locator('[data-block-uuid="cipher"]').click(); await page.getByTestId('crypto-operation').selectOption('decrypt'); await page.getByTestId('crypto-aad').fill('bound-purpose');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.blocks[1].inputs).toMatchObject({ args: [{ template: '{{params.context}}' }, { template: '{{browser.id}}' }], limit: 2 });
  await page.reload(); await page.locator('[data-block-uuid="cipher"]').click();
  await expect(page.getByTestId('crypto-operation')).toHaveValue('decrypt'); await expect(page.getByTestId('crypto-aad')).toHaveValue('bound-purpose');
});
test('typed comparisons and return-path allowlists roundtrip and preview with matching strict semantics', async ({ page }) => {
  const api = { uuid: 'typed_values', schemaVersion: 2, module: 'auth', fragment: true, params: [
    { key: 'version', processors: [{ processor: 'compare', param: { operator: 'gt', type: 'integer', value: '9007199254740992' } }] },
    { key: 'path', processors: [{ processor: 'url_path', param: { allowedPrefixes: ['/', '/docs'], fallback: '/' } }] },
  ], blocks: [{ uuid: 'starter', nextBlock: null }], response: { version: { template: '{{params.version}}' }, path: { template: '{{params.path}}' } } };
  const state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: '类型计算', fragment: true, method: 'FRAGMENT', status: 'draft', apiJson: api }] });
  await page.goto('/#/apis/typed_values?fragment=true');
  await page.getByRole('button', { name: 'Params', exact: true }).click();
  await page.getByTestId('compare-operator').selectOption('ge'); await page.getByTestId('path-prefixes').fill('/, /docs, /tasks'); await page.getByTestId('path-prefixes').press('Tab');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.params[0].processors[0].param.operator).toBe('ge');
  await page.reload(); await page.getByRole('button', { name: 'Params', exact: true }).click(); await expect(page.getByTestId('path-prefixes')).toHaveValue('/, /docs, /tasks');
  const result = await page.evaluate(async () => {
    const { canonicalJson, compareValues, normalizeUrlPath } = await import('/src/api-builder/valueTransforms.ts');
    return { integer: compareValues('9007199254740993', { operator: 'gt', type: 'integer', value: '9007199254740992' }), strict: compareValues(1, { operator: 'eq', value: '1' }), encoded: normalizeUrlPath('/%64ocs/a', { allowedPrefixes: ['/docs'], fallback: '/' }), hostile: normalizeUrlPath('/%252fevil', { allowedPrefixes: ['/docs'], fallback: '/' }), canonical: canonicalJson({ z: false, a: [0,null] }) };
  });
  expect(result).toEqual({ integer: true, strict: false, encoded: '/docs/a', hostile: '/', canonical: '{"a":[0,null],"z":false}' });
});
test('provider target and byte codec support visual save, reload and bounded preview', async ({ page }) => {
  const api = { uuid: 'provider_editor', schemaVersion: 2, module: 'auth', fragment: true, params: [{ key: 'encoded', processors: [{ processor: 'binary_codec', param: { from: 'utf8', to: 'base64url' } }] }], blocks: [
    { uuid: 'starter', nextBlock: 'provider' }, { uuid: 'provider', functionName: 'httpRequest', inputs: { targetRef: 'approved', body: { test: 1 }, idempotencyKey: { template: '{{params.encoded}}' } }, outputs: ['status', 'data', 'errorCode'], nextBlock: null },
  ], response: { status: { template: '{{blocks.provider.outputs.status}}' } } };
  const state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: '受控供应商请求', fragment: true, method: 'FRAGMENT', status: 'draft', apiJson: api }] });
  await page.goto('/#/apis/provider_editor?fragment=true');
  await page.locator('[data-block-uuid="provider"]').click();
  await page.getByTestId('http-target-ref').fill('approved.delivery'); await page.getByTestId('http-request-body').fill('{"event":{"template":"{{params.encoded}}"}}'); await page.getByTestId('http-request-body').press('Tab');
  await page.getByRole('button', { name: 'Params', exact: true }).click(); await page.getByTestId('codec-to').selectOption('hex');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.blocks[1].inputs).toMatchObject({ targetRef: 'approved.delivery', body: { event: { template: '{{params.encoded}}' } } });
  await page.reload(); await page.getByRole('button', { name: 'Params', exact: true }).click(); await expect(page.getByTestId('codec-to')).toHaveValue('hex');
  await page.locator('[data-block-uuid="provider"]').click(); await expect(page.getByTestId('http-target-ref')).toHaveValue('approved.delivery');
  const preview = await page.evaluate(async () => { const { binaryCodec } = await import('/src/api-builder/valueTransforms.ts'); return binaryCodec(binaryCodec('中文é', { from: 'utf8', to: 'bytes' }), { from: 'bytes', to: 'hex' }); });
  expect(preview).toBe('e4b8ade69687c3a9');
});

test('contact normalization, UTC windows and boolean regex roundtrip with runtime preview semantics', async ({ page }) => {
  const api = { uuid: 'contact_editor', schemaVersion: 2, module: 'auth', fragment: true, params: [
    { key: 'contact', processors: ['contact_normalize'] },
    { key: 'clock', processors: [{ processor: 'datetime_normalize', param: 60 }] },
    { key: 'region', processors: [{ processor: 'regex', param: '^\\+86' }] },
  ], blocks: [{ uuid: 'starter', nextBlock: null }], response: { contact: { template: '{{params.contact}}' }, clock: { template: '{{params.clock}}' }, region: { template: '{{params.region}}' } } };
  const state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: '联系方式与窗口', fragment: true, method: 'FRAGMENT', status: 'draft', apiJson: api }] });
  await page.goto('/#/apis/contact_editor?fragment=true'); await page.getByRole('button', { name: 'Params', exact: true }).click();
  await expect(page.getByTestId('datetime-offset')).toHaveValue('60'); await page.getByTestId('datetime-floor').fill('3600'); await page.getByTestId('datetime-floor').press('Tab'); await page.getByTestId('regex-mode').selectOption('test');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.params[1].processors[0].param).toEqual({ offsetSeconds: 60, floorSeconds: 3600 });
  await page.reload(); await page.getByRole('button', { name: 'Params', exact: true }).click(); await expect(page.getByTestId('regex-mode')).toHaveValue('test'); await expect(page.getByTestId('datetime-floor')).toHaveValue('3600');
  const result = await page.evaluate(async () => { const { normalizeContact, normalizeDatetime } = await import('/src/api-builder/valueTransforms.ts'); return { contact: normalizeContact({ kind: 'email', value: 'User+Tag@EXAMPLE.COM' }), window: normalizeDatetime('2026-12-03T01:59:59+08:00', { floorSeconds: 3600 }) }; });
  expect(result).toEqual({ contact: { kind: 'email', issuer: 'email:exact-local', value: 'User+Tag@example.com', masked: 'U***@example.com' }, window: '2026-12-02T17:00:00.000Z' });
});

test('approved Fragment routing survives visual save and reload and requires server validation', async ({ page }) => {
  const child = { uuid:'route-child',schemaVersion:2,module:'auth',fragment:true,params:[],blocks:[{uuid:'starter',nextBlock:null}],response:{ok:true} };
  const route = { uuid:'proof-route',schemaVersion:2,module:'auth',fragment:true,params:['flow_id'],blocks:[{uuid:'starter',nextBlock:null}],response:{tenantId:'2'} };
  const api = { uuid:'scoped-fragment',schemaVersion:2,module:'auth',fragment:true,params:['flow_id'],blocks:[{uuid:'starter',nextBlock:'call'},{uuid:'call',functionName:'executeFragment',inputs:{fragmentUuid:child.uuid,params:{}},outputs:['result'],nextBlock:null}],response:{result:{template:'{{blocks.call.outputs.result}}'}} };
  const state = await resetEditor(page,{apis:[api,child,route].map(a=>({uuid:a.uuid,name:a.uuid,fragment:true,method:'FRAGMENT',status:'published',apiJson:a}))});
  await page.goto('/#/apis/scoped-fragment?fragment=true');await page.locator('[data-block-uuid="call"]').click();
  const routing={fragmentUuid:route.uuid,params:{flow_id:{template:'{{params.flow_id}}'}}};
  await page.getByTestId('fragment-routing').fill(JSON.stringify(routing));await page.getByTestId('fragment-routing').press('Tab');
  await page.getByRole('button',{name:'保存',exact:true}).click();
  await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.blocks[1].inputs.routing).toEqual(routing);
  await page.reload();await page.locator('[data-block-uuid="call"]').click();await expect(page.getByTestId('fragment-routing')).toHaveValue(JSON.stringify(routing,null,2));
  const result=await page.evaluate(async({api,routing})=>{const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');api.blocks[1].inputs.routing=routing;return runDryApiTest(api,createRequestSnapshot(api));},{api,routing});
  expect(result.ok).toBe(false);expect(result.errors.join(' ')).toContain('真实 RLS 事务');
});

test('bounded hierarchy query supports visual editing and reload with honest server-only preview', async ({ page }) => {
 const api={uuid:'tree-editor',schemaVersion:2,module:'organization',fragment:true,params:['ids'],transaction:{datasource:'Lark'},blocks:[{uuid:'starter',nextBlock:'tree'},{uuid:'tree',functionName:'treeQuery',inputs:{datasource:'Lark',table:'feishu_admin.department',fields:['id','name'],startIds:{template:'{{params.ids}}'},direction:'ancestors',maxDepth:16,maxNodes:500},outputs:['datas'],nextBlock:null}],response:{tree:{template:'{{blocks.tree.outputs.datas}}'}}};
 const state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'组织层级',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});
 await page.goto('/#/apis/tree-editor?fragment=true');await page.locator('[data-block-uuid="tree"]').click();await page.getByTestId('tree-direction').selectOption('descendants');await page.getByTestId('tree-maxDepth').fill('24');await page.getByTestId('tree-start-ids').fill('["9007199254740993"]');await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.blocks[1].inputs).toMatchObject({direction:'descendants',maxDepth:24,startIds:['9007199254740993']});await page.reload();await page.locator('[data-block-uuid="tree"]').click();await expect(page.getByTestId('tree-maxDepth')).toHaveValue('24');
 const result=await page.evaluate(async api=>{const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');return runDryApiTest(api,createRequestSnapshot(api,{header:{},query:{},body:{},params:{ids:['13']}}));},api);
 expect(result.ok).toBe(false);expect(result.errors.join(' ')).toContain('treeQuery 需要服务端');
});

test('policy reduction uses the generated runtime implementation and preserves visual reducers',async({page})=>{
 const api={uuid:'policy-editor',schemaVersion:2,module:'auth',fragment:true,params:[{key:'facts',processors:[{processor:'policy_evaluate',param:{reducers:{methods:'intersection',seconds:'max'}}}]}],blocks:[{uuid:'starter',nextBlock:null}],response:{policy:{template:'{{params.facts}}'}}};
 const state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'策略计算',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});await page.goto('/#/apis/policy-editor?fragment=true');await page.getByRole('button',{name:'Params',exact:true}).click();await page.getByTestId('policy-reducer-seconds').locator('select').selectOption('min');await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params[0].processors[0].param.reducers.seconds).toBe('min');await page.reload();await page.getByRole('button',{name:'Params',exact:true}).click();await expect(page.getByTestId('policy-reducer-seconds').locator('select')).toHaveValue('min');
 const result=await page.evaluate(async api=>{const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');api.params[0].processors[0].param.reducers.seconds='min';const facts={fallback:{methods:['password','sso'],seconds:43200},candidates:[{id:'a',priority:[0],rules:{methods:['password'],seconds:600}},{id:'b',priority:[0],rules:{methods:['sso'],seconds:1200}}]};return runDryApiTest(api,createRequestSnapshot(api,{header:{},query:{},body:{},params:{facts}}));},api);
 expect(result).toMatchObject({ok:true,data:{policy:{rules:{methods:[],seconds:600},matchedIds:['a','b'],priority:[0]}}});
});
test('collection flatten, exact sorting and Unicode slice edit, reload and preview',async({page})=>{
 const api={uuid:'collection-order',schemaVersion:2,module:'auth',fragment:true,params:[{key:'rows',processors:['array_flatten',{processor:'array_sort',param:{keys:[{pointer:'/id',type:'integer',direction:'desc'}]}}]},{key:'name',processors:[{processor:'string_slice',param:[-2]}]}],blocks:[{uuid:'starter',nextBlock:null}],response:{rows:{template:'{{params.rows}}'},name:{template:'{{params.name}}'}}};
 const state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'集合与文本',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});await page.goto('/#/apis/collection-order?fragment=true');await page.getByRole('button',{name:'Params',exact:true}).click();await page.getByTestId('sort-key-0').locator('select').nth(1).selectOption('asc');await page.getByTestId('slice-index-0').fill('-3');await page.getByTestId('slice-index-0').press('Tab');await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params[1].processors[0].param).toEqual([-3]);await page.reload();await page.getByRole('button',{name:'Params',exact:true}).click();await expect(page.getByTestId('sort-key-0').locator('select').nth(1)).toHaveValue('asc');await expect(page.getByTestId('slice-index-0')).toHaveValue('-3');
 const result=await page.evaluate(async api=>{const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');api.params[0].processors[1].param.keys[0].direction='asc';api.params[1].processors[0].param=[-3];return runDryApiTest(api,createRequestSnapshot(api,{header:{},query:{},body:{},params:{rows:[[{id:'9007199254740993'}],[],[{id:'9007199254740992'}]],name:'甲乙😀丙丁'}}));},api);
 expect(result).toMatchObject({ok:true,data:{rows:[{id:'9007199254740992'},{id:'9007199254740993'}],name:'😀丙丁'}});
});
test('password profiles and boolean checking roundtrip while preview refuses simulated authentication',async({page})=>{
 const api={uuid:'password-profiles',schemaVersion:2,module:'auth',fragment:true,params:[{key:'password',processors:[{processor:'hash_make',param:{algorithm:'argon2id',memoryKiB:65536,iterations:3,parallelism:1}}]},{key:'hash',processors:[{processor:'hash_check',param:[{template:'{{params.password}}'}]}]}],blocks:[{uuid:'starter',nextBlock:null}],response:{matched:{template:'{{params.hash}}'}}};
 const state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'密码 profile',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});await page.goto('/#/apis/password-profiles?fragment=true');await page.getByRole('button',{name:'Params',exact:true}).click();await page.getByTestId('hash-memory').fill('19456');await page.getByTestId('hash-iterations').fill('2');await page.getByTestId('hash-iterations').press('Tab');await page.getByTestId('hash-check-mode').selectOption('test');await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params[0].processors[0].param).toEqual({algorithm:'argon2id',memoryKiB:19456,iterations:2,parallelism:1});await page.reload();await page.getByRole('button',{name:'Params',exact:true}).click();await expect(page.getByTestId('hash-check-mode')).toHaveValue('test');await expect(page.getByTestId('hash-memory')).toHaveValue('19456');
 const result=await page.evaluate(async api=>{const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');return runDryApiTest(api,createRequestSnapshot(api,{header:{},query:{},body:{},params:{password:'fixture',hash:'bad'}}));},api);expect(result.ok).toBe(false);expect(result.errors.join(' ')).toContain('真实服务验证');
});
