import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { resetEditor } from './helpers/editor';
const directory=process.env.LARK_MEMBER_ASSETS??resolve('../mokelay-server/server/assets/lark');
const read=(uuid:string)=>JSON.parse(readFileSync(resolve(directory,'apis/fragment',uuid+'.json'),'utf8'));
function closure(uuid:string,result=new Map<string,any>()) { if(result.has(uuid))return result;const api=read(uuid);result.set(uuid,api);for(const node of api.blocks)if(node.inputs?.fragmentUuid)closure(node.inputs.fragmentUuid,result);return result; }
test('member field write graph saves and reloads bounded iteration and previews precise typed values',async({page})=>{
 const original=read('organization__member_fields_write'),definitions=closure(original.uuid);
 const state=await resetEditor(page,{apis:[...definitions.values()].map(api=>({uuid:api.uuid,name:api.uuid,fragment:true,method:'FRAGMENT',status:'draft' as const,apiJson:api}))});
 await page.goto('/#/apis/'+original.uuid+'?fragment=true');await page.getByTestId('api-flow-node-picker').selectOption('write');await page.locator('[data-block-uuid="write"]').click();await expect(page.getByTestId('foreach-maxItems')).toHaveValue('100');await page.getByTestId('foreach-maxItems').fill('80');await page.getByRole('button',{name:'保存',exact:true}).click();
 const expected=structuredClone(original);expected.blocks.find((n:any)=>n.uuid==='write').inputs.maxItems=80;await expect.poll(()=>state.apis.get(original.uuid)?.apiJson).toMatchObject(expected);await page.reload();await page.getByTestId('api-flow-node-picker').selectOption('write');await page.locator('[data-block-uuid="write"]').click();await expect(page.getByTestId('foreach-maxItems')).toHaveValue('80');
 const results=await page.evaluate(async apis=>{const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts'),api=apis.find((a:any)=>a.uuid==='organization__member_field_normalize'),options={moduleErrors:{VALIDATION_FAILED:{message:'字段值不合法',statusCode:422}},resolveFragment:async(uuid:string)=>{const value=apis.find((a:any)=>a.uuid===uuid);if(!value)throw new Error('Missing Fragment '+uuid);return value}};return Promise.all([['number','0',true],['boolean','false',true],['number','0.10000000000000000001',false],['date','2026-02-29',false],['json','null',true],['multi_select','[]',true]].map(([data_type,input,required])=>runDryApiTest(api,createRequestSnapshot(api,{params:{field:{data_type,required,validation:{}},input}}),options)));},[...definitions.values()]);
 expect(results.map(r=>r.ok),JSON.stringify(results)).toEqual([true,true,false,false,false,false]);expect(results[0].data).toEqual({value:0});expect(results[1].data).toEqual({value:false});
});
