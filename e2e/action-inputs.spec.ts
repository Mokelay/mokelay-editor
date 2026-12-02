import { expect, test, type Page } from '@playwright/test';
import { getSavedBlocks, openToolEventsPanel, resetEditor, seedSavedConfig, switchLocaleToChinese } from './helpers/editor';

test.use({ locale: 'zh-CN' });
const field = (page: Page, path: string) => page.locator(`[data-value-path="${path}"]`).first();
async function setSource(page: Page, path: string, source: 'fixed' | 'template') {
  const button = field(page, path).locator(':scope > .action-value__heading [data-testid=action-value-source]');
  if ((await button.getAttribute('data-source')) !== source) await button.click();
}
const type = (page: Page, path: string) => field(page, path).locator(':scope > .action-value__heading [data-testid=action-value-type]');
async function setParameter(page: Page, path: string) {
  await field(page, path).locator(':scope > .action-value__heading [data-testid=action-value-set]').click();
}
async function jsonValue(page: Page, path: string, value: unknown) {
  const editor = field(page, path);
  const inline = editor.locator(':scope > .action-json-editor textarea');
  if (await inline.count()) { await inline.fill(JSON.stringify(value)); return; }
  const details = editor.locator(':scope > .action-value__json');
  if ((await details.getAttribute('open')) === null) await details.locator('summary').click();
  await details.locator('textarea').fill(JSON.stringify(value));
}
const primitive = (page: Page, path: string) => field(page, path).locator(':scope > input');
async function seed(page: Page, actions: object[], blocks: object[] = []) {
  await resetEditor(page);
  await seedSavedConfig(page, { blocks: [...blocks, { id: 'actions', type: 'MActionEditor', data: { value: actions } }] });
  await page.getByTestId('m-action-editor-open').click();
}
async function save(page: Page) {
  await page.getByTestId('m-action-editor-close').click();
  await page.getByTestId('save-button').click();
  return (await getSavedBlocks(page)).find(block => block.id === 'actions')!.data!.value as Array<{ inputs: Record<string, any> }>;
}
const state = { id: 'state', type: 'MPageState', data: { initialState: { source: { id: 'saved-record', version: 0 } }, visibleInPreview: true } };
const action = (inputs: object, uuid = 'step') => ({ uuid, action: 'call_block_method', alias: '编辑状态', inputs });

test('preserves absent, null, false, zero and unknown fields while saving only changed inputs', async ({ page }) => {
  const inputs = { blockId: '', reason: '', confirmBeforeClose: false, result: null, custom: { zero: 0, empty: '', object: {}, array: [] } };
  await seed(page, [{ uuid: 'close', action: 'close_dialog', inputs }]);
  await expect(type(page, 'inputs/confirmTitle')).toHaveText('string');
  await expect(field(page, 'inputs/confirmTitle')).toContainText('未设置');
  await expect(page.getByTestId('action-value-kind')).toHaveCount(0);
  await expect(type(page, 'inputs/result')).toHaveText('unknown');
  await expect(field(page, 'inputs/result')).toContainText('null');
  expect((await save(page))[0].inputs).toEqual(inputs);
  await page.getByTestId('m-action-editor-open').click();
  await field(page, 'inputs/reason').getByTestId('action-value-remove').click();
  await setParameter(page, 'inputs/confirmTitle');
  await primitive(page, 'inputs/confirmTitle').fill('关闭之前');
  const updated = (await save(page))[0].inputs;
  expect(updated).toEqual({ ...inputs, confirmTitle: '关闭之前', reason: undefined });
  expect(updated).not.toHaveProperty('reason');
  expect(updated).not.toHaveProperty('confirmContent');
});

test('edits nested objects and arrays, templates and processors without changing the Action value format', async ({ page }) => {
  await seed(page, [{ uuid: 'custom', action: 'extension_action', inputs: { payload: { obsolete: 'remove me', list: ['first'], expression: { template: '{{event.value}}', processors: [{ processor: 'trim' }] } } } }]);
  await expect(page.getByTestId('action-inputs-form')).toContainText('尚未登记');
  const payload = field(page, 'inputs/payload');
  await payload.locator(':scope > [data-object-key=obsolete] > .action-value__entry-heading button').click();
  await payload.locator(':scope > .action-value__add [data-testid=action-new-key]').fill('count');
  await payload.locator(':scope > .action-value__add [data-testid=action-new-value]').fill('0');
  await payload.locator(':scope > .action-value__add [data-testid=action-add-key]').click();
  const list = field(page, 'inputs/payload/list');
  await list.locator(':scope > .action-value__add [data-testid=action-new-value]').fill('false');
  await list.locator(':scope > .action-value__add [data-testid=action-add-item]').click();
  await list.locator(':scope > [data-array-index="0"] > .action-value__entry-heading button').click();
  await field(page, 'inputs/payload/expression').getByTestId('action-template').fill('{{event.other}}');
  await field(page, 'inputs/payload/expression').getByTestId('action-template-processors').click();
  await expect(page.getByTestId('datasource-processor-item-0')).toBeVisible();
  await page.getByTestId('datasource-processor-select').selectOption('trim');
  await page.getByTestId('datasource-processor-add').click();
  await page.getByTestId('datasource-processor-apply').click();
  expect((await save(page))[0].inputs.payload).toEqual({ list: [false], count: 0, expression: { template: '{{event.other}}', processors: [{ processor: 'trim' }, 'trim'] } });
});

test('keeps invalid JSON drafts across nodes, zoom, other edits and reopening the dialog', async ({ page }) => {
  await seed(page, [action({ blockId: 'state', method: 'merge', args: { value: { record: 1 } } }), { uuid: 'other', action: 'confirm', inputs: { title: 'other' } }], [state]);
  await page.getByTestId('m-action-inputs-json-toggle').click();
  const unfinished = '{"blockId": "unfinished';
  await page.getByTestId('m-action-inputs').fill(unfinished);
  await expect(page.getByTestId('action-inputs-form')).toContainText('尚未保存');
  await page.getByTestId('m-action-zoom-out').click();
  await page.getByTestId('m-action-method').selectOption('getData');
  await expect(page.getByTestId('m-action-inputs')).toHaveValue(unfinished);
  await page.locator('.vue-flow__node').filter({ hasText: 'other' }).click();
  await page.locator('.vue-flow__node').filter({ hasText: '编辑状态' }).click();
  await expect(page.getByTestId('m-action-inputs')).toHaveValue(unfinished);
  const saved = await save(page);
  expect(saved[0].inputs.method).toBe('getData');
  expect(saved[0].inputs.args).toEqual({ value: { record: 1 } });
  await page.getByTestId('m-action-editor-open').click();
  await page.getByTestId('m-action-inputs-json-toggle').click();
  await expect(page.getByTestId('m-action-inputs')).toHaveValue(unfinished);
});

test('generates method argument forms, keeps old direct paths, and retains parameters on method changes', async ({ page }) => {
  await seed(page, [action({ blockId: 'state', method: 'merge', value: { record: { template: '{{event}}' } }, extra: 0 })], [state]);
  const args = page.getByTestId('action-method-arguments');
  await expect(args).toContainText('兼容直接参数');
  await expect(args.locator('[data-action-input=value]').first()).toBeVisible();
  await field(page, 'inputs/value/record').getByTestId('action-template').fill('{{event.values}}');
  await page.getByTestId('m-action-method').selectOption('setValue');
  await expect(args.locator('[data-action-input=path]')).toBeVisible();
  await expect(args).toContainText('额外参数');
  await setParameter(page, 'inputs/path');
  await primitive(page, 'inputs/path').fill('record');
  let saved = (await save(page))[0].inputs;
  expect(saved).toEqual({ blockId: 'state', method: 'setValue', value: { record: { template: '{{event.values}}' } }, path: 'record', extra: 0 });
  await page.getByTestId('m-action-editor-open').click();
  await page.getByTestId('m-action-add-call_block_method').click();
  await page.getByTestId('m-action-event-block').selectOption('state');
  await page.getByTestId('m-action-method').selectOption('setValue');
  await setParameter(page, 'inputs/args/path');
  await primitive(page, 'inputs/args/path').fill('status');
  await jsonValue(page, 'inputs/args/value', false);
  saved = (await save(page))[1].inputs;
  expect(saved).toEqual({ blockId: 'state', method: 'setValue', args: { path: 'status', value: false } });
});

test('edits screenshot-style MPageState.merge value.record, reloads and executes the exact template', async ({ page }) => {
  await resetEditor(page);
  await seedSavedConfig(page, { blocks: [state, { id: 'merge', type: 'MButton', data: { label: '合并记录' }, events: [{ event: 'click', actions: [action({ blockId: 'state', method: 'merge', value: { record: { template: '{{event}}' } } })] }] }] });
  await switchLocaleToChinese(page);
  const events = await openToolEventsPanel(page, 'editor-tool-MButton');
  await events.getByTestId('tool-event-actions-0').getByTestId('m-action-editor-open').click();
  await field(page, 'inputs/value/record').getByTestId('action-template').fill('{{blocks.state.source}}');
  await page.screenshot({ path: '/tmp/mokelay-action-inputs-merge.png' });
  await field(page, 'inputs/value/record').getByTestId('action-template-processors').click();
  await expect(page.getByTestId('datasource-processor-dialog')).toBeVisible();
  await page.getByTestId('datasource-processor-cancel').click();
  await page.getByTestId('m-action-editor-close').click();
  await events.getByTestId('tool-events-close').click();
  await page.getByTestId('save-button').click();
  const saved = (await getSavedBlocks(page)).find(block => block.id === 'merge')!;
  expect(saved.events![0].actions[0].inputs).toEqual({ blockId: 'state', method: 'merge', value: { record: { template: '{{blocks.state.source}}' } } });
  await page.reload();
  await page.getByTestId('preview-button').click();
  await page.getByTestId('merge').click();
  await expect(page.getByTestId('m-page-state-json')).toContainText('"record": {');
  await expect(page.getByTestId('m-page-state-json')).toContainText('"id": "saved-record"');
});

test('uses datasource editor and exposes all 13 actions including close_dialog', async ({ page }) => {
  await seed(page, []);
  const names = ['trigger_event', 'flush_event', 'retry_event', 'execute_ds', 'confirm', 'open_dialog', 'close_dialog', 'jump_url', 'call_block_method', 'upload_file', 'download_blob', 'if_controller', 'switch_controller'];
  for (const name of names) {
    await page.getByTestId(`m-action-add-${name}`).click();
    await expect(page.getByTestId('action-inputs-form')).not.toContainText('编辑器未注册');
    await expect(page.getByTestId('action-value-kind')).toHaveCount(0);
    await expect(page.getByRole('combobox', { name: '值类型', exact: true })).toHaveCount(0);
  }
  await page.getByTestId('m-action-add-execute_ds').click();
  await page.getByTestId('datasource-settings-open').click();
  await page.getByTestId('datasource-path').fill('/api/example/updated');
  await page.getByTestId('datasource-path').blur();
  await page.getByTestId('datasource-settings-close').click();
  const saved = await save(page);
  expect(saved).toHaveLength(14);
  expect(saved[13].inputs.dsConfig.path).toBe('/api/example/updated');
});

for (const width of [390, 768]) test(`keeps structured input controls usable in dark English UI at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 });
  await seed(page, [{ uuid: 'custom', action: 'custom', inputs: { longName: { nested: ['test'] } } }]);
  await page.evaluate(async () => {
    document.documentElement.classList.add('dark');
    const { i18n } = await import('/src/i18n.ts');
    i18n.setLocale('en');
  });
  await expect(page.getByTestId('m-action-editor-dialog')).toHaveCount(0);
  await page.getByTestId('m-action-editor-open').click();
  await expect(page.getByTestId('action-inputs-form')).toContainText('Input parameters');
  const panel = page.getByTestId('action-inputs-form');
  expect(await panel.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  await field(page, 'inputs/longName/nested/0').getByTestId('action-value-input').fill('edited');
  await expect(field(page, 'inputs/longName/nested/0').getByTestId('action-value-input')).toHaveValue('edited');
  await page.screenshot({ path: `/tmp/mokelay-action-inputs-${width}.png` });
});


test('provides nested Block targets and method schemas inside field event actions', async ({ page }) => {
  await resetEditor(page);
  const sourceAction = action({ blockId: 'state', method: 'setValue', args: { path: 'flag', value: false } });
  await seedSavedConfig(page, { blocks: [state, { id: 'form', type: 'MForm', data: { items: [{ variableName: 'name', labelName: '姓名', layout: 'Vertical', editor: {
    id: 'nested-input', type: 'MInput', data: { value: '' }, events: [{ event: 'change', actions: [sourceAction] }]
  } }] } }] });
  await switchLocaleToChinese(page);
  const events = await openToolEventsPanel(page, 'editor-tool-MInput');
  await events.getByTestId('tool-event-actions-0').getByTestId('m-action-editor-open').click();
  await expect(page.getByTestId('action-method-arguments').locator('[data-action-input=path]')).toBeVisible();
  await expect(page.getByTestId('m-action-event-block').locator('option[value="nested-input"]')).toHaveCount(1);
  await expect(page.getByTestId('m-action-event-block').locator('option[value="state"]')).toHaveCount(1);
  await setSource(page, 'inputs/args/value', 'template');
  await expect(field(page, 'inputs/args/value')).toContainText('change');
  await page.getByTestId('action-method-advanced').locator(':scope > summary').click();
  await primitive(page, 'inputs/blockId').fill('unknown-target');
  await expect(page.getByTestId('action-method-arguments')).toContainText('未知');
  await expect(page.getByTestId('m-action-event-block')).toHaveValue('unknown-target');
});

test('falls back for an unknown Editor and preserves its values', async ({ page }) => {
  await seed(page, [action({ blockId: 'state', method: 'merge', args: { value: { record: 1 } } })], [state]);
  await page.evaluate(async () => {
    const { getClientBlockDocSnapshot } = await import('/src/utils/clientBlockDocs.ts');
    const doc = getClientBlockDocSnapshot('MPageState');
    const method = doc.methods.find(method => method.name === 'merge');
    method.params[0].editor = { type: 'MissingEditor', data: {} };
  });
  // Switch the method to recompute its schema from the updated dictionary.
  await page.getByTestId('m-action-method').selectOption('getData');
  await page.getByTestId('m-action-method').selectOption('merge');
  await expect(page.getByTestId('action-method-arguments')).toContainText('编辑器未注册');
  await primitive(page, 'inputs/args/value/record').fill('2');
  expect((await save(page))[0].inputs.args.value).toEqual({ record: 2 });
});

test('keeps fixed and template drafts with processors across node switches and reopening', async ({ page }) => {
  const expression = { template: '{{event.title}}', processors: [{ processor: 'trim' }] };
  await seed(page, [{ uuid: 'first', action: 'confirm', alias: 'First step', inputs: { title: 'Original title' } },
    { uuid: 'second', action: 'close_dialog', alias: 'Second step', inputs: { result: null } }]);
  await expect(type(page, 'inputs/title')).toHaveText('string');
  await setSource(page, 'inputs/title', 'template');
  await jsonValue(page, 'inputs/title', expression);
  await setSource(page, 'inputs/title', 'fixed');
  await expect(primitive(page, 'inputs/title')).toHaveValue('Original title');
  await primitive(page, 'inputs/title').fill('Edited title');
  await page.locator('.vue-flow__node').filter({ hasText: 'Second step' }).click();
  await setSource(page, 'inputs/result', 'template');
  await field(page, 'inputs/result').getByTestId('action-template').fill('{{event}}');
  await setSource(page, 'inputs/result', 'fixed');
  expect((await save(page))[1].inputs.result).toBeNull();
  await page.getByTestId('m-action-editor-open').click();
  await page.locator('.vue-flow__node').filter({ hasText: 'First step' }).click();
  await setSource(page, 'inputs/title', 'template');
  await expect(type(page, 'inputs/title')).toHaveText('string');
  await expect(field(page, 'inputs/title').getByTestId('action-template')).toHaveValue(expression.template);
  expect((await save(page))[0].inputs.title).toEqual(expression);
  await page.getByTestId('m-action-editor-open').click();
  await setSource(page, 'inputs/title', 'fixed');
  await expect(primitive(page, 'inputs/title')).toHaveValue('Edited title');
});

test('rejects wrong JSON types without overwriting saved inputs or unfinished drafts', async ({ page }) => {
  await seed(page, [{ uuid: 'step', action: 'confirm', inputs: { title: 'Keep this', content: 'Original' } }]);
  await jsonValue(page, 'inputs/title', 123);
  await expect(field(page, 'inputs/title')).toContainText('类型不匹配');
  await page.getByTestId('m-action-zoom-out').click();
  await primitive(page, 'inputs/content').fill('Changed independently');
  await expect(field(page, 'inputs/title').locator('textarea')).toHaveValue('123');
  expect((await save(page))[0].inputs).toEqual({ title: 'Keep this', content: 'Changed independently' });
  await page.getByTestId('m-action-editor-open').click();
  await page.getByTestId('m-action-inputs-json-toggle').click();
  await page.getByTestId('m-action-inputs').fill('{"title":false,"content":"Wrong replacement"}');
  await expect(page.getByTestId('action-inputs-form')).toContainText('类型不匹配');
  expect((await save(page))[0].inputs.content).toBe('Changed independently');
  await page.getByTestId('m-action-editor-open').click();
  await jsonValue(page, 'inputs/title', 'Corrected');
  expect((await save(page))[0].inputs.title).toBe('Corrected');
});

test('edits new required targets and optional datasource, boolean and number parameters by their declared types', async ({ page }) => {
  await seed(page, [action({})], [state]);
  await page.getByTestId('m-action-event-block').selectOption('state');
  await page.getByTestId('m-action-method').selectOption('setValue');
  await expect(type(page, 'inputs/blockId')).toHaveText('string');
  await page.getByTestId('m-action-add-upload_file').click();
  await setParameter(page, 'inputs/maxSize');
  await field(page, 'inputs/maxSize').getByTestId('action-value-number').fill('0');
  await setParameter(page, 'inputs/datasource');
  await field(page, 'inputs/datasource').getByTestId('datasource-settings-open').click();
  await page.getByTestId('datasource-path').fill('/api/upload');
  await page.getByTestId('datasource-path').blur();
  await page.getByTestId('datasource-settings-close').click();
  await page.getByTestId('m-action-add-close_dialog').click();
  await setParameter(page, 'inputs/confirmBeforeClose');
  await expect(field(page, 'inputs/confirmBeforeClose').getByTestId('action-value-boolean')).not.toBeChecked();
  const saved = await save(page);
  expect(saved[0].inputs).toEqual({ blockId: 'state', method: 'setValue' });
  expect(saved[1].inputs.maxSize).toBe(0);
  expect(saved[1].inputs.datasource.path).toBe('/api/upload');
  expect(saved[2].inputs.confirmBeforeClose).toBe(false);
});

test('honors nested method field schemas and array element types in forms and complete JSON', async ({ page }) => {
  const value = { count: 0, flags: [false], title: 'Original' };
  await seed(page, [action({ blockId: 'state', method: 'merge', args: { value } })], [state]);
  await page.evaluate(async () => {
    const { getClientBlockDocSnapshot } = await import('/src/utils/clientBlockDocs.ts');
    const method = getClientBlockDocSnapshot('MPageState').methods.find(method => method.name === 'merge');
    method.params[0].properties = {
      count: { type: 'number', required: true }, flags: { type: 'array', items: { type: 'boolean' } },
      title: { type: 'string' }, optional: { type: 'string' }
    };
    method.params[0].additionalProperties = false;
  });
  await page.getByTestId('m-action-method').selectOption('getData');
  await page.getByTestId('m-action-method').selectOption('merge');
  await expect(type(page, 'inputs/args/value/count')).toHaveText('number');
  await expect(type(page, 'inputs/args/value/flags/0')).toHaveText('boolean');
  await expect(field(page, 'inputs/args/value/optional')).toContainText('未设置');
  await field(page, 'inputs/args/value/count').getByTestId('action-value-number').fill('7');
  await field(page, 'inputs/args/value/flags').locator(':scope > .action-value__add button').click();
  await expect(field(page, 'inputs/args/value/flags/1').getByTestId('action-value-boolean')).not.toBeChecked();
  await jsonValue(page, 'inputs/args/value/flags', ['wrong type']);
  await expect(field(page, 'inputs/args/value/flags')).toContainText('类型不匹配');
  await page.getByTestId('m-action-inputs-json-toggle').click();
  await page.getByTestId('m-action-inputs').fill(JSON.stringify({ blockId: 'state', method: 'merge', args: { value: { ...value, count: 'wrong' } } }));
  await expect(page.getByTestId('action-inputs-json')).toContainText('args.value.count');
  const saved = (await save(page))[0].inputs;
  expect(saved.args.value).toEqual({ count: 7, flags: [false, false], title: 'Original' });
});

test('preserves historical type mismatches and validates scalar-or-array unions', async ({ page }) => {
  await seed(page, [{ uuid: 'upload', action: 'upload_file', inputs: { maxSize: 'legacy-number', accept: ['.png'] } }]);
  await expect(type(page, 'inputs/maxSize')).toHaveText('number');
  await expect(field(page, 'inputs/maxSize')).toContainText('原值已保留');
  expect((await save(page))[0].inputs.maxSize).toBe('legacy-number');
  await page.getByTestId('m-action-editor-open').click();
  await jsonValue(page, 'inputs/maxSize', 20);
  await jsonValue(page, 'inputs/accept', [42]);
  await expect(field(page, 'inputs/accept')).toContainText('类型不匹配');
  expect((await save(page))[0].inputs).toEqual({ maxSize: 20, accept: ['.png'] });
  await page.getByTestId('m-action-editor-open').click();
  await jsonValue(page, 'inputs/accept', '.jpg');
  expect((await save(page))[0].inputs.accept).toBe('.jpg');
});

test('edits the screenshot MForm.setValues action without type selectors and executes it after reload', async ({ page }) => {
  const form = { id: 'reimbursement-form', type: 'MForm', data: { items: [
    { variableName: 'note', labelName: '备注', editor: { id: 'note-input', type: 'MInput', data: { value: '' } } }
  ] } };
  await seed(page, [{ ...action({ blockId: form.id, method: 'setValues', values: { note: { template: '{{event.value}}' } } }), alias: '回填报销字段' }], [state, form]);
  await expect(type(page, 'inputs/blockId')).toHaveText('string');
  await expect(type(page, 'inputs/method')).toHaveText('string');
  await expect(page.getByTestId('action-value-kind')).toHaveCount(0);
  await field(page, 'inputs/values/note').getByTestId('action-template').fill('{{blocks.state.source.id}}');
  await page.locator('[data-action-input=blockId]').first().evaluate(element => element.closest('.ce-form-tool__item')?.scrollIntoView({ block: 'start' }));
  await page.screenshot({ path: '/tmp/mokelay-action-types-readonly.png' });
  const saved = (await save(page))[0];
  expect(saved.inputs).toEqual({ blockId: form.id, method: 'setValues', values: { note: { template: '{{blocks.state.source.id}}' } } });
  await seedSavedConfig(page, { blocks: [state, form, { id: 'fill-form', type: 'MButton', data: { label: '回填报销字段' }, events: [{ event: 'click', actions: [saved] }] }] });
  await page.reload();
  await page.getByTestId('preview-button').click();
  await page.getByTestId('fill-form').click();
  await expect(page.getByTestId('note-input')).toHaveValue('saved-record');
});

test('moves source and unfinished JSON drafts with renamed fields and shifted array items', async ({ page }) => {
  await seed(page, [{ uuid: 'custom', action: 'custom', inputs: { list: ['first', 'second'], oldName: 'original' } }]);
  await setSource(page, 'inputs/list/1', 'template');
  await field(page, 'inputs/list/1').getByTestId('action-template').fill('{{event.second}}');
  await setSource(page, 'inputs/list/1', 'fixed');
  const secondJson = field(page, 'inputs/list/1').locator(':scope > .action-value__json');
  await secondJson.locator('summary').click();
  await secondJson.locator('textarea').fill('{"unfinished":');
  await field(page, 'inputs/list').locator(':scope > [data-array-index="0"] > .action-value__entry-heading button').click();
  await setSource(page, 'inputs/list/0', 'template');
  await expect(field(page, 'inputs/list/0').getByTestId('action-template')).toHaveValue('{{event.second}}');
  const movedJson = field(page, 'inputs/list/0').locator(':scope > .action-value__json');
  if ((await movedJson.getAttribute('open')) === null) await movedJson.locator('summary').click();
  await expect(movedJson.locator('textarea')).toHaveValue('{"unfinished":');
  await setSource(page, 'inputs/oldName', 'template');
  await field(page, 'inputs/oldName').getByTestId('action-template').fill('{{event.original}}');
  await setSource(page, 'inputs/oldName', 'fixed');
  // Renaming uses the existing additional-parameter editor, while retaining the value.
  await page.getByTestId('action-inputs-form').getByText('管理额外参数', { exact: true }).click();
  const extras = field(page, 'extra-inputs');
  await setSource(page, 'inputs/oldName', 'template');
  await expect(field(page, 'inputs/oldName').getByTestId('action-template')).toHaveValue('{{event.original}}');
  await field(page, 'inputs/oldName').getByTestId('action-template').fill('{{event.renamed}}');
  await setSource(page, 'inputs/oldName', 'fixed');
  await extras.locator(':scope > [data-object-key="oldName"] > .action-value__entry-heading input').fill('newName');
  await extras.locator(':scope > [data-object-key="oldName"] > .action-value__entry-heading input').blur();
  await setSource(page, 'inputs/newName', 'template');
  await expect(field(page, 'inputs/newName').getByTestId('action-template')).toHaveValue('{{event.renamed}}');
  const saved = (await save(page))[0].inputs;
  expect(saved.list).toEqual([{ template: '{{event.second}}' }]);
  expect(saved).not.toHaveProperty('oldName');
  expect(saved.newName).toEqual({ template: '{{event.renamed}}' });
});
