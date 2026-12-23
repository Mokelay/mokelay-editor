import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { resetEditor } from './helpers/editor';

const read = (uuid: string) => JSON.parse(readFileSync(resolve('../mokelay-server/server/assets/lark/apis/fragment', uuid + '.json'), 'utf8'));
function closure(uuid: string, result = new Map<string, any>()) {
  if (result.has(uuid)) return result;
  const api = read(uuid); result.set(uuid, api);
  for (const block of api.blocks) if (block.inputs?.fragmentUuid) closure(block.inputs.fragmentUuid, result);
  return result;
}

test('actual Calendar booking release preserves contracts, ownership checks and transactions through edit/save/reload', async ({ page }) => {
  const original = read('calendar__offboarding_bookings'), definitions = closure(original.uuid);
  const state = await resetEditor(page, { apis: [...definitions.values()].map(api => ({ uuid: api.uuid, name: api.uuid, fragment: true, method: 'FRAGMENT', status: 'draft', apiJson: api })) });
  await page.goto('/#/apis/' + original.uuid + '?fragment=true');
  await page.getByTestId('api-flow-node-picker').selectOption('release');
  await page.locator('[data-block-uuid="release"]').click();
  await page.getByTestId('foreach-maxItems').fill('50');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  const expected = structuredClone(original); expected.blocks.find((b: any) => b.uuid === 'release').inputs.maxItems = 50;
  await expect.poll(() => state.apis.get(original.uuid)?.apiJson).toMatchObject(expected);
  await page.reload();
  await page.getByTestId('api-flow-node-picker').selectOption('release');
  await page.locator('[data-block-uuid="release"]').click();
  await expect(page.getByTestId('foreach-maxItems')).toHaveValue('50');
  expect(state.apis.get(original.uuid)?.apiJson.inputSchema).toEqual(original.inputSchema);
});

test('actual Calendar recurrence window previews DST and preserves bounded continuation', async ({ page }) => {
  await resetEditor(page);
  const result = await page.evaluate(async api => {
    const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts');
    return runDryApiTest(api, createRequestSnapshot(api, { params: {
      definition: { anchor: '2026-03-07T02:30', timeZone: 'America/New_York', frequency: 'daily', interval: 1, count: 3, durationSeconds: 3600 },
      from: '2026-03-08T07:00:00Z', cursor: null,
    } }));
  }, read('calendar__recurrence_window'));
  expect(result).toMatchObject({ ok: true, data: { page: { items: [{ instant: '2026-03-08T07:30:00Z', endInstant: '2026-03-08T08:30:00Z' }], exhausted: false } } });
  expect(result.data.page.nextCursor).not.toBeNull();
});
