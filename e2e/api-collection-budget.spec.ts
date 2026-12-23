import {expect,test} from '@playwright/test';
import {resetEditor} from './helpers/editor';

test('four explicit collection budgets edit/save/reload without losing projection or filter Schema and preview all 5000 identities',async({page})=>{
 const api={uuid:'bounded-group-identities',schemaVersion:2,module:'messenger',fragment:true,params:[{key:'rows',processors:[
  {processor:'array_map',param:'/id' as unknown},
  {processor:'array_unique',param:{maxItems:1000} as unknown},
  {processor:'array_sort',param:{keys:[{pointer:'',type:'integer',direction:'desc'}]} as unknown},
  {processor:'array_filter',param:{type:'string',pattern:'^9007'} as unknown},
 ]}],blocks:[{uuid:'starter',nextBlock:null}],response:{rows:{template:'{{params.rows}}'}}};
 const state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'完整成员集合',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});
 await page.goto('/#/apis/'+api.uuid+'?fragment=true');await page.getByRole('button',{name:'Params',exact:true}).click();
 await expect(page.getByTestId('collection-max-items')).toHaveCount(4);
 for(let i=0;i<4;i++){await page.getByTestId('collection-max-items').nth(i).fill('5000');await page.getByTestId('collection-max-items').nth(i).press('Tab')}
 await page.getByTestId('projection-pointer').fill('/public_id');await page.getByTestId('projection-pointer').press('Tab');
 await page.getByTestId('schema-type').selectOption('number');await page.getByTestId('schema-type').selectOption('string');
 await page.getByRole('button',{name:'保存',exact:true}).click();
 const expected=[{processor:'array_map',param:{projection:'/public_id',maxItems:5000}},{processor:'array_unique',param:{maxItems:5000}},{processor:'array_sort',param:{keys:[{pointer:'',type:'integer',direction:'desc'}],maxItems:5000}},{processor:'array_filter',param:[{type:'string',pattern:'^9007'},{maxItems:5000}]}];
 await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params[0].processors).toEqual(expected);
 await page.reload();await page.getByRole('button',{name:'Params',exact:true}).click();
 for(let i=0;i<4;i++)await expect(page.getByTestId('collection-max-items').nth(i)).toHaveValue('5000');
 await expect(page.getByTestId('projection-pointer')).toHaveValue('/public_id');await expect(page.getByTestId('schema-type')).toHaveValue('string');
 const result=await page.evaluate(async saved=>{
  const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');
  const rows=Array.from({length:5000},(_,i)=>({public_id:(9007199254740993n+BigInt(i)).toString()}));
  return runDryApiTest(saved,createRequestSnapshot(saved,{params:{rows}}));
 },state.apis.get(api.uuid)!.apiJson);
 expect(result).toMatchObject({ok:true,data:{rows:Array.from({length:5000},(_,i)=>(9007199254740993n+BigInt(4999-i)).toString())}});
});

test('filter element maxItems remains separate from its collection budget after visual roundtrip',async({page})=>{
 const schema={type:'array',maxItems:1,items:{type:'integer'}};
 const api={uuid:'bounded-filter-schema',schemaVersion:2,module:'calc',fragment:true,params:[{key:'rows',processors:[{processor:'array_filter',param:[schema,{maxItems:5000}]}]}],blocks:[{uuid:'starter',nextBlock:null}],response:{rows:{template:'{{params.rows}}'}}};
 const state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'元素与集合分层预算',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});
 await page.goto('/#/apis/'+api.uuid+'?fragment=true');await page.getByRole('button',{name:'Params',exact:true}).click();
 await page.getByTestId('collection-max-items').fill('4000');await page.getByTestId('collection-max-items').press('Tab');await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params[0].processors[0].param).toEqual([schema,{maxItems:4000}]);
 await page.reload();await page.getByRole('button',{name:'Params',exact:true}).click();await expect(page.getByTestId('collection-max-items')).toHaveValue('4000');
 const result=await page.evaluate(async saved=>{const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');return runDryApiTest(saved,createRequestSnapshot(saved,{params:{rows:[[1],[1,2],[]]}}));},state.apis.get(api.uuid)!.apiJson);
 expect(result).toMatchObject({ok:true,data:{rows:[[1],[]]}});
});

test('browser preview enforces default, hard and byte bounds and never accepts a template-created larger budget',async({page})=>{
 await resetEditor(page);
 const result=await page.evaluate(async()=>{
  const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');
  const run=(processor:unknown,rows:unknown[],config:unknown={})=>{
   const api={uuid:'budget-errors',schemaVersion:2,module:'calc',fragment:true,params:['config',{key:'rows',processors:[processor]}],blocks:[{uuid:'starter',nextBlock:null}],response:{rows:{template:'{{params.rows}}'}}};
   return runDryApiTest(api as never,createRequestSnapshot(api as never,{params:{rows,config}}));
  };
  const ids=Array.from({length:1001},(_,i)=>String(i));
  return Promise.all([
   run({processor:'array_unique'},ids),
   run({processor:'array_unique',param:{maxItems:10001}},[]),
   run({processor:'array_map',param:{template:'{{params.config}}'}},ids,{projection:'',maxItems:5000}),
   run({processor:'array_map',param:{projection:'',maxItems:5000}},Array.from({length:5000},()=> 'x'.repeat(600))),
  ]);
 });
 expect(result.map(item=>item.ok)).toEqual([false,false,false,false]);
});

test('flatten budget and composite key pointers edit/save/reload with first-object identity and no tuple collisions',async({page})=>{
 const api={uuid:'keyed-source-union',schemaVersion:2,module:'messenger',fragment:true,params:[{key:'groups',processors:[{processor:'array_flatten',param:{maxItems:1000}},{processor:'array_unique',param:{maxItems:1000} as unknown}]}],blocks:[{uuid:'starter',nextBlock:null}],response:{rows:{template:'{{params.groups}}'}}};
 const state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'来源集合去重',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});
 await page.goto('/#/apis/'+api.uuid+'?fragment=true');await page.getByRole('button',{name:'Params',exact:true}).click();
 for(let i=0;i<2;i++){await page.getByTestId('collection-max-items').nth(i).fill('5000');await page.getByTestId('collection-max-items').nth(i).press('Tab')}
 await page.getByTestId('collection-key-pointers').fill('/tenant_id\n/member_id');await page.getByTestId('collection-key-pointers').press('Tab');await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params[0].processors).toEqual([{processor:'array_flatten',param:{maxItems:5000}},{processor:'array_unique',param:{maxItems:5000,keyPointers:['/tenant_id','/member_id']}}]);
 await page.reload();await page.getByRole('button',{name:'Params',exact:true}).click();await expect(page.getByTestId('collection-key-pointers')).toHaveValue('/tenant_id\n/member_id');
 const result=await page.evaluate(async saved=>{const{runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');return runDryApiTest(saved,createRequestSnapshot(saved,{params:{groups:[[{tenant_id:'a:b',member_id:'c',label:'first'}],[{tenant_id:'a:b',member_id:'c',label:'duplicate'},{tenant_id:'a',member_id:'b:c',label:'distinct'}]]}}));},state.apis.get(api.uuid)!.apiJson);
 expect(result).toMatchObject({ok:true,data:{rows:[{tenant_id:'a:b',member_id:'c',label:'first'},{tenant_id:'a',member_id:'b:c',label:'distinct'}]}});
 const unsafe=await page.evaluate(async()=>{
  const{uniqueByPointers}=await import('/src/api-builder/generated/arrayUnique.ts');const{flattenArray}=await import('/src/api-builder/generated/arrayFlatten.ts');let calls=0;const object=Object.defineProperty({},'id',{get(){calls++;return'bad'},enumerable:true});
  let accessorRejected=false,overflowRejected=false;try{uniqueByPointers([object],['/id'],5000)}catch{accessorRejected=true}try{flattenArray([[0],Array.from({length:5000},()=>0)],5000)}catch{overflowRejected=true}return{calls,accessorRejected,overflowRejected};
 });
 expect(unsafe).toEqual({calls:0,accessorRejected:true,overflowRejected:true});
});
