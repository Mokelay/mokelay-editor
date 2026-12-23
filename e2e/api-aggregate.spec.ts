import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';

const api = { uuid: 'aggregate_roundtrip', schemaVersion: 2, module: 'organization', alias: '聚合配置', method: 'GET',
  request: { header: [], query: [], body: [] }, blocks: [
    { uuid: 'starter', nextBlock: 'totals' },
    { uuid: 'totals', functionName: 'aggregate', inputs: { datasource: 'Lark', table: 'feishu_admin.quota_reservation',
      metrics: [{ operation: 'sum', field: 'quantity', as: 'total' }], groupBy: [], conditions: [], orderBy: [], maxGroups: 1000 }, outputs: ['datas'], nextBlock: null },
  ], response: { items: { template: '{{blocks.totals.outputs.datas}}' } } };

test('edits aggregate functions, grouping, numeric order and budget through save and reload', async ({ page }) => {
  const state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: api.alias, method: 'GET', status: 'draft', apiJson: api }] });
  await page.goto('/#/apis/' + api.uuid);
  await page.locator('[data-block-uuid="totals"]').click();
  const metrics = [{ operation: 'sum', field: 'quantity', as: 'reserved' }, { operation: 'count', as: 'count' }];
  const orderBy = [{ fieldName: 'reserved', direction: 'DESC' }];
  const exists = [{ table: 'feishu_admin.stored_object', localFields: ['tenant_id', 'stored_object_id'], foreignFields: ['tenant_id', 'id'],
    correlations: [{ localField: 'row_version', foreignField: 'row_version', operator: 'GE' }],
    conditions: [{ group: false, fieldName: 'object_state', conditionType: 'NEQ', fieldValue: 'purged' }],
    exists: [{ table: 'feishu_admin.file_reference', localFields: ['tenant_id', 'id'], foreignFields: ['tenant_id', 'stored_object_id'], negate: true }] }];
  await page.getByTestId('aggregate-metrics').fill(JSON.stringify(metrics));
  await page.getByTestId('aggregate-group-by').fill('["status"]');
  await page.getByTestId('aggregate-order-by').fill(JSON.stringify(orderBy));
  await page.getByTestId('aggregate-max-groups').fill('25');
  await page.getByTestId('aggregate-exists').fill(JSON.stringify(exists));
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.blocks[1].inputs).toMatchObject({ metrics, groupBy: ['status'], orderBy, maxGroups: 25, exists });
  await page.reload(); await page.locator('[data-block-uuid="totals"]').click();
  await expect(page.getByTestId('aggregate-metrics')).toHaveValue(JSON.stringify(metrics, null, 2));
  await expect(page.getByTestId('aggregate-group-by')).toHaveValue('["status"]');
  await expect(page.getByTestId('aggregate-order-by')).toHaveValue(JSON.stringify(orderBy));
  await expect(page.getByTestId('aggregate-max-groups')).toHaveValue('25');
  await expect(page.getByTestId('aggregate-exists')).toHaveValue(JSON.stringify(exists, null, 2));
});

test('uses shared aggregate validation and requires real database execution for preview', async ({ page }) => {
  await resetEditor(page);
  const result = await page.evaluate(async input => {
    const { validateApiJson } = await import('/src/api-builder/validation.ts');
    const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts');
    const invalid = structuredClone(input); invalid.blocks[1].inputs.groupBy = ['total'];
    const overflow = structuredClone(input); overflow.blocks[1].inputs.maxGroups = 1001;
    return { valid: validateApiJson(input), invalid: validateApiJson(invalid), overflow: validateApiJson(overflow), preview: await runDryApiTest(input, createRequestSnapshot(input)) };
  }, api);
  expect(result.valid.filter(issue => issue.severity === 'error')).toEqual([]);
  expect(JSON.stringify(result.invalid)).toContain('聚合输出名须唯一');
  expect(JSON.stringify(result.overflow)).toContain('1–1000');
  expect(result.preview.ok).toBe(false);
  expect(JSON.stringify(result.preview)).toContain('聚合查询需要真实数据库');
});


test('rejects non-static correlation fields and operator injection using the shared contract', async ({page}) => {
  await resetEditor(page); await page.goto('/#/apis');
  const result=await page.evaluate(async input=>{
    const {validateApiJson}=await import('/src/api-builder/validation.ts');
    const check=(correlations:unknown[])=>{const copy=structuredClone(input) as any;copy.blocks[1].inputs.exists=[{table:'feishu_admin.quota_rule',localFields:['tenant_id'],foreignFields:['tenant_id'],correlations}];return validateApiJson(copy).filter(issue=>issue.severity==='error')};
    return {valid:check([{localField:'quantity',foreignField:'limit_value',operator:'LE'}]),invalid:check([{localField:'outer.quantity',foreignField:'limit_value',operator:'LE'}]),injection:check([{localField:'quantity',foreignField:'limit_value',operator:'LE OR 1=1'}])};
  },api);
  expect(result.valid).toEqual([]);expect(result.invalid.length).toBeGreaterThan(0);expect(result.injection.length).toBeGreaterThan(0);
});
