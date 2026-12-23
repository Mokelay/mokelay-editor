import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { resetEditor } from './helpers/editor';

const directory=process.env.LARK_FIELD_ASSETS??resolve('../mokelay-server/server/assets/lark');
const read=(uuid:string)=>JSON.parse(readFileSync(resolve(directory,'apis/fragment',uuid+'.json'),'utf8'));
function closure(uuid:string,result=new Map<string,any>()){
 if(result.has(uuid))return result;const api=read(uuid);result.set(uuid,api);
 for(const node of api.blocks){if(node.inputs?.fragmentUuid)closure(node.inputs.fragmentUuid,result);if(node.inputs?.routing)closure(node.inputs.routing.fragmentUuid,result)}
 return result;
}
test('actual field update preserves option identity contracts and bounded iteration through visual save, reload and validation',async({page})=>{
 const original=read('organization__field_update_apply'),definitions=closure(original.uuid);
 const state=await resetEditor(page,{apis:[...definitions.values()].map(api=>({uuid:api.uuid,name:api.uuid,fragment:true,method:'FRAGMENT',status:'draft' as const,apiJson:api}))});
 await page.goto('/#/apis/organization__field_update_apply?fragment=true');await page.getByTestId('api-flow-node-picker').selectOption('options');await page.locator('[data-block-uuid="options"]').click();
 await expect(page.getByTestId('foreach-maxItems')).toHaveValue('100');await page.getByTestId('foreach-maxItems').fill('25');await page.getByRole('button',{name:'保存',exact:true}).click();
 const expected=structuredClone(original);expected.blocks.find((n:any)=>n.uuid==='options').inputs.maxItems=25;
 await expect.poll(()=>state.apis.get(original.uuid)?.apiJson).toMatchObject(expected);await page.reload();await page.getByTestId('api-flow-node-picker').selectOption('options');await page.locator('[data-block-uuid="options"]').click();await expect(page.getByTestId('foreach-maxItems')).toHaveValue('25');
 const results=await page.evaluate(async apis=>{const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts'),api=apis.find((a:any)=>a.uuid==='organization__field_options_contract'),options={moduleErrors:{VALIDATION_FAILED:{message:'字段配置无效',statusCode:422}},resolveFragment:async(uuid:string)=>{const a=apis.find((a:any)=>a.uuid===uuid);if(!a)throw new Error('Missing Fragment');return a}};return Promise.all([{kind:'text',options:[]},{kind:'single_select',options:[{code:'a'},{code:'b'}]},{kind:'number',options:[{code:'a'}]},{kind:'multi_select',options:[{code:'a'},{code:'a'}]}].map(params=>runDryApiTest(api,createRequestSnapshot(api,{params}),options)));},[...definitions.values()]);
 expect(results.map(r=>r.ok),JSON.stringify(results)).toEqual([true,true,false,false]);for(const result of results.slice(2))expect(JSON.stringify(result)).toContain('VALIDATION_FAILED');
});
