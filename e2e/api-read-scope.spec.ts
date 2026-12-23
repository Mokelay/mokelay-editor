import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';
test('host-approved read scope preserves the actor/subject distinction through visual save, reload and server-only preview', async ({ page }) => {
  const child = { uuid:'route-child',schemaVersion:2,module:'auth',fragment:true,params:[],blocks:[{uuid:'starter',nextBlock:null}],response:{ok:true} };
  const route = { uuid:'proof-route',schemaVersion:2,module:'auth',fragment:true,params:['flow_id'],transaction:{datasource:'Lark'},blocks:[{uuid:'starter',nextBlock:null}],response:{tenantId:'2',memberId:'8'} };
  const api = { uuid:'scoped-fragment',schemaVersion:2,module:'auth',fragment:true,params:['flow_id'],transaction:{datasource:'Lark'},blocks:[{uuid:'starter',nextBlock:'call'},{uuid:'call',functionName:'executeFragment',inputs:{fragmentUuid:child.uuid,params:{}},outputs:['result'],nextBlock:null}],response:{result:{template:'{{blocks.call.outputs.result}}'}} };
  const state = await resetEditor(page,{apis:[api,child,route].map(a=>({uuid:a.uuid,name:a.uuid,fragment:true,method:'FRAGMENT',status:'published',apiJson:a}))});
  await page.goto('/#/apis/scoped-fragment?fragment=true');await page.locator('[data-block-uuid="call"]').click();
  const readScope={fragmentUuid:route.uuid,params:{flow_id:{template:'{{params.flow_id}}'}}};
  await page.getByTestId('fragment-read-scope').fill(JSON.stringify(readScope));await page.getByTestId('fragment-read-scope').press('Tab');
  await page.getByRole('button',{name:'保存',exact:true}).click();
  await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.blocks[1].inputs.readScope).toEqual(readScope);
  await page.reload();await page.locator('[data-block-uuid="call"]').click();await expect(page.getByTestId('fragment-read-scope')).toHaveValue(JSON.stringify(readScope,null,2));
  const result=await page.evaluate(async({api,readScope})=>{const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');api.blocks[1].inputs.readScope=readScope;return runDryApiTest(api,createRequestSnapshot(api));},{api,readScope});
  expect(result.ok).toBe(false);expect(result.errors.join(' ')).toContain('真实 RLS 事务');
});

test('read-scope validation rejects ambiguous or forged settings and exposes separate subject variables',async({page})=>{
 await resetEditor(page);await page.goto('/');
 const result=await page.evaluate(async()=>{
  const{validateApiJson}=await import('/src/api-builder/validation.ts');
  const api:any={uuid:'read-scope-check',schemaVersion:2,module:'people',fragment:true,params:[],transaction:{datasource:'Lark'},blocks:[{uuid:'starter',nextBlock:'call'},{uuid:'call',functionName:'executeFragment',inputs:{fragmentUuid:'child',params:{}},outputs:['result'],nextBlock:null}],response:{ok:true}};
  const invalid=[null,{fragmentUuid:'{{params.resolver}}',params:{}},{fragmentUuid:'resolver',params:[]},{fragmentUuid:'resolver',params:{},tenantId:'2'}];
  const errors=invalid.map(value=>{api.blocks[1].inputs.readScope=value;return validateApiJson(api).filter(e=>e.severity==='error').map(e=>e.message)});
  api.blocks[1].inputs.readScope={fragmentUuid:'resolver',params:{}};api.blocks[1].inputs.routing={fragmentUuid:'route',params:{}};errors.push(validateApiJson(api).filter(e=>e.severity==='error').map(e=>e.message));const{buildVariableOptions}=await import('/src/api-builder/variables.ts');return{errors,paths:buildVariableOptions(api).map(o=>o.path)};
 });
 expect(result.paths).toEqual(expect.arrayContaining(['identity.tenantId','identity.memberId','subject.tenantId','subject.memberId']));expect(result.errors).toHaveLength(5);for(const errors of result.errors)expect(errors.join(' ')).toContain('只读对象范围');
});
test('embedded read-scope editor preserves selector parameters and disables readonly changes',async({page})=>{
 await resetEditor(page);await page.goto('/');
 const api={uuid:'embedded-subject',schemaVersion:2,module:'people',fragment:true,params:['target'],transaction:{datasource:'Lark'},blocks:[{uuid:'starter',nextBlock:'call'},{uuid:'call',functionName:'executeFragment',inputs:{fragmentUuid:'reader',params:{},readScope:{fragmentUuid:'resolver',params:{target:{template:'{{params.target}}'}}}},outputs:['result'],nextBlock:null}],response:{data:{template:'{{blocks.call.outputs.result}}'}}};
 await page.evaluate(async api=>{const vue='/@id/vue',componentPath='/src/api-builder/MApiOrchestrationEditorBlock.vue',store='/src/api-builder/store.ts';const{createApp}=await import(vue),{default:component}=await import(componentPath),{createDraft}=await import(store);const host=document.createElement('div');host.id='read-scope-harness';host.style.cssText='position:absolute;inset:0;z-index:10000;background:white';document.body.appendChild(host);const state=window as any;state.scopeDraft=createDraft(api);state.mountScope=(mode:string)=>{state.scopeApp?.unmount();state.scopeApp=createApp(component,{draft:state.scopeDraft,mode,context:'embedded',onChange:(draft:any)=>state.scopeDraft=draft});state.scopeApp.mount(host)};state.mountScope('edit')},api);
 const embedded=page.locator('#read-scope-harness');await embedded.locator('[data-block-uuid="call"]').click();const scope={fragmentUuid:'another_approved_resolver',params:{target:{template:'{{params.target}}'},purpose:'directory'}};await embedded.getByTestId('fragment-read-scope-embedded').fill(JSON.stringify(scope));await embedded.getByTestId('fragment-read-scope-embedded').press('Tab');await expect.poll(()=>page.evaluate(()=>(window as any).scopeDraft.apiJson.blocks[1].inputs.readScope)).toEqual(scope);
 await page.evaluate(()=>{const state=window as any;state.scopeDraft=JSON.parse(JSON.stringify(state.scopeDraft));state.mountScope('readonly')});await embedded.locator('[data-block-uuid="call"]').click();await expect(embedded.getByTestId('fragment-read-scope-embedded')).toBeDisabled();await expect(embedded.getByTestId('fragment-read-scope-embedded')).toHaveValue(JSON.stringify(scope,null,2));
});
