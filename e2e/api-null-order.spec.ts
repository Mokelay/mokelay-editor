import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';
const definition = () => ({ uuid:'null-order', schemaVersion:2, module:'messenger', fragment:true, params:[],
 blocks:[{uuid:'starter',nextBlock:'rows'},{uuid:'rows',functionName:'list',inputs:{datasource:'Lark',table:'msg_conversation',fields:['id','last_message_at'],limit:20,conditions:[],orderBy:[{fieldName:'last_message_at',direction:'DESC'}]},outputs:['datas'],nextBlock:null}],
 response:{items:{template:'{{blocks.rows.outputs.datas}}'}} });
test('explicit SQL null placement survives visual save/reload and can return to database default',async({page})=>{
 const api=definition();const state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'空值排序',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});
 await page.goto('/#/apis/null-order?fragment=true');await page.locator('[data-block-uuid="rows"]').click();
 await expect(page.getByTestId('api-order-null-placement')).toHaveValue('');await page.getByTestId('api-order-null-placement').selectOption('last');
 await page.getByRole('button',{name:'保存',exact:true}).click();await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.blocks[1].inputs.orderBy[0]).toEqual({fieldName:'last_message_at',direction:'DESC',nulls:'last'});
 await page.reload();await page.locator('[data-block-uuid="rows"]').click();await expect(page.getByTestId('api-order-null-placement')).toHaveValue('last');
 await page.getByTestId('api-order-null-placement').selectOption('first');await page.getByRole('button',{name:'保存',exact:true}).click();await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.blocks[1].inputs.orderBy[0].nulls).toBe('first');await expect(page.getByRole('button',{name:'保存',exact:true})).toBeEnabled();
 await page.getByTestId('api-order-null-placement').selectOption('');await page.getByRole('button',{name:'保存',exact:true}).click();await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.blocks[1].inputs.orderBy[0]).toEqual({fieldName:'last_message_at',direction:'DESC'});
});
test('null placement validation accepts only supported read query nodes and exact enum values',async({page})=>{
 await resetEditor(page);await page.goto('/');const result=await page.evaluate(async definition=>{
  const {validateApiJson}=await import('/src/api-builder/validation.ts');const results:any[]=[];
  for(const kind of ['read','list','page','aggregate'])for(const nulls of ['first','last','LAST',null]){
   const api:any=structuredClone(definition);api.blocks[1].functionName=kind;api.blocks[1].inputs.orderBy[0].nulls=nulls;
   results.push({kind,nulls,messages:validateApiJson(api).filter(x=>x.severity==='error').map(x=>x.message).filter(x=>x.includes('空值排序'))});
  }return results;
 },definition());
 for(const row of result){if(row.kind!=='aggregate'&&['first','last'].includes(row.nulls))expect(row.messages).toEqual([]);else expect(row.messages).not.toEqual([])}
});
