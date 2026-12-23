import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { resetEditor } from './helpers/editor';
const read=(uuid:string)=>JSON.parse(readFileSync(resolve('../mokelay-server/server/assets/lark/apis/fragment',uuid+'.json'),'utf8'));
function closure(uuid:string,result=new Map<string,any>()){
 if(result.has(uuid))return result;const api=read(uuid);result.set(uuid,api);
 for(const node of api.blocks){if(node.inputs?.fragmentUuid)closure(node.inputs.fragmentUuid,result);if(node.inputs?.routing)closure(node.inputs.routing.fragmentUuid,result)}
 return result;
}
for(const [uuid,nodeId] of [['organization__group_members_apply','members'],['platformadministration__quota_reserved','reserved'],['platformadministration__helpdesk_upsert','ensure'],['audit__management_admin_page','page'],['organization__scope_public','departments'],['organization__scope_create_apply','write_rooms'],['organization__scope_update_authority','permissions'],['organization__role_public','grants'],['organization__role_grants_put_apply','write_grants'],['organization__assignment_create_apply','proof'],['organization__assignment_revoke_apply','invariants'],['organization__owner_transfer_apply','write'],['auth__organization_grant_consume','source'],['files__retention_create','write'],['organization__retention_release_apply','proof'],['organization__retention_list','public'],['platformjobs__admin_job_failures','public'],['organization__admin_job_get','cursor'],['organization__offboarding_get','scope']] as const){
 test('actual governance asset '+uuid+' preserves contracts, owner, conditions and transaction through visual save and reload',async({page})=>{
  const original=read(uuid),definitions=closure(uuid),state=await resetEditor(page,{apis:[...definitions.values()].map(api=>({uuid:api.uuid,name:api.uuid,fragment:true,method:'FRAGMENT',status:'draft' as const,apiJson:api}))});
  await page.goto('/#/apis/'+uuid+'?fragment=true');await expect(page.getByTestId('api-module')).toHaveValue(original.module);
  await page.getByTestId('api-flow-node-picker').selectOption(nodeId);await page.locator('[data-block-uuid="'+nodeId+'"]').click();
  if(nodeId==='members')await expect(page.getByTestId('foreach-maxItems')).toHaveValue('500');
  if(nodeId==='reserved'){await expect(page.getByTestId('aggregate-metrics')).toHaveValue(JSON.stringify(original.blocks.find((n:any)=>n.uuid===nodeId).inputs.metrics,null,2));await expect(page.getByTestId('aggregate-max-groups')).toHaveValue('1')}
  await page.getByLabel('业务名称',{exact:true}).fill('Governance reviewed '+nodeId);await page.getByRole('button',{name:'保存',exact:true}).click();
  const expected=structuredClone(original);expected.blocks.find((n:any)=>n.uuid===nodeId).alias='Governance reviewed '+nodeId;
  await expect.poll(()=>state.apis.get(uuid)?.apiJson).toMatchObject(expected);await page.reload();await page.getByTestId('api-flow-node-picker').selectOption(nodeId);await page.locator('[data-block-uuid="'+nodeId+'"]').click();await expect(page.getByLabel('业务名称',{exact:true})).toHaveValue('Governance reviewed '+nodeId);
  expect(state.apis.get(uuid)?.apiJson.transaction).toEqual(original.transaction);expect(state.apis.get(uuid)?.apiJson.inputSchema).toEqual(original.inputSchema);expect(state.apis.get(uuid)?.apiJson.resultSchema).toEqual(original.resultSchema);
 });
}
