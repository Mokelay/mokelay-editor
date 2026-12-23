import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';
const definition = () => ({ uuid: 'array-batch', schemaVersion: 2, module: 'organization', fragment: true,
  params: [{key:'offset'}, { key: 'rows', processors: [{ processor: 'array_slice', param: [0,100] as unknown[] }] }],
  blocks: [{uuid:'starter',nextBlock:null}], response: {rows:{template:'{{params.rows}}'}} });
test('array batches preserve a dynamic offset through visual save/reload and match the runtime preview', async ({ page }) => {
  const api=definition(); const state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'集合分批',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});
  await page.goto('/#/apis/array-batch?fragment=true');await page.getByRole('button',{name:'Params',exact:true}).click();
  await page.getByTestId('array-slice-index-0').fill('{"template":"{{params.offset}}"}');await page.getByTestId('array-slice-index-0').press('Tab');
  await page.getByTestId('array-slice-index-1').fill('50');await page.getByTestId('array-slice-index-1').press('Tab');
  await page.getByRole('button',{name:'保存',exact:true}).click();
  await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params[1].processors[0].param).toEqual([{template:'{{params.offset}}'},50]);
  await page.reload();await page.getByRole('button',{name:'Params',exact:true}).click();
  await expect(page.getByTestId('array-slice-index-1')).toHaveValue('50');
  const result=await page.evaluate(async api=>{
    const {runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');
    return runDryApiTest(api,createRequestSnapshot(api,{params:{offset:1950,rows:Array.from({length:2000},(_,i)=>({row:i+1}))}}));
  },state.apis.get(api.uuid)!.apiJson);
  expect(result).toMatchObject({ok:true,data:{rows:Array.from({length:50},(_,i)=>({row:1951+i}))}});
});
test('array batching validates static bounds and refuses oversized inputs in preview',async({page})=>{
  await resetEditor(page);
  const result=await page.evaluate(async api=>{
    const {runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');
    const {validateApiJson}=await import('/src/api-builder/validation.ts');
    const bad=structuredClone(api);bad.params[1].processors![0].param=[0,1001];
    return{issues:validateApiJson(bad),preview:await runDryApiTest(api,createRequestSnapshot(api,{params:{offset:0,rows:Array(10001).fill(0)}}))};
  },definition());
  expect(result.issues.some(i=>i.severity==='error'&&i.message.includes('array_slice'))).toBe(true);expect(result.preview.ok).toBe(false);
});
