import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';

test('histogram Processor can be configured, saved, reloaded and previewed with the shared runtime algorithm',async({page})=>{
 const api={uuid:'histogram-preview',schemaVersion:2,module:'organization',fragment:true,params:[{key:'graph',processors:['array_histogram']}],blocks:[{uuid:'starter',nextBlock:null}],response:{template:'{{params.graph}}'}};
 const state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'数值分布',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});
 await page.goto('/#/apis/histogram-preview?fragment=true');await page.getByRole('button',{name:'Params',exact:true}).click();
 const row=page.getByTestId('fragment-param-key').first().locator('..').locator('..');await expect(row.locator('span').filter({hasText:'分组计数与占比'})).toHaveCount(1);await row.locator('span').filter({hasText:'分组计数与占比'}).getByRole('button',{name:'×',exact:true}).click();await row.locator('select').selectOption('array_histogram');await page.getByRole('button',{name:'保存',exact:true}).click();await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params).toEqual(api.params);await page.reload();

 const result=await page.evaluate(async saved=>{
   const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts')
   return runDryApiTest(saved,createRequestSnapshot(saved,{params:{graph:['a','b','b','a']}}))
 },state.apis.get(api.uuid)!.apiJson)
 expect(result).toMatchObject({ok:true,data:[{value:'a',count:2,ratio:0.5},{value:'b',count:2,ratio:0.5}]})
})
