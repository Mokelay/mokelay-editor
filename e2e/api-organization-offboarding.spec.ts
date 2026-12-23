import { expect, test } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { resetEditor } from './helpers/editor';
const root=resolve(process.env.LARK_TEST_ASSET_DIR??'../mokelay-server/server/assets/lark');
const definitions=new Map<string,any>();
for(const directory of ['apis','apis/fragment'])for(const file of readdirSync(resolve(root,directory))){if(!file.endsWith('.json'))continue;const value=JSON.parse(readFileSync(resolve(root,directory,file),'utf8'));definitions.set(value.uuid,value)}
function closure(uuid:string,result=new Map<string,any>()){if(result.has(uuid))return result;const api=definitions.get(uuid);if(!api)throw new Error('Missing '+uuid);result.set(uuid,api);for(const block of api.blocks)if(block.inputs?.fragmentUuid)closure(block.inputs.fragmentUuid,result);return result}
for(const uuid of ['organization__offboarding_commit','organization__offboarding_retry','organization__offboarding_apply_docs','organization__offboarding_peer_route','organization__offboarding_peer_commit','tasks__effective_assignments']){
 test('actual offboarding graph preserves tenant locks, generations and savepoint dependencies: '+uuid,async({page})=>{
  const original=definitions.get(uuid),dependencies=closure(uuid),state=await resetEditor(page,{apis:[...dependencies.values()].map(api=>({uuid:api.uuid,name:api.uuid,fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}))});
  await page.goto('/#/apis/'+uuid+'?fragment=true');
  const mode=original.transaction.mode??'join';await expect(page.getByTestId('fragment-transaction-mode')).toHaveValue(original.transaction.mode??'');await page.getByTestId('fragment-transaction-mode').selectOption(mode);const expected=structuredClone(original);expected.transaction.mode=mode;
  await page.getByRole('button',{name:'保存',exact:true}).click();await expect.poll(()=>state.apis.get(uuid)?.apiJson).toMatchObject(expected);
  await page.reload();await expect(page.getByTestId('fragment-transaction-mode')).toHaveValue(mode);expect(state.apis.get(uuid)?.apiJson.blocks).toEqual(original.blocks);expect(state.apis.get(uuid)?.apiJson.inputSchema).toEqual(original.inputSchema);
  if(uuid==='organization__offboarding_commit'){expect(dependencies.has('messenger__offboarding_lock_tenants')).toBe(true);for(const module of ['docs','messenger','tasks','calendar','files'])expect(dependencies.has(module+'__offboarding_batch')).toBe(true)}
  if(uuid.endsWith('_retry'))expect(dependencies.has('platformjobs__enqueue_offboarding_watch')).toBe(true);
  if(uuid.endsWith('_docs'))expect(mode).toBe('savepoint');
 });
}
