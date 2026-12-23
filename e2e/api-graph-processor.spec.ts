import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';

test('graph Processor can be configured, saved, reloaded and previewed with the shared runtime algorithm',async({page})=>{
 const api={uuid:'graph-preview',schemaVersion:2,module:'organization',fragment:true,params:[{key:'graph',processors:['graph_check']}],blocks:[{uuid:'starter',nextBlock:null}],response:{template:'{{params.graph}}'}};
 const state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'关系防环',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});
 await page.goto('/#/apis/graph-preview?fragment=true');await page.getByRole('button',{name:'Params',exact:true}).click();
 const row=page.getByTestId('fragment-param-key').first().locator('..').locator('..');await expect(row.locator('span').filter({hasText:'有向图校验'})).toHaveCount(1);await row.locator('span').filter({hasText:'有向图校验'}).getByRole('button',{name:'×',exact:true}).click();await row.locator('select').selectOption('graph_check');await page.getByRole('button',{name:'保存',exact:true}).click();await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params).toEqual(api.params);await page.reload();
 const results=await page.evaluate(async saved=>{const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');return Promise.all([{edges:[{from:'a',to:'b'},{from:'b',to:'c'}]},{edges:[{from:'a',to:'b'},{from:'b',to:'a'}]},{nodes:['a'],edges:[{from:'a',to:'outside'}]},{edges:[{from:'a',to:'b'},{from:'a',to:'b'}]}].map(graph=>runDryApiTest(saved,createRequestSnapshot(saved,{params:{graph}}))));},state.apis.get(api.uuid)!.apiJson);
 expect(results[0]).toMatchObject({ok:true,data:{acyclic:true,order:['a','b','c'],maxDepth:2}});expect(results[1]).toMatchObject({ok:true,data:{acyclic:false,order:[],maxDepth:null}});expect(results.slice(2).map(r=>r.ok)).toEqual([false,false]);
});
