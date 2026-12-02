import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { resetEditor, seedSavedConfig, getSavedBlocks } from './helpers/editor';
test.use({ locale: 'zh-CN' });

test('loads complete method dictionaries, normalizes remote signatures and documents parameter editors', async ({ page }) => {
  await resetEditor(page);
  const result = await page.evaluate(async () => {
    const docs = await import('/src/utils/clientBlockDocs.ts');
    const { resolveActionInputEditor } = await import('/src/actions/editorRegistry.ts');
    const all = docs.getClientBlockDocsSnapshot();
    return {
      missing: all.flatMap(doc => doc.methods.flatMap(method => (method.params ?? []).filter(param => !resolveActionInputEditor(param.editor.type)))),
      form: docs.getClientBlockMethods('MForm'), page: docs.getClientBlockMethods('MPage'),
      legacy: docs.normalizeClientBlockMethods([{ name: ' run ', params: 'value: string' }, { name: 'run' }, null]),
      all: all.flatMap(doc => doc.methods)
    };
  });
  expect(result.missing).toEqual([]);
  expect(result.all.length).toBe(76);
  for (const method of result.all) {
    expect(method.description).not.toBe('');
    expect(method.params).not.toBeNull();
    for (const param of method.params ?? []) {
      expect(param.label).not.toBe(''); expect(param.type).not.toBe(''); expect(param.description).not.toBe('');
    }
  }
  expect(result.page.map(method => method.name)).not.toContain('saveEditor');
  expect(result.legacy).toHaveLength(1);
  expect(result.legacy[0]).toMatchObject({ name: 'run', params: null });
  const document = JSON.parse(readFileSync(resolve(process.cwd(), '../mokelay-server/server/assets/mokelay/pages/block_component_doc_detail.json'), 'utf8'));
  const tables = document.blocks.filter((block: { id: string }) => ['block-doc-detail-methods-table', 'block-doc-detail-method-parameters-table'].includes(block.id));
  tables[0].data.rows = result.form;
  tables[1].data.rows = result.form.flatMap(method => method.params!.map(param => ({ method: method.name, ...param, editorType: param.editor.type })));
  await resetEditor(page, { initialRoute: '/#/pages/method-docs/preview?source=system', seedDefaultPage: false,
    systemPages: [{ uuid: 'method-docs', name: 'Methods', layoutUuid: null, blocks: tables }] });
  await expect(page.getByTestId('advance-table').first()).toContainText('合并指定字段的值');
  await expect(page.getByTestId('advance-table').nth(1)).toContainText('MActionFormValuesEditor');
  await expect(page.getByTestId('advance-table').nth(1)).toContainText('字段赋值');
  await expect(page.getByTestId('advance-table').nth(1)).not.toContainText('[object Object]');
});

test('collects nested layout targets without treating business records or remote pages as Blocks', async ({ page }) => {
  await resetEditor(page);
  const result = await page.evaluate(async () => {
    const { collectActionBlocks } = await import('/src/actions/blocks.ts');
    return collectActionBlocks([
      { id: 'layout', type: 'MLayoutGrid', data: { areas: [{ blocks: [{ id: 'nested', type: 'MButton', data: { label: 'Nested' } }] }] } },
      { id: 'form', type: 'MForm', data: { items: [{ variableName: 'name', labelName: 'Name', editor: { id: 'field', type: 'MInput', data: {} } }], values: { fake: { id: 'fake', type: 'MInput', data: {} } } } },
      { id: 'state', type: 'MPageState', data: { initialState: { id: 'fake2', type: 'MInput', data: {} } } },
      { id: 'remote', type: 'MPage', data: { pageUUID: 'remote-id' } },
      { id: 'paragraph', type: 'paragraph', data: { text: 'Text' } }
    ]).map(block => ({ id: block.blockId, path: block.path }));
  });
  expect(result.map(block => block.id)).toEqual(['layout', 'nested', 'form', 'field', 'state', 'remote', 'paragraph']);
  expect(result.find(block => block.id === 'field')?.path).toContain('Name');
});

const form = { id: 'form', type: 'MForm', data: { items: [
  { variableName: 'note', labelName: '业务备注', fieldDataType: 'string', editor: { id: 'note', type: 'MInput', data: { placeholder: '填写备注' }, events: [{ event: 'change', actions: [{ uuid: 'danger', action: 'execute_ds', inputs: { dsConfig: { type: 'API', path: '/should-not-run' } } }] }] } },
  { variableName: 'amount', labelName: '金额', fieldDataType: 'number', editor: { id: 'amount', type: 'MInput', data: {} } },
  { variableName: 'kind', labelName: '类型', fieldDataType: 'string', editor: { id: 'kind', type: 'MSelectField', data: { options: [{ label: 'A', value: 'a' }] } } }
] } };
const input = (page: import('@playwright/test').Page, path: string) => page.locator(`[data-value-path="${path}"]`).first();

test('selects Blocks and methods, edits target fields and retains arguments while switching', async ({ page }) => {
  let businessRequests = 0;
  page.on('request', request => { if (request.url().includes('/should-not-run')) businessRequests++; });
  await resetEditor(page);
  await seedSavedConfig(page, { blocks: [form, { id: 'no-methods', type: 'MHeading', data: { text: 'Title' } },
    { id: 'actions', type: 'MActionEditor', data: { value: [{ uuid: 'call', action: 'call_block_method', inputs: {} }] } }] });
  await page.getByTestId('m-action-editor-open').click();
  const blocks = page.getByTestId('m-action-event-block');
  const methods = page.getByTestId('m-action-method');
  await expect(methods).toBeDisabled();
  await blocks.selectOption('form');
  await expect(methods).toHaveValue('');
  await expect(methods.locator('option[value=setValues]')).toContainText('设置表单值');
  await methods.selectOption('setValues');
  await input(page, 'inputs/args/values').getByTestId('action-value-set').click();
  const fields = page.getByTestId('action-target-form-fields');
  await expect(fields).toContainText('业务备注');
  await expect(fields).toContainText('金额');
  await input(page, 'inputs/args/values/note').getByTestId('action-value-set').click();
  await input(page, 'inputs/args/values/note').getByPlaceholder('填写备注').fill('业务赋值');
  await input(page, 'inputs/args/values/amount').getByTestId('action-value-set').click();
  await input(page, 'inputs/args/values/amount').getByTestId('action-value-number').fill('0');
  await input(page, 'inputs/args/values/kind').getByTestId('action-value-set').click();
  await input(page, 'inputs/args/values/kind').locator('select').selectOption('a');
  await expect(page.getByTestId('action-value-kind')).toHaveCount(0);
  await methods.selectOption('getData');
  await expect(page.getByTestId('action-method-arguments')).toContainText('额外参数');
  await blocks.selectOption('no-methods');
  await expect(page.getByTestId('call-block-method-inputs')).toContainText('没有可调用的方法');
  await expect(methods).toHaveValue('getData');
  await expect(methods.locator('option[value=getData]')).toContainText('保留原值');
  await blocks.selectOption('form');
  await methods.selectOption('setValues');
  await expect(input(page, 'inputs/args/values/note').getByPlaceholder('填写备注')).toHaveValue('业务赋值');
  await page.getByTestId('m-action-editor-close').click();
  await page.getByTestId('save-button').click();
  expect((await getSavedBlocks(page)).find(block => block.id === 'actions')!.data!.value[0].inputs).toEqual({ blockId: 'form', method: 'setValues', args: { values: { note: '业务赋值', amount: 0, kind: 'a' } } });
  expect(businessRequests).toBe(0);
});

test('edits per-field options, whole-object templates and rejects wrong target field types without writing defaults', async ({ page }) => {
  await resetEditor(page);
  const original = { blockId: 'form', method: 'setValues', values: { note: 'Keep', untouched: false } };
  await seedSavedConfig(page, { blocks: [form, { id: 'actions', type: 'MActionEditor', data: { value: [
    { uuid: 'call', action: 'call_block_method', inputs: original }
  ] } }] });
  await page.getByTestId('m-action-editor-open').click();
  await expect(input(page, 'inputs/values/amount')).toContainText('未设置');
  await page.getByTestId('m-action-editor-close').click();
  await page.getByTestId('save-button').click();
  expect((await getSavedBlocks(page)).find(block => block.id === 'actions')!.data!.value[0].inputs).toEqual(original);
  await page.getByTestId('m-action-editor-open').click();
  await page.getByTestId('m-action-inputs-json-toggle').click();
  await page.getByTestId('m-action-inputs').fill(JSON.stringify({ ...original, values: { note: false } }));
  await expect(page.getByTestId('action-inputs-form')).toContainText('类型不匹配');
  await input(page, 'inputs/values').locator(':scope > .action-value__heading').getByTestId('action-value-source').click();
  await input(page, 'inputs/values').locator(':scope > textarea').fill('{{event.values}}');
  await page.getByTestId('m-action-method').selectOption('reset');
  await expect(input(page, 'inputs/values').locator(':scope > textarea')).toHaveValue('{{event.values}}');
  await page.getByTestId('m-action-method').selectOption('setFieldOptions');
  await input(page, 'inputs/options/kind').getByTestId('action-value-set').click();
  const json = input(page, 'inputs/options/kind').locator(':scope > .action-value__json');
  await json.locator('summary').click();
  await json.locator('textarea').fill('[{"label":"业务选项","value":"business"}]');
  await page.getByTestId('m-action-editor-close').click();
  await page.getByTestId('save-button').click();
  expect((await getSavedBlocks(page)).find(block => block.id === 'actions')!.data!.value[0].inputs).toEqual({ blockId: 'form', method: 'setFieldOptions', values: { template: '{{event.values}}' }, options: { kind: [{ label: '业务选项', value: 'business' }] } });
});

test('keeps the dedicated panel usable in narrow dark English mode', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await resetEditor(page);
  await seedSavedConfig(page, { blocks: [form, { id: 'actions', type: 'MActionEditor', data: { value: [
    { uuid: 'call', action: 'call_block_method', inputs: { blockId: 'form', method: 'setValues', args: { values: { note: 'Draft' } } } }
  ] } }] });
  await page.evaluate(async () => {
    document.documentElement.classList.add('dark');
    const { i18n } = await import('/src/i18n.ts'); i18n.setLocale('en');
  });
  await page.getByTestId('m-action-editor-open').click();
  await expect(page.getByTestId('m-action-method').locator('option:checked')).toHaveText('Set form values (setValues)');
  await expect(page.getByTestId('call-block-method-inputs')).toContainText('Target Block');
  expect(await page.getByTestId('action-inputs-form').evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  await page.getByTestId('action-block-search').fill('note');
  await expect(page.getByTestId('m-action-event-block').locator('option[value=note]')).toHaveCount(1);
  await expect(page.getByTestId('m-action-event-block')).toHaveValue('form');
  await page.getByTestId('action-block-search').fill('');
  await page.screenshot({ path: '/tmp/mokelay-call-block-method-mobile.png' });
});
