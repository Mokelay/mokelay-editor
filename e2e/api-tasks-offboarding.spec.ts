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
test('actual Tasks completion preserves its full recurrence, reminder, audit and outbox graph through editing and reload', async ({ page }) => {
  const original = read('tasks__complete_locked'), definitions = closure(original.uuid);
  const state = await resetEditor(page, { apis: [...definitions.values()].map(api => ({ uuid: api.uuid, name: api.uuid, fragment: true, method: 'FRAGMENT', status: 'draft', apiJson: api })) });
  await page.goto('/#/apis/' + original.uuid + '?fragment=true');
  await page.getByTestId('fragment-transaction-mode').selectOption('savepoint');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  const expected = structuredClone(original); expected.transaction.mode = 'savepoint';
  await expect.poll(() => state.apis.get(original.uuid)?.apiJson).toMatchObject(expected);
  await page.reload(); await expect(page.getByTestId('fragment-transaction-mode')).toHaveValue('savepoint');
  expect(state.apis.get(original.uuid)?.apiJson.blocks).toEqual(original.blocks);
  expect(definitions.has('tasks__repeat_assignment_effects')).toBe(true);
  expect(definitions.has('audit__record_task_change')).toBe(true);
  expect(definitions.has('platformjobs__emit_management')).toBe(true);
});
test('actual Tasks range and local anchor processors preview exact MySQL precision in the editor', async ({ page }) => {
  await resetEditor(page);
  const result = await page.evaluate(async apis => {
    const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts');
    return Promise.all([
      runDryApiTest(apis[0], createRequestSnapshot(apis[0], { params: { range: { kind: 'time', start: '2026-03-07T13:00:00.123456Z', end: '2026-03-07T14:00:00.123456Z' }, end: '2026-03-08T13:00:00.123456Z' } })),
      runDryApiTest(apis[1], createRequestSnapshot(apis[1], { params: { due_at: '2026-03-07T14:00:00.123456Z', timezone: 'America/New_York' } })),
    ]);
  }, [read('tasks__repeat_shift_value'), read('tasks__repeat_wall_time')]);
  expect(result).toMatchObject([{ ok: true, data: { range: { kind: 'time', start: '2026-03-08T12:00:00.123456Z', end: '2026-03-08T13:00:00.123456Z' } } }, { ok: true, data: { time: '09:00:00.123456000' } }]);
});
