import { expect,test } from '@playwright/test';
import { resetEditor } from './helpers/editor';
const api={uuid:'increments_roundtrip',schemaVersion:2,module:'contacts',method:'POST',request:{header:[],query:[],body:['delta']},blocks:[{uuid:'starter',nextBlock:'write'},{uuid:'write',functionName:'update',inputs:{datasource:'Lark',table:'feishu_admin.ct_request',fields:{state:'invalidated'},conditions:[{group:false,fieldName:'state',conditionType:'EQ',fieldValue:'pending'}]},outputs:['affected'],nextBlock:null}],response:{affected:{template:'{{blocks.write.outputs.affected}}'}}};
test('edits exact integer and templated increments without losing precision through save and reload',async({page})=>{
 const state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'原子增量',method:'POST',status:'draft',apiJson:api}]});await page.goto('/#/apis/'+api.uuid);await page.locator('[data-block-uuid="write"]').click();
 await page.getByTestId('increment-add').click();await page.getByTestId('increment-amount-0').fill('9007199254740993');await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.blocks[1].inputs.increments).toEqual({row_version:'9007199254740993'});
 await page.reload();await page.locator('[data-block-uuid="write"]').click();await expect(page.getByTestId('increment-amount-0')).toHaveValue('9007199254740993');
 await page.getByTestId('increment-mode-0').selectOption('template');await page.getByTestId('increment-amount-0').fill('{{request.body.delta}}');await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.blocks[1].inputs.increments).toEqual({row_version:{template:'{{request.body.delta}}'}});
 await page.reload();await page.locator('[data-block-uuid="write"]').click();await expect(page.getByTestId('increment-mode-0')).toHaveValue('template');
 await page.getByTestId('increment-remove-0').click();await page.getByRole('button',{name:'保存',exact:true}).click();await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.blocks[1].inputs.increments).toBeUndefined();
});
test('shares runtime validation for overflow and duplicate assignments and requires a real database for increment preview',async({page})=>{
 await resetEditor(page);const result=await page.evaluate(async original=>{
  const{validateApiJson}=await import('/src/api-builder/validation.ts');const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');
  const valid=structuredClone(original);valid.blocks[1].inputs.increments={row_version:'1'};valid.blocks[1].inputs.fields={};
  const overflow=structuredClone(valid);overflow.blocks[1].inputs.increments.row_version='9223372036854775808';
  const conflict=structuredClone(valid);conflict.blocks[1].inputs.fields={row_version:2};
  return{valid:validateApiJson(valid),overflow:validateApiJson(overflow),conflict:validateApiJson(conflict),preview:await runDryApiTest(valid,createRequestSnapshot(valid))};
 },api);
 expect(result.valid.filter((issue:any)=>issue.severity==='error')).toEqual([]);expect(JSON.stringify(result.overflow)).toContain('64 位');expect(JSON.stringify(result.conflict)).toContain('同时');expect(result.preview.ok).toBe(false);expect(JSON.stringify(result.preview)).toContain('真实数据库');
});
