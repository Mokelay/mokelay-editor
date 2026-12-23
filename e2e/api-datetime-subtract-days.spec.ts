import {expect,test} from '@playwright/test';
import {resetEditor} from './helpers/editor';

test('fixed UTC days and a days template edit, save, reload and retain database microseconds',async({page})=>{
 const api={uuid:'fixed-day-threshold',schemaVersion:2,module:'messenger',fragment:true,params:['days',{key:'at',processors:[{processor:'datetime_normalize',param:{offsetSeconds:0} as unknown}]}],blocks:[{uuid:'starter',nextBlock:null}],response:{cutoff:{template:'{{params.at}}'}}};
 const state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'当前保留策略阈值',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});
 await page.goto('/#/apis/'+api.uuid+'?fragment=true');await page.getByRole('button',{name:'Params',exact:true}).click();
 await page.getByTestId('datetime-shift-mode').selectOption('days');
 await page.getByTestId('datetime-subtract-days').fill('{"template":"{{params.days}}"}');await page.getByTestId('datetime-subtract-days').press('Tab');
 await page.getByTestId('datetime-precision').selectOption('microsecond');
 await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params[1].processors[0].param).toEqual({subtractDays:{template:'{{params.days}}'},precision:'microsecond'});
 await page.reload();await page.getByRole('button',{name:'Params',exact:true}).click();
 await expect(page.getByTestId('datetime-subtract-days')).toHaveValue('{"template":"{{params.days}}"}');await expect(page.getByTestId('datetime-offset')).toHaveCount(0);
 const result=await page.evaluate(async saved=>{const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');return runDryApiTest(saved,createRequestSnapshot(saved,{params:{at:'2026-03-08T07:30:00.123456Z',days:1}}));},state.apis.get(api.uuid)!.apiJson);
 expect(result).toMatchObject({ok:true,data:{cutoff:'2026-03-07T07:30:00.123456Z'}});
 await page.getByTestId('datetime-shift-mode').selectOption('minutes');
 await page.getByTestId('datetime-subtract-minutes').fill('17');await page.getByTestId('datetime-subtract-minutes').press('Tab');
 await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params[1].processors[0].param).toEqual({subtractMinutes:17,precision:'microsecond'});
 await page.reload();await page.getByRole('button',{name:'Params',exact:true}).click();
 await expect(page.getByTestId('datetime-subtract-minutes')).toHaveValue('17');
 await page.getByTestId('datetime-shift-mode').selectOption('seconds');await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params[1].processors[0].param).toEqual({offsetSeconds:0,precision:'microsecond'});
});

test('browser validation shares static and output bounds for day subtraction',async({page})=>{
 await resetEditor(page);
 const result=await page.evaluate(async()=>{
  const{normalizeTime,validateDatetimeOptions}=await import('/src/api-builder/generated/normalizedTime.ts');
  const rejected=[{subtractDays:-1},{subtractDays:1.5},{subtractDays:1,offsetSeconds:0},{subtractDays:Number.MAX_SAFE_INTEGER}].map(param=>{try{validateDatetimeOptions(param);return false}catch{return true}});
  let overflow=false;try{normalizeTime(new Date(-8640000000000000),{subtractDays:1,precision:'nanosecond'})}catch{overflow=true}
  return{rejected,overflow,exact:normalizeTime('1969-12-31T23:59:59.999999999Z',{subtractDays:1,precision:'nanosecond'})};
 });
 expect(result).toEqual({rejected:[true,true,true,true],overflow:true,exact:'1969-12-30T23:59:59.999999999Z'});
});
