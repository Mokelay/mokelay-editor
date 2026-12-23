import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';
const definition=()=>({uuid:'text-collections',schemaVersion:2,module:'contacts',fragment:true,params:[{key:'query'},{key:'name',processors:[{processor:'text_match',param:{query:'unused',mode:'contains',phonetic:'none'}}]},{key:'path',processors:[{processor:'array_join',param:{separator:','}}]}],blocks:[{uuid:'starter',nextBlock:null}],response:{matched:{template:'{{params.name}}'},path:{template:'{{params.path}}'}}});

test('literal matching and joining survive visual edit, save/reload and real shared previews',async({page})=>{
 const api=definition();const state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'字面查询与部门路径',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});
 await page.goto('/#/apis/text-collections?fragment=true');await page.getByRole('button',{name:'Params',exact:true}).click();
 await page.getByTestId('text-match-query').fill('{"template":"{{params.query}}"}');await page.getByTestId('text-match-query').press('Tab');
 await page.getByTestId('text-match-mode').selectOption('prefix');await page.getByTestId('text-match-phonetic').selectOption('pinyin_surname');await page.getByTestId('text-match-normalization').selectOption('NFKC');
 await page.getByTestId('array-join-separator').fill(' / ');await page.getByTestId('array-join-separator').press('Tab');
 await page.getByTestId('array-join-max-item-codepoints').fill('10000');await page.getByTestId('array-join-max-item-codepoints').press('Tab');
 await page.getByRole('button',{name:'保存',exact:true}).click();await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params[1].processors[0].param).toEqual({query:{template:'{{params.query}}'},mode:'prefix',phonetic:'pinyin_surname',normalization:'NFKC'});
 await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params[2].processors[0].param).toEqual({separator:' / ',maxItemCodepoints:10000});
 await page.reload();await page.getByRole('button',{name:'Params',exact:true}).click();await expect(page.getByTestId('text-match-phonetic')).toHaveValue('pinyin_surname');await expect(page.getByTestId('array-join-separator')).toHaveValue(' / ');
 await expect(page.getByTestId('array-join-max-item-codepoints')).toHaveValue('10000');
 const results=await page.evaluate(async api=>{const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');return Promise.all([{query:'shan',name:'单田芳',path:['研发','平台']},{query:'zs',name:'张三',path:[]},{query:'zhang',name:'张三',path:['研发',null]},{query:'',name:'',path:['😀'.repeat(10000)]},{query:'',name:'',path:['😀'.repeat(10001)]}].map(params=>runDryApiTest(api,createRequestSnapshot(api,{params}))));},state.apis.get(api.uuid)!.apiJson);
 expect(results[0]).toMatchObject({ok:true,data:{matched:true,path:'研发 / 平台'}});expect(results[1]).toMatchObject({ok:true,data:{matched:false,path:''}});expect(results[2].ok).toBe(false);expect(results[3]).toMatchObject({ok:true,data:{path:'😀'.repeat(10000)}});expect(results[4].ok).toBe(false);
 await page.getByTestId('array-join-max-item-codepoints').fill('');await page.getByTestId('array-join-max-item-codepoints').press('Tab');await page.getByRole('button',{name:'保存',exact:true}).click();await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params[2].processors[0].param).toEqual({separator:' / '});
 await page.reload();await page.getByRole('button',{name:'Params',exact:true}).click();await expect(page.getByTestId('array-join-max-item-codepoints')).toHaveValue('');
 const restored=await page.evaluate(async api=>{const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');return runDryApiTest(api,createRequestSnapshot(api,{params:{query:'',name:'',path:['a'.repeat(4097)]}}));},state.apis.get(api.uuid)!.apiJson);expect(restored.ok).toBe(false);
});

test('IDE matches compiler rejection and pure Unicode, literal and resource contracts',async({page})=>{
 await resetEditor(page);await page.goto('/');
 const result=await page.evaluate(async api=>{
  const{validateApiJson}=await import('/src/api-builder/validation.ts');const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');
  const processors=['text_match',{processor:'text_match',param:{query:'a',mode:{template:'{{params.query}}'}}},{processor:'array_join',param:{separator:{template:'{{params.query}}'}}},{processor:'text_match',param:{query:'a',phonetic:'initials'}}];
  processors.push(...[0,10001,1.5,'10000',{template:'{{params.query}}'}].map(maxItemCodepoints=>({processor:'array_join',param:{maxItemCodepoints}})) as any);
  const errors=processors.map(processor=>validateApiJson({...api,params:[{key:'query'},{key:'name',processors:[processor]},{key:'path'}]}).filter(e=>e.severity==='error'));
  const run=(value:unknown,options:unknown)=>runDryApiTest({...api,params:[{key:'name',processors:[{processor:'text_match',param:options}]},{key:'path'}]},createRequestSnapshot(api,{params:{name:value,path:''}}));
  return{errors,previews:await Promise.all([run('plain',{query:'.*'}),run('Café',{query:'Cafe\u0301',mode:'exact'}),run('a'.repeat(4097),{query:'a'})])};
 },definition());
 for(const errors of result.errors)expect(errors.length).toBeGreaterThan(0);
 expect(result.previews[0]).toMatchObject({ok:true,data:{matched:false}});expect(result.previews[1]).toMatchObject({ok:true,data:{matched:true}});expect(result.previews[2].ok).toBe(false);
});

test('embedded parameter controls preserve literal numeric queries and readonly state',async({page})=>{
 await resetEditor(page);await page.goto('/');
 await page.evaluate(async api=>{const vue='/@id/vue',componentPath='/src/api-builder/MApiOrchestrationEditorBlock.vue',store='/src/api-builder/store.ts';const{createApp}=await import(vue),{default:component}=await import(componentPath),{createDraft}=await import(store);const host=document.createElement('div');host.id='text-collections-harness';host.style.cssText='position:absolute;inset:0;z-index:10000;background:white';document.body.appendChild(host);const state=window as any;state.textDraft=createDraft(api);state.mountText=(mode:string)=>{state.textApp?.unmount();state.textApp=createApp(component,{draft:state.textDraft,mode,context:'embedded',onChange:(draft:any)=>state.textDraft=draft});state.textApp.mount(host)};state.mountText('edit')},definition());
 const embedded=page.locator('#text-collections-harness');await embedded.getByRole('button',{name:'Params',exact:true}).click();await embedded.getByTestId('text-match-query').fill('{"code":1}');await embedded.getByTestId('text-match-query').press('Tab');await expect.poll(()=>page.evaluate(()=>(window as any).textDraft.apiJson.params[1].processors[0].param.query)).toBe('{"code":1}');await embedded.getByTestId('text-match-query').fill('001');await embedded.getByTestId('text-match-query').press('Tab');await embedded.getByTestId('text-match-case-sensitive').check();await embedded.getByTestId('array-join-separator').fill('');await embedded.getByTestId('array-join-separator').press('Tab');
 await embedded.getByTestId('array-join-max-item-codepoints').fill('10000');await embedded.getByTestId('array-join-max-item-codepoints').press('Tab');
 await expect.poll(()=>page.evaluate(()=>(window as any).textDraft.apiJson.params[2].processors[0].param)).toEqual({separator:'',maxItemCodepoints:10000});
 await expect.poll(()=>page.evaluate(()=>(window as any).textDraft.apiJson.params[1].processors[0].param)).toEqual({query:'001',mode:'contains',phonetic:'none',caseSensitive:true});
 await page.evaluate(()=>{const state=window as any;state.textDraft=JSON.parse(JSON.stringify(state.textDraft));state.mountText('readonly')});await embedded.getByRole('button',{name:'Params',exact:true}).click();await expect(embedded.getByTestId('text-match-query')).toHaveValue('001');await expect(embedded.getByTestId('text-match-query')).toBeDisabled();await expect(embedded.getByTestId('array-join-separator')).toHaveValue('');await expect(embedded.getByTestId('array-join-separator')).toBeDisabled();await expect(embedded.getByTestId('array-join-max-item-codepoints')).toHaveValue('10000');await expect(embedded.getByTestId('array-join-max-item-codepoints')).toBeDisabled();
});
