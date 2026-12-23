import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';

test('URL query and remaining seconds visually edit, save, reload and preview the saved configuration',async({page})=>{
 const api={uuid:'native-pure-primitives',schemaVersion:2,module:'auth',fragment:true,params:[{key:'url',processors:[{processor:'url_query',param:{query:{state:'initial'}}}]},{key:'expires',processors:[{processor:'datetime_diff',param:{from:'2026-01-01T00:00:00Z'}}]}],blocks:[{uuid:'starter',nextBlock:null}],response:{url:{template:'{{params.url}}'},seconds:{template:'{{params.expires}}'}}};
 const state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'地址与时间计算',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});
 await page.goto('/#/apis/native-pure-primitives?fragment=true');await page.getByRole('button',{name:'Params',exact:true}).click();
 await page.getByTestId('url-query-value').fill('123');await page.getByTestId('url-query-value').press('Tab');
 await page.getByTestId('url-query-add').click();await page.getByTestId('url-query-key').nth(1).fill('code');await page.getByTestId('url-query-key').nth(1).press('Tab');
 await page.getByTestId('url-query-value').nth(1).fill('中文 &=#');await page.getByTestId('url-query-value').nth(1).press('Tab');
 await page.getByTestId('datetime-diff-from').fill('2026-03-08T01:59:59-05:00');await page.getByTestId('datetime-diff-from').press('Tab');
 await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params[0].processors[0].param).toEqual({query:{state:'123',code:'中文 &=#'}});
 await page.reload();await page.getByRole('button',{name:'Params',exact:true}).click();await expect(page.getByTestId('url-query-value').first()).toHaveValue('123');await expect(page.getByTestId('datetime-diff-from')).toHaveValue('2026-03-08T01:59:59-05:00');
 const result=await page.evaluate(async saved=>{const {runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');return runDryApiTest(saved,createRequestSnapshot(saved,{header:{},query:{},body:{},params:{url:'https://app.example.test/callback?fixed=1',expires:'2026-03-08T03:00:01-04:00'}}));},state.apis.get(api.uuid)!.apiJson);
 expect(result).toMatchObject({ok:true,data:{seconds:2}});const url=new URL((result.data as any).url);expect(url.searchParams.get('code')).toBe('中文 &=#');expect(url.searchParams.get('state')).toBe('123');expect(url.searchParams.get('fixed')).toBe('1');expect(url.hash).toBe('');
});

test('preview rejects query replacement, invalid dates and ignored extra configuration',async({page})=>{
 await resetEditor(page);
 const results=await page.evaluate(async()=>{
  const {runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');
  return Promise.all([
   ['url_query',{query:{code:'new'}},'https://app.example.test/?c%6fde=old'],
   ['url_query',{query:{code:'new'},ignored:true},'https://app.example.test/'],
   ['datetime_diff',{from:'2026-02-30T00:00:00Z'},'2026-03-01T00:00:00Z'],
  ].map(async([processor,param,value])=>{const api={uuid:'invalid-pure',schemaVersion:2,module:'auth',fragment:true,params:[{key:'value',processors:[{processor,param}]}],blocks:[{uuid:'starter',nextBlock:null}],response:{value:{template:'{{params.value}}'}}};return runDryApiTest(api as any,createRequestSnapshot(api as any,{header:{},query:{},body:{},params:{value}}));}));
 });expect(results.map(r=>r.ok)).toEqual([false,false,false]);
});
