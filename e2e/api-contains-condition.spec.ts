import { expect, test } from '@playwright/test'
import { resetEditor } from './helpers/editor'
test('literal substring condition survives visual edit, save and reload with shared validation',async({page})=>{
 const api:any={schemaVersion:2,uuid:'literal-contains-condition',module:'test',method:'GET',request:{header:[],query:[],body:[]},blocks:[{uuid:'starter',nextBlock:'rows'},{uuid:'rows',functionName:'list',inputs:{datasource:'Test',table:'helpdesk',fields:['id'],conditions:[{group:false,fieldName:'name',fieldValue:'_%!',conditionType:'EQ'}]},outputs:['datas'],nextBlock:null}],response:{template:'{{blocks.rows.outputs.datas}}'}}
 const state=await resetEditor(page,{apis:[{uuid:api.uuid,name:api.uuid,method:'GET',status:'draft',apiJson:api}]});await page.goto('/#/apis/'+api.uuid);await page.locator('[data-block-uuid="rows"]').click()
 const select=page.locator('select').filter({has:page.locator('option[value="CONTAINS"]')}).first();await select.selectOption('CONTAINS');await page.getByRole('button',{name:'保存',exact:true}).click()
 await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.blocks[1].inputs.conditions).toEqual([{...api.blocks[1].inputs.conditions[0],conditionType:'CONTAINS'}]);await page.reload();await page.locator('[data-block-uuid="rows"]').click();await expect(select).toHaveValue('CONTAINS')
 const result=await page.evaluate(async a=>{const {validateApiJson}=await import('/src/api-builder/validation.ts');const invalid=structuredClone(a);invalid.blocks[1].inputs.conditions[0]={group:false,fieldName:'name',conditionType:'CONTAINS',fieldValue:0};return validateApiJson(invalid)},state.apis.get(api.uuid)?.apiJson);expect(JSON.stringify(result)).toContain('CONTAINS 条件需要非空字符串')
})
