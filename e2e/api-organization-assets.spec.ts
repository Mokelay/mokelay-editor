import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { resetEditor } from './helpers/editor';

const read = (uuid:string) => JSON.parse(readFileSync(resolve('../mokelay-server/server/assets/lark/apis/fragment',uuid+'.json'),'utf8'));
function closure(uuid:string, result=new Map<string,any>()) {
  if(result.has(uuid)) return result;
  const api=read(uuid);result.set(uuid,api);
  for(const block of api.blocks) {
    if(block.inputs?.fragmentUuid)closure(block.inputs.fragmentUuid,result);
    if(block.inputs?.routing)closure(block.inputs.routing.fragmentUuid,result);
  }
  return result;
}
test('actual domain verification preserves probe, replay, external DNS and committing fragment through visual edit, save and reload',async({page})=>{
  const original=read('organization__domain_verify'),definitions=closure(original.uuid),state=await resetEditor(page,{apis:[...definitions.values()].map(api=>({uuid:api.uuid,name:api.uuid,fragment:true,method:'FRAGMENT',status:'draft' as const,apiJson:api}))});
  await page.goto('/#/apis/organization__domain_verify?fragment=true');
  await expect(page.getByTestId('api-module')).toHaveValue('organization');
  await page.getByTestId('api-flow-node-picker').selectOption('dns');await page.locator('[data-block-uuid="dns"]').click();
  await expect(page.getByTestId('dns-resolverRef')).toHaveValue('lark.organization.domain_txt');
  await expect(page.getByTestId('dns-name')).toHaveValue(JSON.stringify(original.blocks.find((b:any)=>b.uuid==='dns').inputs.name));
  await page.getByLabel('业务名称',{exact:true}).fill('企业域名 TXT 验证');
  await page.getByRole('button',{name:'保存',exact:true}).click();
  const expected=structuredClone(original);expected.blocks.find((b:any)=>b.uuid==='dns').alias='企业域名 TXT 验证';
  await expect.poll(()=>state.apis.get(original.uuid)?.apiJson).toMatchObject(expected);
  await page.reload();await page.getByTestId('api-flow-node-picker').selectOption('dns');await page.locator('[data-block-uuid="dns"]').click();
  await expect(page.getByLabel('业务名称',{exact:true})).toHaveValue('企业域名 TXT 验证');
  expect(state.apis.get(original.uuid)?.apiJson.transaction).toBeUndefined();
  const results=await page.evaluate(async api=>{const {runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');return Promise.all([[],['mkv1_example']].map(matching=>runDryApiTest(api,createRequestSnapshot(api,{params:{matching}}))));},definitions.get('organization__domain_match'));
  expect(results.map(r=>r.data)).toEqual([{verified:false},{verified:true}]);
});
test('actual department subtree preserves per-node and per-member guards, iteration budgets and cycle validation through edit, save and reload',async({page})=>{
  const original=read('organization__department_subtree'),definitions=closure(original.uuid);for(const [id,api] of closure('organization__department_parent_outside'))definitions.set(id,api);
  const state=await resetEditor(page,{apis:[...definitions.values()].map(api=>({uuid:api.uuid,name:api.uuid,fragment:true,method:'FRAGMENT',status:'draft' as const,apiJson:api}))});
  await page.goto('/#/apis/organization__department_subtree?fragment=true');await page.getByTestId('api-flow-node-picker').selectOption('scope');await page.locator('[data-block-uuid="scope"]').click();
  await expect(page.getByTestId('foreach-maxItems')).toHaveValue('500');await page.getByTestId('foreach-maxItems').fill('250');await page.getByRole('button',{name:'保存',exact:true}).click();
  const expected=structuredClone(original);expected.blocks.find((b:any)=>b.uuid==='scope').inputs.maxItems=250;
  await expect.poll(()=>state.apis.get(original.uuid)?.apiJson).toMatchObject(expected);
  await page.reload();await page.getByTestId('api-flow-node-picker').selectOption('scope');await page.locator('[data-block-uuid="scope"]').click();await expect(page.getByTestId('foreach-maxItems')).toHaveValue('250');
  const results=await page.evaluate(async apis=>{const {runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts'),root=apis.find((a:any)=>a.uuid==='organization__department_parent_outside');return Promise.all([null,'3','2'].map(parent_id=>runDryApiTest(root,createRequestSnapshot(root,{params:{ids:['1','2'],parent_id}}),{moduleErrors:{DEPARTMENT_CYCLE:{statusCode:409,message:"部门树存在循环或超过最大深度。"}},resolveFragment:async uuid=>{const found=apis.find((a:any)=>a.uuid===uuid);if(!found)throw new Error('Unknown Fragment');return found;}})));},[...definitions.values()]);
  expect(results.slice(0,2).map(r=>r.ok),JSON.stringify(results)).toEqual([true,true]);expect(results[2].ok).toBe(false);expect(JSON.stringify(results[2])).toContain('DEPARTMENT_CYCLE');
});
