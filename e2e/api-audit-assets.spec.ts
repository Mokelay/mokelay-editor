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
test('actual audit query preserves filtering and authorization branches through visual edit, save and reload',async({page})=>{
 const original=read('auth__audit_list'),definitions=closure(original.uuid);definitions.set('auth__audit_sort',read('auth__audit_sort'));
 const state=await resetEditor(page,{apis:[...definitions.values()].map(api=>({uuid:api.uuid,name:api.uuid,method:'FRAGMENT',fragment:true,status:'draft' as const,apiJson:api}))});
 await page.goto('/#/apis/auth__audit_list?fragment=true');await expect(page.getByTestId('api-module')).toHaveValue('auth');
 await page.getByTestId('api-flow-node-picker').selectOption('take');await page.locator('[data-block-uuid="take"]').click();await expect(page.getByTestId('foreach-maxItems')).toHaveValue('200');await page.getByTestId('foreach-maxItems').fill('150');await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect.poll(()=>state.apis.get(original.uuid)?.apiJson.blocks.find((b:any)=>b.uuid==='take')?.inputs.maxItems).toBe(150);
 const expected=structuredClone(original);expected.blocks.find((b:any)=>b.uuid==='take').inputs.maxItems=150;
 expect(state.apis.get(original.uuid)?.apiJson).toMatchObject(expected);
 await page.reload();await page.getByTestId('api-flow-node-picker').selectOption('take');await page.locator('[data-block-uuid="take"]').click();await expect(page.getByTestId('foreach-maxItems')).toHaveValue('150');
 const result=await page.evaluate(async api=>{const {runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');return runDryApiTest(api,createRequestSnapshot(api,{params:{sets:[[{at:'2030-01-01T00:00:00.123455Z',source:'a',event_id:'00000000-0000-4000-8000-000000000001',row:{}}],[{at:'2030-01-01 08:00:00.123456+08',source:'l',event_id:'00000000-0000-4000-8000-000000000002',row:{}}]]}}));},definitions.get('auth__audit_sort'));
 expect(result).toMatchObject({ok:true,data:{rows:[{source:'l'},{source:'a'}]}});
});
