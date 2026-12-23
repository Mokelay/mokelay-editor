import {expect,test} from '@playwright/test'
import {resetEditor} from './helpers/editor'

test('Document processors save and reload including the copy rule, binary codec and isolated CRDT mode',async({page})=>{
  const api={uuid:'document-content',schemaVersion:2,module:'docs',fragment:true,
    params:[
      {key:'copy',processors:[{processor:'crdt_reset',param:{regenerate:true,mapping:[]}}]},
      {key:'merge',processors:['crdt_merge']},
      {key:'diff',processors:['crdt_diff']},
      {key:'text',processors:[{processor:'content_text_projection',param:{maxCodepoints:150}}]},
      {key:'blocks',processors:['content_block_projection']},
      {key:'binary',processors:[{processor:'binary_codec',param:{from:'base64',to:'bytes',maxBytes:16777216}}]},
    ],blocks:[{uuid:'starter',nextBlock:null}],response:{template:'{{params.copy}}'}}
  const state=await resetEditor(page,{apis:[{uuid:api.uuid,name:'正文协作',fragment:true,method:'FRAGMENT',status:'draft',apiJson:api}]})
  await page.goto('/#/apis/document-content?fragment=true')
  const open=async()=>page.getByRole('button',{name:'Params',exact:true}).click()
  await open()
  await expect(page.getByTestId('crdt-regenerate')).toBeChecked()
  await expect(page.getByTestId('codec-from')).toHaveValue('base64')
  await page.getByTestId('projection-limit').fill('123')
  await page.getByTestId('projection-limit').blur()
  await page.getByRole('button',{name:'保存',exact:true}).click()
  await expect.poll(()=>state.apis.get(api.uuid)?.apiJson.params[3].processors[0].param.maxCodepoints).toEqual(123)
  await page.reload()
  await open()
  await expect(page.getByTestId('projection-limit')).toHaveValue('123')
  await expect(page.getByTestId('codec-budget')).toHaveValue('16777216')
  const sample=await page.evaluate(async()=>{
    const {contentTextProjection}=await import('/src/api-builder/generated/contentText.ts')
    const {contentBlockProjection}=await import('/src/api-builder/generated/contentBlocks.ts')
    const {binaryCodec}=await import('/src/api-builder/valueTransforms.ts')
    const doc={schema_version:1,blocks:[{type:'paragraph',id:crypto.randomUUID(),text:'hello 🌐'},{type:'mention',id:crypto.randomUUID(),target_id:crypto.randomUUID()}]}
    return {text:contentTextProjection(doc,[]),second:contentBlockProjection(doc,[]).document.blocks[1],
      bytes:[...binaryCodec('AAA=',{from:'base64',to:'bytes'}) as Uint8Array]}
  })
  expect(sample).toMatchObject({text:'hello 🌐',second:{type:'paragraph',text:'[受限内容]'},bytes:[0,0]})
})
