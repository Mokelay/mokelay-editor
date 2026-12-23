import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';

test('exact time range options edit/save/reload and preview preserves nanosecond duration', async ({ page }) => {
  const api = { uuid: 'exact-time-range', schemaVersion: 2, module: 'tasks', fragment: true,
    params: ['next', { key: 'range', processors: [{ processor: 'time_range', param: { operation: 'shift_end', end: '2026-01-01' } as unknown }] }],
    blocks: [{ uuid: 'starter', nextBlock: null }], response: { range: { template: '{{params.range}}' } } };
  const state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: '精确时间区间', fragment: true, method: 'FRAGMENT', status: 'draft', apiJson: api }] });
  await page.goto('/#/apis/' + api.uuid + '?fragment=true');
  await page.getByRole('button', { name: 'Params', exact: true }).click();
  await page.getByTestId('time-range-end').fill('{"template":"{{params.next}}"}');
  await page.getByTestId('time-range-end').press('Tab');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.params[1].processors[0].param).toEqual({ operation: 'shift_end', end: { template: '{{params.next}}' } });
  await page.reload();
  await page.getByRole('button', { name: 'Params', exact: true }).click();
  await expect(page.getByTestId('time-range-end')).toHaveValue('{"template":"{{params.next}}"}');
  const result = await page.evaluate(async api => {
    const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts');
    return runDryApiTest(api, createRequestSnapshot(api, { params: {
      range: { kind: 'time', start: '2026-03-07T06:30:00.123456789Z', end: '2026-03-07T07:30:00.123456790Z' }, next: '2026-03-08T07:30:00.123456790Z',
    } }));
  }, state.apis.get(api.uuid)!.apiJson);
  expect(result).toMatchObject({ ok: true, data: { range: { kind: 'time', start: '2026-03-08T06:30:00.123456789Z', end: '2026-03-08T07:30:00.12345679Z' } } });
});

test('local datetime anchors edit/save/reload with IANA zone and retain database precision', async ({ page }) => {
  const api = { uuid: 'local-time-anchor', schemaVersion: 2, module: 'tasks', fragment: true,
    params: [{ key: 'instant', processors: [{ processor: 'datetime_normalize', param: 0 as unknown }] }],
    blocks: [{ uuid: 'starter', nextBlock: null }], response: { local: { template: '{{params.instant}}' } } };
  const state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: '当地循环锚点', fragment: true, method: 'FRAGMENT', status: 'draft', apiJson: api }] });
  await page.goto('/#/apis/' + api.uuid + '?fragment=true');
  await page.getByRole('button', { name: 'Params', exact: true }).click();
  await page.getByTestId('datetime-format').selectOption('local_datetime');
  await page.getByTestId('datetime-zone').fill('America/New_York');
  await page.getByTestId('datetime-zone').press('Tab');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.params[0].processors[0].param).toEqual({ format: 'local_datetime', timeZone: 'America/New_York', offsetSeconds: 0 });
  await page.reload(); await page.getByRole('button', { name: 'Params', exact: true }).click();
  await expect(page.getByTestId('datetime-format')).toHaveValue('local_datetime');
  await expect(page.getByTestId('datetime-floor')).toHaveCount(0);
  const result = await page.evaluate(async api => {
    const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts');
    return runDryApiTest(api, createRequestSnapshot(api, { params: { instant: '2026-03-08T07:30:00.123456Z' } }));
  }, state.apis.get(api.uuid)!.apiJson);
  expect(result).toMatchObject({ ok: true, data: { local: '2026-03-08T03:30:00.123456000' } });
});

test('browser recurrence seeks ancient anchors within a bounded scan and validates date-range parameters', async ({ page }) => {
  await resetEditor(page);
  const result = await page.evaluate(async () => {
    const { expandRecurrence } = await import('/src/api-builder/generated/recurrenceEngine.ts');
    const { validateApiJson } = await import('/src/api-builder/validation.ts');
    return { recurrence: expandRecurrence({ anchor: '0001-01-31', frequency: 'monthly', interval: 1, timeZone: 'UTC' }, { invalidDay: 'constrain', from: '2026-02-01', limit: 2, maxPeriods: 4 }),
      issues: validateApiJson({ uuid: 'invalid-range', schemaVersion: 2, module: 'tasks', fragment: true, params: [{ key: 'range', processors: [{ processor: 'time_range', param: { operation: 'shift_end', end: '2026-02-30' } }] }], blocks: [{ uuid: 'starter', nextBlock: null }], response: {} }) };
  });
  expect(result.recurrence.items.map(item => [item.date, item.ordinal])).toEqual([['2026-02-28', 24302], ['2026-03-31', 24303]]);
  expect(result.recurrence.scannedPeriods).toBeLessThanOrEqual(4);
  expect(result.issues.some(issue => issue.severity === 'error' && issue.message.includes('time_range'))).toBe(true);
});

test('UTC precision survives editing, clearing a floor, saving and reloading and preserves reminder microseconds', async ({ page }) => {
  const api = { uuid: 'exact-reminder', schemaVersion: 2, module: 'tasks', fragment: true,
    params: [{ key: 'instant', processors: [{ processor: 'datetime_normalize', param: { offsetSeconds: -1800, floorSeconds: 60 } }] }],
    blocks: [{ uuid: 'starter', nextBlock: null }], response: { reminder: { template: '{{params.instant}}' } } };
  const state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: '精确提醒时间', fragment: true, method: 'FRAGMENT', status: 'draft', apiJson: api }] });
  await page.goto('/#/apis/' + api.uuid + '?fragment=true'); await page.getByRole('button', { name: 'Params', exact: true }).click();
  await page.getByTestId('datetime-precision').selectOption('microsecond');
  await page.getByTestId('datetime-floor').fill(''); await page.getByTestId('datetime-floor').press('Tab');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.params[0].processors[0].param).toEqual({ offsetSeconds: -1800, precision: 'microsecond' });
  await page.reload(); await page.getByRole('button', { name: 'Params', exact: true }).click();
  await expect(page.getByTestId('datetime-precision')).toHaveValue('microsecond');
  const result = await page.evaluate(async api => {
    const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts');
    return runDryApiTest(api, createRequestSnapshot(api, { params: { instant: '2026-03-08T13:00:00.123456Z' } }));
  }, state.apis.get(api.uuid)!.apiJson);
  expect(result).toMatchObject({ ok: true, data: { reminder: '2026-03-08T12:30:00.123456Z' } });
});
