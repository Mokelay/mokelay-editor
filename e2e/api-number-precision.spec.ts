import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';

test('number precision mode edits, saves and reloads without changing legacy definitions', async ({page}) => {
 const api:any={uuid:'number-preview',schemaVersion:2,module:'organization',fragment:true,params:[{key:'value',processors:['number_check']}],blocks:[{uuid:'starter',nextBlock:null}],response:{template:'{{params.value}}'}};
 const state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'数字精度',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});
 await page.goto('/#/apis/number-preview?fragment=true');await page.getByRole('button',{name:'Params',exact:true}).click();
 await page.getByRole('button',{name:'保存',exact:true}).click();await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params).toEqual(api.params);
 const row=page.getByTestId('fragment-param-key').first().locator('..').locator('..');
 await row.locator('span').filter({hasText:'数字格式'}).getByRole('button',{name:'×',exact:true}).click();await row.locator('select').selectOption('number_check');
 await expect(page.getByTestId('number-check-mode')).toHaveValue('json-safe');
 await page.getByTestId('number-check-mode').selectOption('legacy');await page.getByTestId('number-check-mode').selectOption('json-safe');
 await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params).toEqual([{key:'value',processors:[{processor:'number_check',param:{mode:'json-safe'}}]}]);
 await page.reload();await page.getByRole('button',{name:'Params',exact:true}).click();await expect(page.getByTestId('number-check-mode')).toHaveValue('json-safe');
 const results=await page.evaluate(async saved=>{
  const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');
  async function preview(value:unknown,mode:'legacy'|'json-safe') { const api=structuredClone(saved);api.params=[{key:'value',processors:[{processor:'number_check',param:{mode}}]}];return runDryApiTest(api,createRequestSnapshot(api,{params:{value}})); }
  return {strict:await Promise.all(['0.1','1.2300e2','9007199254740993','0.10000000000000000001',false,null,'', '0x10'].map(v=>preview(v,'json-safe'))),legacy:await Promise.all(['0x10','9007199254740993',false,null,'', ' '].map(v=>preview(v,'legacy')))};
 },state.apis.get(api.uuid)!.apiJson);
 expect(results.strict.map(r=>r.ok)).toEqual([true,true,false,false,false,false,false,false]);expect(results.strict[0]).toMatchObject({data:'0.1'});
 expect(results.legacy.map(r=>r.ok)).toEqual([true,true,false,false,false,false]);
});
