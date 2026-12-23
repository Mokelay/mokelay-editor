import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { resetEditor } from './helpers/editor';

// The Git assets are the same definitions loaded by the actual Lark server.
const directory=resolve('../mokelay-server/server/assets/lark/apis/fragment');
const read=(name:string)=>JSON.parse(readFileSync(resolve(directory,name+'.json'),'utf8'));
function closure(name:string,apis=new Map<string,any>()){
 if(apis.has(name))return apis;const api=read(name);apis.set(name,api);
 for(const block of api.blocks){if(block.inputs?.fragmentUuid)closure(block.inputs.fragmentUuid,apis);if(block.inputs?.routing)closure(block.inputs.routing.fragmentUuid,apis)}
 return apis;
}
test('actual policy publication preserves contracts and authorization branches through visual edit, save and reload',async({page})=>{
 const original=read('auth__policy_publish_tenant'),definitions=closure(original.uuid);definitions.set('auth__policy_changed',read('auth__policy_changed'));
 const state=await resetEditor(page,{apis:[...definitions.values()].map(api=>({uuid:api.uuid,name:api.uuid,method:'FRAGMENT',fragment:true,status:'draft' as const,apiJson:api}))});
 await page.goto('/#/apis/auth__policy_publish_tenant?fragment=true');await expect(page.getByTestId('api-module')).toHaveValue('auth');
 await page.getByTestId('api-flow-node-picker').selectOption('revoke');await page.locator('[data-block-uuid="revoke"]').click();await expect(page.getByTestId('foreach-maxItems')).toHaveValue('512');await page.getByTestId('foreach-maxItems').fill('256');await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect.poll(()=>state.apis.get(original.uuid)?.apiJson.blocks.find((b:any)=>b.uuid==='revoke')?.inputs.maxItems).toBe(256);
 const expected=structuredClone(original);expected.blocks.find((b:any)=>b.uuid==='revoke').inputs.maxItems=256;
 expect(state.apis.get(original.uuid)?.apiJson).toMatchObject(expected);
 await page.reload();await page.getByTestId('api-flow-node-picker').selectOption('revoke');await page.locator('[data-block-uuid="revoke"]').click();await expect(page.getByTestId('foreach-maxItems')).toHaveValue('256');
 // Preview the actual pure policy comparison in the same editor simulator;
 // database publication itself is covered by the real PostgreSQL service tests.
 const result=await page.evaluate(async api=>{const {runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');return Promise.all([false,true].map(changed=>runDryApiTest(api,createRequestSnapshot(api,{params:{before:{rules:{allowed_methods:['password']},matchedIds:['1']},after:{rules:{allowed_methods:['password']},matchedIds:[changed?'2':'1']}}}))));},definitions.get('auth__policy_changed'));
 expect(result.map(r=>r.data)).toEqual([{changed:false},{changed:true}]);
});
