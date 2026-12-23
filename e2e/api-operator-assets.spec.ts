import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { resetEditor } from './helpers/editor';
const read=(name:string)=>JSON.parse(readFileSync(resolve('../mokelay-server/server/assets/lark/apis/fragment',name+'.json'),'utf8'));
test('private operator root preserves authority templates and transaction through edit/save/reload; identity calculation previews without database writes',async({page})=>{
 const original=read('platformjobs__retry'), identity=read('platformjobs__retry_identity');
 const state=await resetEditor(page,{apis:['platformjobs__retry','platformjobs__retry_identity','platformjobs__retry_receipt','auth__job_retry_eligibility','auth__retry_recovery_case','audit__job_retry'].map(read).map(api=>({uuid:api.uuid,name:api.uuid,method:'FRAGMENT',fragment:true,status:'draft' as const,apiJson:api}))});
 await page.goto('/#/apis/platformjobs__retry?fragment=true');
 await page.getByTestId('api-flow-node-picker').selectOption('actor');await page.locator('[data-block-uuid="actor"]').click();
 await page.getByLabel('业务名称',{exact:true}).fill('校验私有运维身份');
 await page.getByRole('button',{name:'保存',exact:true}).click();
 const expected=structuredClone(original);expected.blocks.find((b:any)=>b.uuid==='actor').alias='校验私有运维身份';
 await expect.poll(()=>state.apis.get(original.uuid)?.apiJson).toMatchObject(expected);
 await page.reload();await page.getByTestId('api-flow-node-picker').selectOption('actor');await page.locator('[data-block-uuid="actor"]').click();
 await expect(page.getByLabel('业务名称',{exact:true})).toHaveValue('校验私有运维身份');
 const preview=await page.evaluate(async({api,identity})=>{
  const {runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');
  const {buildVariableOptions}=await import('/src/api-builder/variables.ts');
  const params={job_id:'00000000-0000-4000-8000-000000000001',key:'00000000-0000-4000-8000-000000000002',expected_version:'7',reason:'Provider restored',actor:'test_operator'};
  const result=await runDryApiTest(identity,createRequestSnapshot(identity,{params}));
  const changed=await runDryApiTest(identity,createRequestSnapshot(identity,{params:{...params,actor:'other_operator'}}));
  // Preview only reaches the actual authority guard. No mock database success is counted.
  const denied=await runDryApiTest(api,createRequestSnapshot(api,{params:{job_id:params.job_id,key:params.key,expected_version:params.expected_version,reason:params.reason}}),{operator:{id:'test_operator',policy:'unapproved'}});
  return {result,changed,denied,variables:buildVariableOptions(api).map((x:any)=>x.path)};
 },{api:expected,identity});
 expect(preview.variables).toEqual(expect.arrayContaining(['operator.id','operator.policy']));
 expect(preview.result,JSON.stringify(preview)).toMatchObject({ok:true,data:{hash:expect.stringMatching(/^[a-f0-9]{64}$/),reason_digest:expect.stringMatching(/^[a-f0-9]{64}$/)}});
 expect(preview.result.data.reason_digest).toBe(createHash('sha256').update('Provider restored').digest('hex'));
 expect(preview.changed.ok).toBe(true);expect(preview.changed.data.hash).not.toBe(preview.result.data.hash);
 expect(preview.denied.ok).toBe(false);
});

test('preview SHA-256 matches Node for Unicode and base64url and enforces the server byte budget',async({page})=>{
 await resetEditor(page);await page.goto('/#/apis');
 const results=await page.evaluate(async()=>{
  const {runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');
  const run=async(value:unknown,param:unknown)=>{const api={schemaVersion:2,module:'sample',uuid:'digest_preview',fragment:true,params:['value'],blocks:[{uuid:'starter',nextBlock:null}],response:{value:{template:'{{params.value}}',processors:[{processor:'digest',param}]}}};return runDryApiTest(api,createRequestSnapshot(api,{params:{value}}));};
  return Promise.all([run('中文🗓️','hex'),run('中文🗓️','base64url'),run('x'.repeat(1024*1024+1),'hex'),run(7,'hex'),run('value','unsupported')]);
 });
 for(const [index,encoding] of ['hex','base64url'].entries())expect(results[index]).toMatchObject({ok:true,data:{value:createHash('sha256').update('中文🗓️').digest(encoding as 'hex'|'base64url')}});
 for(const result of results.slice(2))expect(result.ok).toBe(false);
});
