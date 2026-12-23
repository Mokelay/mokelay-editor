import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { resetEditor } from './helpers/editor';
const read=(name:string)=>JSON.parse(readFileSync(resolve('../mokelay-server/server/assets/lark/apis/fragment',name+'.json'),'utf8'));
test('actual retention batch preserves row limits and conditions through edit, save, reload and bounded preview',async({page})=>{
 const original=read('auth__retention_deliveries'), child=read('auth__retention_deliveries_row');
 const state=await resetEditor(page,{apis:[original,child].map(api=>({uuid:api.uuid,name:api.uuid,method:'FRAGMENT',fragment:true,status:'draft' as const,apiJson:api}))});
 await page.goto('/#/apis/auth__retention_deliveries?fragment=true');
 await page.getByTestId('api-flow-node-picker').selectOption('rows');await page.locator('[data-block-uuid="rows"]').click();
 const limit=page.getByLabel('最大返回行数');await expect(limit).toHaveValue('100');await limit.fill('1');await limit.press('Tab');
 await page.getByRole('button',{name:'保存',exact:true}).click();
 const expected=structuredClone(original);expected.blocks.find((b:any)=>b.uuid==='rows').inputs.limit=1;
 await expect.poll(()=>state.apis.get(original.uuid)?.apiJson).toMatchObject(expected);
 await page.reload();await page.getByTestId('api-flow-node-picker').selectOption('rows');await page.locator('[data-block-uuid="rows"]').click();await expect(limit).toHaveValue('1');
 const result=await page.evaluate(async({api,child})=>{
  const {runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');
  return await runDryApiTest(api,createRequestSnapshot(api,{params:{cutoff:'2026-12-03T00:00:00Z',age:'2026-12-02T00:00:00Z'}}),{resolveFragment:async id=>{if(id!==child.uuid)throw new Error('Unknown Fragment');return child;}});
 },{api:expected,child});
 expect(result, JSON.stringify(result)).toMatchObject({ok:true,data:{selected:1}});
});
