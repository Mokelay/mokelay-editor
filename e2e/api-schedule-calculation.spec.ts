import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';

test('schedule Processor can be configured, saved, reloaded and previewed with the shared runtime algorithm',async({page})=>{
 const api={uuid:'schedule-preview',schemaVersion:2,module:'organization',fragment:true,params:[{key:'graph',processors:['schedule_calculate']}],blocks:[{uuid:'starter',nextBlock:null}],response:{template:'{{params.graph}}'}};
 const state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'依赖排期',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});
 await page.goto('/#/apis/schedule-preview?fragment=true');await page.getByRole('button',{name:'Params',exact:true}).click();
 const row=page.getByTestId('fragment-param-key').first().locator('..').locator('..');await expect(row.locator('span').filter({hasText:'日历排期计算'})).toHaveCount(1);await row.locator('span').filter({hasText:'日历排期计算'}).getByRole('button',{name:'×',exact:true}).click();await row.locator('select').selectOption('schedule_calculate');await page.getByRole('button',{name:'保存',exact:true}).click();await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params).toEqual(api.params);await page.reload();

 const result=await page.evaluate(async saved=>{
   const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts')
   const day=(n:number)=>({kind:'date',timezone:'Asia/Shanghai',due_date:'2027-03-0'+n})
   const graph={nodes:['a','b'].map((id,i)=>({id,version:1,schedule:day(i+1)})),edges:[{from:'a',to:'b'}],target:'a',mode:'fixed',schedule:day(4)}
   return runDryApiTest(saved,createRequestSnapshot(saved,{params:{graph}}))
 },state.apis.get(api.uuid)!.apiJson)
 expect(result).toMatchObject({ok:true,data:{status:'ok',critical:['a','b'],changes:[{task_id:'a',after:{due_date:'2027-03-04'}},{task_id:'b',after:{due_date:'2027-03-05'}}]}})
})

