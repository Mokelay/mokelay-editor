import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';
const fixture=(name:string)=>JSON.parse(readFileSync(new URL('./fixtures/'+name,import.meta.url),'utf8'));
const rules=fixture('messenger-content-inspection.json'),schema=fixture('messenger-content.schema.json'),patchRules=fixture('messenger-content-patch.json');
const oldId='10000000-0000-4000-8000-000000000001',newId='10000000-0000-4000-8000-000000000002';
const content={schema_version:1,blocks:[{node_id:'img',type:'image',attachment_id:oldId,alt:'图'}]};
const inspection=()=>({uuid:'tree-inspection',schemaVersion:2,module:'messenger',fragment:true,params:[{key:'content',processors:[{processor:'schema_check',param:schema},{processor:'tree_inspect',param:rules}]}],blocks:[{uuid:'starter',nextBlock:null}],response:{facts:{template:'{{params.content}}'}}});
const rewrite=()=>({uuid:'tree-patch',schemaVersion:2,module:'messenger',fragment:true,params:[{key:'candidate',processors:[{processor:'tree_patch',param:patchRules},{processor:'schema_check',param:schema}]}],blocks:[{uuid:'starter',nextBlock:null}],response:{content:{template:'{{params.candidate}}'}}});

test('tree facts survive visual edit, save/reload and shared pure preview',async({page})=>{
 const api=inspection(),state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'内容树事实',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});
 await page.goto('/#/apis/tree-inspection?fragment=true');await page.getByRole('button',{name:'Params',exact:true}).click();
 await page.getByTestId('tree-maxDepth').fill('7');await page.getByTestId('tree-maxDepth').press('Tab');
 await page.getByTestId('tree-maxTextCodepoints').fill('9000');await page.getByTestId('tree-maxTextCodepoints').press('Tab');
 await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params[0].processors[1].param).toEqual({...rules,maxDepth:7,maxTextCodepoints:9000});
 await page.reload();await page.getByRole('button',{name:'Params',exact:true}).click();
 await expect(page.getByTestId('tree-maxDepth')).toHaveValue('7');await expect(page.getByTestId('tree-maxTextCodepoints')).toHaveValue('9000');
 const results=await page.evaluate(async({api,content})=>{
  const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');
  return Promise.all([content,{...content,blocks:[...content.blocks,...content.blocks]},{schema_version:2,blocks:content.blocks}].map(value=>runDryApiTest(api,createRequestSnapshot(api,{params:{content:value}}))));
 },{api:state.apis.get(api.uuid)!.apiJson,content});
 expect(results[0]).toMatchObject({ok:true,data:{facts:{nodeCount:1,nodeDepth:1,textCodepoints:1,hasVisibleContent:true,collections:{media:[{node_id:'img',kind:'image',attachment_id:oldId}]}}}});
 expect(results[1].ok).toBe(false);expect(results[2].ok).toBe(false);
});

test('guarded attachment rewrite persists configuration and rejects stale candidates without mutation',async({page})=>{
 const api=rewrite(),state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'内容树映射',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});
 await page.goto('/#/apis/tree-patch?fragment=true');await page.getByRole('button',{name:'Params',exact:true}).click();
 await page.getByTestId('tree-max-patches').fill('8');await page.getByTestId('tree-max-patches').press('Tab');
 await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params[0].processors[0].param).toEqual({...patchRules,maxPatches:8});
 await page.reload();await page.getByRole('button',{name:'Params',exact:true}).click();await expect(page.getByTestId('tree-max-patches')).toHaveValue('8');
 const results=await page.evaluate(async({api,content,oldId,newId})=>{
  const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');const before=JSON.stringify(content);
  const previews=await Promise.all([oldId,newId].map(before=>runDryApiTest(api,createRequestSnapshot(api,{params:{candidate:{tree:content,patches:[{nodeId:'img',field:'attachment_id',before,after:newId}]}}}))));
  return{previews,unchanged:JSON.stringify(content)===before};
 },{api:state.apis.get(api.uuid)!.apiJson,content,oldId,newId});
 expect(results.previews[0]).toMatchObject({ok:true,data:{content:{schema_version:1,blocks:[{node_id:'img',type:'image',attachment_id:newId,alt:'图'}]}}});
 expect(results.previews[1].ok).toBe(false);expect(results.unchanged).toBe(true);
});

test('exact int64 range controls preserve holes and template prefix through save/reload',async({page})=>{
 const api={uuid:'exact-ranges',schemaVersion:2,module:'messenger',fragment:true,params:[{key:'through'},{key:'ranges',processors:[{processor:'range_merge',param:{maxRanges:1000}}]}],blocks:[{uuid:'starter',nextBlock:null}],response:{result:{template:'{{params.ranges}}'}}};
 const state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'精确阅读区间',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});
 await page.goto('/#/apis/exact-ranges?fragment=true');await page.getByRole('button',{name:'Params',exact:true}).click();
 await page.getByTestId('range-prefix-enabled').check();await page.getByTestId('range-prefix-start').fill('9007199254740993');await page.getByTestId('range-prefix-start').press('Tab');
 await page.getByTestId('range-prefix-through').fill('{"template":"{{params.through}}"}');await page.getByTestId('range-prefix-through').press('Tab');
 await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params[1].processors[0].param).toEqual({maxRanges:1000,prefix:{start:'9007199254740993',through:{template:'{{params.through}}'}}});
 await page.reload();await page.getByRole('button',{name:'Params',exact:true}).click();await expect(page.getByTestId('range-prefix-start')).toHaveValue('9007199254740993');
 const result=await page.evaluate(async api=>{
  const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');return runDryApiTest(api,createRequestSnapshot(api,{params:{through:'9007199254740992',ranges:[{start:'9007199254740993',end:'9007199254740995'},{start:'9007199254740997',end:'9007199254740999'}]}}));
 },state.apis.get(api.uuid)!.apiJson);
 expect(result).toMatchObject({ok:true,data:{result:{continuousThrough:'9007199254740995',coveredCount:'6',ranges:[{start:'9007199254740993',end:'9007199254740995'},{start:'9007199254740997',end:'9007199254740999'}]}}});
});

test('tree and range editor validation rejects dynamic capability budgets before preview',async({page})=>{
 await resetEditor(page);await page.goto('/');
 const errors=await page.evaluate(async({api,rules,patchRules})=>{
  const{validateApiJson}=await import('/src/api-builder/validation.ts');
  return [{processor:'tree_inspect',param:{...rules,maxNodes:{template:'{{params.limit}}'}}},{processor:'tree_patch',param:{...patchRules,fields:{image:['node_id']}}},{processor:'range_merge',param:{maxRanges:{template:'{{params.limit}}'}}}].map(processor=>validateApiJson({...api,params:[{key:'limit'},{key:'content',processors:[processor]}]}).filter(item=>item.severity==='error'));
 },{api:inspection(),rules,patchRules});
 for(const list of errors)expect(list.length).toBeGreaterThan(0);
});

test('tree_reindex uses the same static budgets across save, reload and isolated previews',async({page})=>{
 const api={uuid:'tree-reindex',schemaVersion:2,module:'messenger',fragment:true,
  params:[{key:'candidate',processors:[{processor:'tree_reindex',param:rules},{processor:'schema_check',param:schema}]}],
  blocks:[{uuid:'starter',nextBlock:null}],response:{content:{template:'{{params.candidate}}'}}};
 const state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'内容树副本节点重编号',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});
 await page.goto('/#/apis/tree-reindex?fragment=true');await page.getByRole('button',{name:'Params',exact:true}).click();
 await page.getByTestId('tree-maxDepth').fill('7');await page.getByTestId('tree-maxDepth').press('Tab');
 await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params[0].processors[0].param).toEqual({...rules,maxDepth:7});
 await page.reload();await page.getByRole('button',{name:'Params',exact:true}).click();await expect(page.getByTestId('tree-maxDepth')).toHaveValue('7');
 const previews=await page.evaluate(async({api,content})=>{
  const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');
  return Promise.all([0,1,-1].map(index=>runDryApiTest(api,createRequestSnapshot(api,{params:{candidate:{tree:content,index}}}))));
 },{api:state.apis.get(api.uuid)!.apiJson,content});
 for(const index of [0,1])expect(previews[index]).toMatchObject({ok:true,data:{content:{blocks:[{node_id:'n_'+index+'_0',type:'image',attachment_id:oldId}]}}});
 expect(previews[2].ok).toBe(false);
});

