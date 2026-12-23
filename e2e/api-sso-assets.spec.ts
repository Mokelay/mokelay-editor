import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { resetEditor } from './helpers/editor';
const directory = resolve('../mokelay-server/server/assets/lark/apis/fragment');
const read = (name: string) => JSON.parse(readFileSync(resolve(directory, name + '.json'), 'utf8'));
function closure(name: string, result = new Map<string, any>()) {
  if (result.has(name)) return result;
  const api = read(name); result.set(name, api);
  for (const node of api.blocks) {
    if (node.inputs?.fragmentUuid) closure(node.inputs.fragmentUuid, result);
    if (node.inputs?.routing?.fragmentUuid) closure(node.inputs.routing.fragmentUuid, result);
  }
  return result;
}
test('actual SSO start graph preserves protocol, transaction and routing contracts through editor save/reload and pure trust preview', async ({ page }) => {
  const original = read('auth__sso_start_tenant'), definitions = closure(original.uuid), trust = read('auth__sso_trust_value');
  definitions.set(trust.uuid, trust);
  const state = await resetEditor(page, { apis: [...definitions.values()].map(api => ({ uuid: api.uuid, name: api.uuid, method: 'FRAGMENT', fragment: true, status: 'draft' as const, apiJson: api })) });
  await page.goto('/#/apis/' + original.uuid + '?fragment=true');
  await page.getByTestId('api-flow-node-picker').selectOption('check');
  await page.locator('[data-block-uuid="check"]').click();
  await expect(page.getByTestId('federation-profile-mode')).toHaveValue('template');
  const profile = { template: '{{blocks.profile.outputs.result.profile}}', processors: [{ processor: 'default_value', param: [{}, 'missing'] }] };
  await page.getByTestId('federation-profile-template').fill(JSON.stringify(profile));
  await page.getByTestId('federation-profile-template').press('Tab');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  const expected = structuredClone(original); expected.blocks.find((node: any) => node.uuid === 'check').inputs.profile = profile;
  await expect.poll(() => state.apis.get(original.uuid)?.apiJson).toMatchObject(expected);
  await page.reload(); await page.getByTestId('api-flow-node-picker').selectOption('check');
  await page.locator('[data-block-uuid="check"]').click();
  await expect(page.getByTestId('federation-profile-template')).toHaveValue(JSON.stringify(profile));
  const preview = await page.evaluate(async api => {
    const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts');
    return Promise.all(['urn:approved:mfa', 'urn:unapproved:mfa'].map(value => runDryApiTest(api, createRequestSnapshot(api, { params: { value, values: ['pwd', 'urn:approved:mfa'] } }))));
  }, trust);
  expect(preview[0]).toMatchObject({ ok: true, data: { matches: ['urn:approved:mfa'] } });
  expect(preview[1]).toMatchObject({ ok: true, data: { matches: [] } });
});
