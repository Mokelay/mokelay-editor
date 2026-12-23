import {expect,test} from '@playwright/test';
import {resetEditor} from './helpers/editor';
const definition=()=>({uuid:'root-transaction',schemaVersion:2,module:'test',fragment:true,transaction:{datasource:'Lark',mode:'join',rls:true,isolationLevel:'repeatable read'},params:[],blocks:[{uuid:'starter',nextBlock:null}],response:{ok:true}});
test('explicit root transaction survives visual edit, save and reload',async({page})=>{
 const api=definition(),state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'独立快照事务',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});
 await page.goto('/#/apis/root-transaction?fragment=true');await page.getByTestId('fragment-transaction-mode').selectOption('root');await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.transaction).toEqual({...api.transaction,mode:'root'});
 await page.reload();await expect(page.getByTestId('fragment-transaction-mode')).toHaveValue('root');
 const result=await page.evaluate(async api=>{const{validateApiJson}=await import('/src/api-builder/validation.ts');const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');return{issues:validateApiJson(api),preview:await runDryApiTest(api,createRequestSnapshot(api))};},state.apis.get(api.uuid)!.apiJson);
 expect(result.issues.filter(row=>row.severity==='error')).toEqual([]);expect(result.preview).toMatchObject({ok:true,data:{ok:true}});
});
test('preview rejects a root leaf even through a nontransactional intermediary under a parent transaction',async({page})=>{
 await resetEditor(page);await page.goto('/');
 const result=await page.evaluate(async base=>{
  const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');
  const target={...base,uuid:'snapshot',transaction:{...base.transaction,mode:'root'}};
  const call=(uuid:string)=>[{uuid:'starter',nextBlock:'call'},{uuid:'call',functionName:'executeFragment',inputs:{fragmentUuid:uuid,params:{}},outputs:['result'],nextBlock:null}];
  const middle={...base,uuid:'middle',transaction:undefined,blocks:call('snapshot')};
  const gateway={...base,uuid:'gateway',blocks:call('middle')};
  const definitions:any={middle,snapshot:target};
  const denied=await runDryApiTest(gateway,createRequestSnapshot(gateway),{resolveFragment:async uuid=>definitions[uuid]});
  const free={...gateway,transaction:undefined};const allowed=await runDryApiTest(free,createRequestSnapshot(free),{resolveFragment:async uuid=>definitions[uuid]});
  return{denied,allowed};
 },definition());
 expect(result.denied.ok).toBe(false);expect(result.denied.errors.join(' ')).toContain('独立事务');expect(result.allowed.ok).toBe(true);
});
test('embedded root mode edits are preserved and disabled in readonly mode',async({page})=>{
 await resetEditor(page);await page.goto('/');
 await page.evaluate(async api=>{const vue='/@id/vue',componentPath='/src/api-builder/MApiOrchestrationEditorBlock.vue',store='/src/api-builder/store.ts';const{createApp}=await import(vue),{default:component}=await import(componentPath),{createDraft}=await import(store);const host=document.createElement('div');host.id='root-tx-harness';host.style.cssText='position:absolute;inset:0;z-index:10000;background:white';document.body.appendChild(host);const state=window as any;state.txDraft=createDraft(api);state.mountTx=(mode:string)=>{state.txApp?.unmount();state.txApp=createApp(component,{draft:state.txDraft,mode,context:'embedded',onChange:(draft:any)=>state.txDraft=draft});state.txApp.mount(host)};state.mountTx('edit')},definition());
 const editor=page.locator('#root-tx-harness');await editor.getByTestId('fragment-transaction-mode-embedded').selectOption('root');await expect.poll(()=>page.evaluate(()=>(window as any).txDraft.apiJson.transaction.mode)).toBe('root');
 await page.evaluate(()=>{const s=window as any;s.txDraft=JSON.parse(JSON.stringify(s.txDraft));s.mountTx('readonly')});
 await expect(editor.getByTestId('fragment-transaction-mode-embedded')).toHaveValue('root');await expect(editor.getByTestId('fragment-transaction-mode-embedded')).toBeDisabled();
});
