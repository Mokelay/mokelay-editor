import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';
const definition=()=>({uuid:'int64-sequence',schemaVersion:2,module:'docs',fragment:true,params:[{key:'seq',processors:[{processor:'integer_add',param:1 as unknown}]}],blocks:[{uuid:'starter',nextBlock:null}],response:{seq:{template:'{{params.seq}}'}}});
test('64-bit event sequence mode edits, saves and reloads without rounding',async({page})=>{
 const api=definition(),state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'64位事件序号',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});
 await page.goto('/#/apis/int64-sequence?fragment=true');await page.getByRole('button',{name:'Params',exact:true}).click();await page.getByTestId('integer-add-mode').selectOption('int64');await page.getByTestId('integer-add-addend').fill('2');await page.getByTestId('integer-add-addend').press('Tab');await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params[0].processors[0].param).toEqual({representation:'int64',addend:'2'});
 await page.reload();await page.getByRole('button',{name:'Params',exact:true}).click();await expect(page.getByTestId('integer-add-mode')).toHaveValue('int64');await expect(page.getByTestId('integer-add-addend')).toHaveValue('2');
 const result=await page.evaluate(async(api:any)=>{const {runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');return runDryApiTest(api,createRequestSnapshot(api,{params:{seq:'9007199254740991'}}));},state.apis.get(api.uuid)!.apiJson);
 expect(result).toMatchObject({ok:true,data:{seq:'9007199254740993'}});
});
test('preview rejects overflow and invalid representations without numeric coercion',async({page})=>{
 await resetEditor(page);const results=await page.evaluate(async(api:any)=>{
  const {runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts'),{validateApiJson}=await import('/src/api-builder/validation.ts');api.params[0].processors[0].param={representation:'int64',addend:'1'};
  const previews=[];for(const seq of ['9223372036854775807',9007199254740992,'01','-0'])previews.push(await runDryApiTest(api,createRequestSnapshot(api,{params:{seq}})));
  api.params[0].processors[0].param={representation:'int64',addend:1};return{previews,issues:validateApiJson(api)};
 },definition());expect(results.previews.every(x=>!x.ok)).toBe(true);expect(results.issues.some(x=>x.severity==='error'&&x.message.includes('integer_add'))).toBe(true);
});
