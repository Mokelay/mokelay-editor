import { expect,test } from '@playwright/test';
import { resetEditor } from './helpers/editor';

test('DNS resolver and processable name edit, save and reload without sending preview network traffic',async({page})=>{
 const api={uuid:'organization-dns',schemaVersion:2,module:'organization',fragment:true,params:['name'],blocks:[{uuid:'starter',nextBlock:'dns'},{uuid:'dns',functionName:'dnsLookup',inputs:{resolverRef:'old.txt',name:{template:'{{params.name}}',processors:['domain_normalize']},recordType:'TXT'},outputs:['records','errorCode'],nextBlock:null}],response:{records:{template:'{{blocks.dns.outputs.records}}'}}};
 const state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'域名解析',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});
 await page.goto('/#/apis/organization-dns?fragment=true');await page.locator('[data-block-uuid="dns"]').click();await page.getByTestId('dns-resolverRef').fill('approved.txt');
 const name={template:'_mokelay-verification.{{params.name}}'};await page.getByTestId('dns-name').fill(JSON.stringify(name));await page.getByTestId('dns-name').press('Tab');await page.getByRole('button',{name:'保存',exact:true}).click();
 await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.blocks[1].inputs).toEqual({resolverRef:'approved.txt',name,recordType:'TXT'});
 await page.reload();await page.locator('[data-block-uuid="dns"]').click();await expect(page.getByTestId('dns-name')).toHaveValue(JSON.stringify(name));await expect(page.getByTestId('dns-resolverRef')).toHaveValue('approved.txt');
 const result=await page.evaluate(async saved=>{const {runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');return runDryApiTest(saved,createRequestSnapshot(saved,{header:{},query:{},body:{},params:{name:'example.test'}}));},state.apis.get(api.uuid)!.apiJson);
 expect(result.ok).toBe(false);expect(JSON.stringify(result)).toContain('需要服务端运行上下文');
});
test('shared domain, timezone and scalar collection processors preserve runtime validation in preview',async({page})=>{
 const api={uuid:'organization-pure',schemaVersion:2,module:'organization',fragment:true,params:[{key:'domain',processors:['domain_normalize']},{key:'zone',processors:['timezone_check']},{key:'values',processors:['array_unique']}],blocks:[{uuid:'starter',nextBlock:null}],response:{domain:{template:'{{params.domain}}'},zone:{template:'{{params.zone}}'},values:{template:'{{params.values}}'}}};
 const state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'组织规范化',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]});
 await page.goto('/#/apis/organization-pure?fragment=true');await page.getByRole('button',{name:'Params',exact:true}).click();
 const domain=page.getByTestId('fragment-param-key').first().locator('..').locator('..');await expect(domain.locator('span').filter({hasText:'规范化域名'})).toHaveCount(1);await domain.locator('span').filter({hasText:'规范化域名'}).getByRole('button',{name:'×',exact:true}).click();await domain.locator('select').selectOption('domain_normalize');
 await page.getByRole('button',{name:'保存',exact:true}).click();await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params).toEqual(api.params);await page.reload();
 const results=await page.evaluate(async saved=>{const {runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');return Promise.all([{domain:'BÜCHER.Example.',zone:'America/New_York',values:[0,false,'0',null,0,false]}, {domain:'https://example.test',zone:'UTC',values:[]},{domain:'example.test',zone:'+08:00',values:[]},{domain:'example.test',zone:'UTC',values:[{}]}].map(params=>runDryApiTest(saved,createRequestSnapshot(saved,{header:{},query:{},body:{},params}))));},state.apis.get(api.uuid)!.apiJson);
 expect(results[0]).toMatchObject({ok:true,data:{domain:'xn--bcher-kva.example',zone:'America/New_York',values:[0,false,'0',null]}});expect(results.slice(1).map(r=>r.ok)).toEqual([false,false,false]);
});
test('embedded DNS panel retains templates and honors readonly mode',async({page})=>{
 await resetEditor(page);const api={uuid:'embedded-dns',schemaVersion:2,module:'organization',fragment:true,params:['domain'],blocks:[{uuid:'starter',nextBlock:'dns'},{uuid:'dns',functionName:'dnsLookup',inputs:{resolverRef:'approved.txt',name:{template:'{{params.domain}}',processors:['domain_normalize']},recordType:'TXT'},outputs:['records','errorCode'],nextBlock:null}],response:{records:{template:'{{blocks.dns.outputs.records}}'}}};
 await page.evaluate(async api=>{const vue='/@id/vue',component='/src/api-builder/MApiOrchestrationEditorBlock.vue',store='/src/api-builder/store.ts';const {createApp}=await import(vue),{default:editor}=await import(component),{createDraft}=await import(store);const w=window as any;w.dnsDraft=createDraft(api);const host=document.createElement('div');host.id='dns-harness';host.style.cssText='position:absolute;inset:0;z-index:10000;background:white';document.body.appendChild(host);w.mountDns=(mode:string)=>{w.dnsApp?.unmount();w.dnsApp=createApp(editor,{draft:w.dnsDraft,mode,context:'embedded',onChange:(draft:any)=>{w.dnsDraft=draft;}});w.dnsApp.mount(host);};w.mountDns('edit');},api);
 const editor=page.locator('#dns-harness');await editor.locator('[data-block-uuid="dns"]').click();await editor.getByTestId('dns-resolverRef').fill('approved.new');await expect.poll(()=>page.evaluate(()=>(window as any).dnsDraft.apiJson.blocks[1].inputs)).toEqual({...api.blocks[1].inputs,resolverRef:'approved.new'});await page.evaluate(()=>(window as any).mountDns('readonly'));await editor.locator('[data-block-uuid="dns"]').click();await expect(editor.getByTestId('dns-name')).toBeDisabled();await expect(editor.getByTestId('dns-name')).toHaveValue(JSON.stringify(api.blocks[1].inputs!.name));
});

test('v2 preview preserves omitted members for canonical requests and explicit null false zero or blank values',async({page})=>{
 await resetEditor(page);const results=await page.evaluate(async()=>{
  const {runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');const declarations=[{key:'missing'},{key:'null'},{key:'false'},{key:'zero'},{key:'blank'},{key:'default',processors:[{processor:'default_value',param:[false,'missing']}]}];
  return Promise.all([true,false].map(fragment=>{const api:any={uuid:'absent-values',schemaVersion:2,module:'organization',...(fragment?{fragment:true,params:declarations}:{method:'POST',request:{header:[],query:[],body:declarations}}),blocks:[{uuid:'starter',nextBlock:null}],response:{canonical:{template:fragment?'{{params}}':'{{request.body}}',processors:['canonical_json']}}};const values={null:null,false:false,zero:0,blank:''};return runDryApiTest(api,createRequestSnapshot(api,{header:{},query:{},body:fragment?{}:values,params:fragment?values:{}}));}));
 });for(const result of results)expect(result).toMatchObject({ok:true,data:{canonical:'{"blank":"","default":false,"false":false,"null":null,"zero":0}'}});
});

test('preview defaults consume only a missing leaf and keep invalid parents and unsafe paths as errors',async({page})=>{
 await resetEditor(page);const results=await page.evaluate(async()=>{
  const {runDryApiTest,createRequestSnapshot}=await import('/src/api-builder/dryRun.ts');
  return Promise.all(['params.input.optional','params.absent.optional','params.input.__proto__'].map(path=>{const api:any={uuid:'default-leaf',schemaVersion:2,module:'organization',fragment:true,params:['input'],blocks:[{uuid:'starter',nextBlock:null}],response:{value:{template:'{{'+path+'}}',processors:[{processor:'default_value',param:['fallback','missing']}]}}};return runDryApiTest(api,createRequestSnapshot(api,{header:{},query:{},body:{},params:{input:{}}}));}));
 });expect(results[0]).toMatchObject({ok:true,data:{value:'fallback'}});expect(results.slice(1).map(r=>r.ok)).toEqual([false,false]);
});
