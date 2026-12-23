import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { resetEditor } from './helpers/editor';
const read = (uuid: string) => JSON.parse(readFileSync(resolve('../mokelay-server/server/assets/lark/apis/fragment', uuid + '.json'), 'utf8'));
function closure(uuid: string, result = new Map<string, any>()) { if (result.has(uuid)) return result; const api = read(uuid); result.set(uuid, api); for (const block of api.blocks) if (block.inputs?.fragmentUuid) closure(block.inputs.fragmentUuid, result); return result; }
test('actual Docs handoff retains Files projection, sequence allocation, audit and outbox dependencies through save/reload', async ({ page }) => {
 const original=read('docs__offboarding_resource'),definitions=closure(original.uuid),state=await resetEditor(page,{apis:[...definitions.values()].map(api=>({uuid:api.uuid,name:api.uuid,fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}))});
 await page.goto('/#/apis/'+original.uuid+'?fragment=true');await page.getByTestId('fragment-transaction-mode').selectOption('savepoint');await page.getByRole('button',{name:'保存',exact:true}).click();const expected=structuredClone(original);expected.transaction.mode='savepoint';await expect.poll(()=>state.apis.get(original.uuid)?.apiJson).toMatchObject(expected);await page.reload();await expect(page.getByTestId('fragment-transaction-mode')).toHaveValue('savepoint');expect(state.apis.get(original.uuid)?.apiJson.blocks).toEqual(original.blocks);for(const name of ['files__offboarding_project','docs__record_event','audit__offboarding_effect','platformjobs__emit_management'])expect(definitions.has(name)).toBe(true);
});
test('actual Files transfer preserves its document-readiness and audited projection guards through save/reload', async ({ page }) => {
 const original=read('files__offboarding_resource'),definitions=closure(original.uuid),state=await resetEditor(page,{apis:[...definitions.values()].map(api=>({uuid:api.uuid,name:api.uuid,fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}))});
 await page.goto('/#/apis/'+original.uuid+'?fragment=true');await page.getByTestId('fragment-transaction-mode').selectOption('savepoint');await page.getByRole('button',{name:'保存',exact:true}).click();const expected=structuredClone(original);expected.transaction.mode='savepoint';await expect.poll(()=>state.apis.get(original.uuid)?.apiJson).toMatchObject(expected);await page.reload();await expect(page.getByTestId('fragment-transaction-mode')).toHaveValue('savepoint');expect(state.apis.get(original.uuid)?.apiJson.blocks).toEqual(original.blocks);expect(definitions.has('docs__offboarding_projection_ready')).toBe(true);
});
