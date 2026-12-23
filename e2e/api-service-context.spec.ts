import { expect, test } from '@playwright/test';
import { resetEditor } from './helpers/editor';

for (const kind of ['service', 'job', 'staff'] as const) test(`${kind} host context survives visual editing, reload and preview without request promotion`, async ({ page }) => {
  const field = kind === 'service' ? 'binding' : kind === 'job' ? 'kind' : 'subject';
  const expected = kind === 'staff' ? 'controlled-reviewer' : 'auth.delivery';
  const api = { uuid: `trusted-${kind}`, schemaVersion: 2, module: 'auth', fragment: true, params: ['claimed'],
    blocks: [{ uuid: 'starter', nextBlock: 'check' }, { uuid: 'check', functionName: 'assert',
      inputs: { condition: true, code: 'FORBIDDEN' }, nextBlock: null }],
    response: { selected: { template: `{{${kind}.${field}}}` } } };
  const state = await resetEditor(page, { apis: [{ uuid: api.uuid, name: '可信执行来源', fragment: true, method: 'FRAGMENT', status: 'draft', apiJson: api }] });
  await page.goto(`/#/apis/${api.uuid}?fragment=true`);
  await page.locator('[data-block-uuid="check"]').click();
  const condition = { template: `{{${kind}.${field}}}`, processors: [{ processor: 'compare', param: { operator: 'eq', value: expected } }] };
  await page.getByTestId('assert-condition').fill(JSON.stringify(condition));
  await page.getByTestId('assert-condition').press('Tab');
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect.poll(() => state.apis.get(api.uuid)?.apiJson.blocks[1].inputs.condition).toEqual(condition);
  await page.reload(); await page.locator('[data-block-uuid="check"]').click();
  await expect(page.getByTestId('assert-condition')).toHaveValue(JSON.stringify(condition));
  const result = await page.evaluate(async ({ saved, kind }) => {
    const { runDryApiTest, createRequestSnapshot } = await import('/src/api-builder/dryRun.ts');
    const { buildVariableOptions } = await import('/src/api-builder/variables.ts');
    const options = { moduleErrors: { FORBIDDEN: { statusCode: 403, message: 'Forbidden' } },
      service: kind === 'service' ? { id: 'controlled', authentication: 'mtls', binding: 'auth.delivery', providers: ['controlled-test'] } : undefined,
      staff: kind === 'staff' ? { issuer: 'https://controlled.example.test', subject: 'controlled-reviewer', sessionId: 'staff-session', tokenId: 'staff-token', authTime: new Date().toISOString(), mfaAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 300000).toISOString(), scopes: ['support.auth.recovery.review'] } : undefined,
      job: kind === 'job' ? { publicId: '00000000-0000-4000-8000-000000000001', kind: 'auth.delivery', owner: 'test-worker', token: '00000000-0000-4000-8000-000000000002', attempt: 1 } : undefined };
    const input = createRequestSnapshot(saved, { params: { claimed: { service: { binding: 'auth.delivery' }, job: { kind: 'auth.delivery' }, staff: { subject: 'controlled-reviewer' } } } });
    return { trusted: await runDryApiTest(saved, input, options), forged: await runDryApiTest(saved, input, { moduleErrors: options.moduleErrors }),
      variables: buildVariableOptions(saved).map(item => item.path) };
  }, { saved: state.apis.get(api.uuid)!.apiJson, kind });
  expect(result.trusted).toMatchObject({ ok: true, data: { selected: expected } });
  expect(result.forged.ok).toBe(false);
  expect(result.variables).toEqual(expect.arrayContaining(['service.id', 'service.binding', 'service.providers', 'job.token', 'job.attempt', 'staff.subject', 'staff.mfaAt', 'staff.scopes']));
});
