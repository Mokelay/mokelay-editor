import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';
const options = { maxRows: 2000, maxColumns: 20, maxFieldLength: 2000, maxBytes: 2097152 };
const definition = () => ({ uuid: 'csv-parser', schemaVersion: 2, module: 'organization', fragment: true,
  params: [{ key: 'csv', processors: [{ processor: 'csv_parse', param: { ...options } }] }],
  blocks: [{ uuid: 'starter', nextBlock: null }], response: { candidate: { template: '{{params.csv}}' } } });
test('CSV budgets and allowed columns survive single-argument import, visual editing, save and reload', async ({ page }) => {
  const api = definition(); (api.params[0]!.processors[0] as any).param = [{ ...options }];
  const state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: 'CSV 候选', fragment: true, method: 'FRAGMENT', status: 'draft', apiJson: api }] });
  await page.goto('/#/apis/csv-parser?fragment=true'); await page.getByRole('button', { name: 'Params', exact: true }).click();
  await page.getByTestId('csv-maxRows').fill('100'); await page.getByTestId('csv-maxRows').press('Tab');
  await page.getByTestId('csv-allowedColumns').fill('employee_no, display_name'); await page.getByTestId('csv-allowedColumns').press('Tab');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.params[0].processors[0].param).toEqual({ ...options, maxRows: 100, allowedColumns: ['employee_no', 'display_name'] });
  await page.reload(); await page.getByRole('button', { name: 'Params', exact: true }).click();
  await expect(page.getByTestId('csv-maxRows')).toHaveValue('100'); await expect(page.getByTestId('csv-allowedColumns')).toHaveValue('employee_no, display_name');
  const result = await page.evaluate(async api => {
    const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts');
    return runDryApiTest(api, createRequestSnapshot(api, { params: { csv: '\uFEFFemployee_no,display_name\r\n00123,"张,😀"\r\n' } }));
  }, state.apis.get(api.uuid)!.apiJson);
  expect(result).toMatchObject({ ok: true, data: { candidate: { headers: ['employee_no', 'display_name'], rows: [{ row: 1, line: 2, values: { employee_no: '00123', display_name: '张,😀' } }] } } });
});
test('CSV preview and preflight share malformed input, row limits and output-amplification protection', async ({ page }) => {
  await resetEditor(page);
  const result = await page.evaluate(async original => {
    const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts');
    const { validateApiJson } = await import('/src/api-builder/validation.ts');
    const run = (csv: string, patch: Record<string, unknown> = {}) => { const api: any = structuredClone(original); Object.assign(api.params[0].processors[0].param, patch); return runDryApiTest(api, createRequestSnapshot(api, { params: { csv } })); };
    const invalid: any = structuredClone(original); invalid.params[0].processors[0].param.maxRows = { template: '{{params.csv}}' };
    return { cases: await Promise.all([run('a,b\n"one\ntwo",false\n0,'), run('a\n"unclosed'), run('a,a\nx,y'), run('a\nx\ny', { maxRows: 1 }), run('long_column_name\n' + '\n'.repeat(30), { maxBytes: 300 })]), issues: validateApiJson(invalid) };
  }, definition());
  expect(result.cases[0]).toMatchObject({ ok: true, data: { candidate: { rows: [{ row: 1, line: 2, values: { a: 'one\ntwo', b: 'false' } }, { row: 2, line: 4, values: { a: '0', b: '' } }] } } });
  expect(result.cases.slice(1).map(row => row.ok)).toEqual([false, false, false, false]);
  expect(result.issues.some(issue => issue.severity === 'error' && issue.message.includes('csv_parse'))).toBe(true);
});
test('embedded CSV configuration preserves budgets and is disabled in readonly mode', async ({ page }) => {
  await resetEditor(page); const api = definition();
  await page.evaluate(async api => {
    const vue = '/@id/vue', component = '/src/api-builder/MApiOrchestrationEditorBlock.vue', store = '/src/api-builder/store.ts';
    const { createApp } = await import(vue), { default: editor } = await import(component), { createDraft } = await import(store);
    const w = window as any; w.csvDraft = createDraft(api); const host = document.createElement('div'); host.id = 'csv-harness'; host.style.cssText = 'position:absolute;inset:0;z-index:10000;background:white'; document.body.appendChild(host);
    w.mountCsv = (mode: string) => { w.csvApp?.unmount(); w.csvApp = createApp(editor, { draft: w.csvDraft, mode, context: 'embedded', onChange: (draft: any) => { w.csvDraft = draft; } }); w.csvApp.mount(host); }; w.mountCsv('edit');
  }, api);
  const panel = page.locator('#csv-harness'); await panel.getByRole('button', { name: 'Params', exact: true }).click();
  await panel.getByTestId('csv-maxColumns').fill('10'); await panel.getByTestId('csv-maxColumns').press('Tab');
  await expect.poll(() => page.evaluate(() => (window as any).csvDraft.apiJson.params[0].processors[0].param.maxColumns)).toBe(10);
  await page.evaluate(() => (window as any).mountCsv('readonly')); await panel.getByRole('button', { name: 'Params', exact: true }).click();
  await expect(panel.getByTestId('csv-maxColumns')).toBeDisabled(); await expect(panel.getByTestId('csv-maxColumns')).toHaveValue('10');
});
