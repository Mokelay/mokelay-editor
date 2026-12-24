import { expect, test } from '@playwright/test';
import { mockPagesApi, resetEditor } from './helpers/editor';

test.use({ locale: 'zh-CN' });

test('renders the app list on the editor home route', async ({ page }) => {
  await resetEditor(page, {
    initialRoute: '/',
    apps: [
      {
        id: 1,
        uuid: 'a1b2c3d4',
        alias: 'Console',
        description: 'Internal tools'
      }
    ]
  });

  await expect(page).toHaveURL(/#\/$/);
  await expect(page.getByTestId('preview-panel')).toBeVisible();
  await expect(page.getByTestId('layout-page-slot-panel')).toBeVisible();
  await expect(page.getByRole('row', { name: /Console/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /Internal tools/ })).toBeVisible();
});

test('enters the APP workbench from the app list', async ({ page }) => {
  await resetEditor(page, {
    initialRoute: '/',
    apps: [{ id: 1, uuid: 'console', alias: 'Console', description: 'Internal tools' }]
  });

  const readRequest = page.waitForRequest((request) =>
    new URL(request.url()).pathname === '/api/mokelay/read_app_by_uuid'
  );
  await page.getByRole('row', { name: /Console/ }).getByRole('link', { name: '进入 APP' }).click();
  expect(new URL((await readRequest).url()).searchParams.get('uuid')).toBe('console');

  await expect(page).toHaveURL(/#\/app\?uuid=console$/);
  await expect(page.getByText('Internal tools')).toBeVisible();
  await expect(page.getByRole('tab', { name: '接口' })).toBeVisible();
  await expect(page.getByRole('tab', { name: '页面' })).toBeVisible();
});

test('loads API Builder samples from the samples API', async ({ page }) => {
  const apiState = await resetEditor(page, {
    initialRoute: '/#/app?uuid=console',
    apps: [{ id: 1, uuid: 'console', alias: 'Console', description: 'Internal tools' }],
    apiBuilderSamples: [{
      uuid: 'dynamic-sample',
      title: '动态订单接口',
      description: '由样例接口动态返回。',
      method: 'POST',
      apiJson: {
        uuid: 'create_orders',
        alias: '创建订单',
        method: 'POST',
        request: { query: ['customerId'] },
        blocks: [{ uuid: 'starter', nextBlock: 'read_orders' }, { uuid: 'read_orders', functionName: 'read' }],
        response: { orders: [] }
      },
      sortOrder: 1
    }]
  });

  await expect.poll(() => apiState.apiBuilderSampleRequests.length).toBe(1);
  await expect(page.getByText('动态订单接口')).toBeVisible();
  await expect(page.getByText('由样例接口动态返回。')).toBeVisible();
  await expect(page.getByText('登录接口')).toHaveCount(0);
  const samplesUrl = new URL(apiState.apiBuilderSampleRequests[0]);
  expect(samplesUrl.searchParams.get('page')).toBe('1');
  expect(samplesUrl.searchParams.get('pageSize')).toBe('100');

  await page.getByText('动态订单接口').click();
  const dialog = page.getByTestId('action-dialog');
  await expect(dialog.getByPlaceholder('请输入接口名称')).toHaveValue('动态订单接口');
  await expect(dialog.getByPlaceholder('例如 api_list_customers')).toHaveValue('create_orders');

  const saveRequestPromise = page.waitForRequest((request) =>
    request.method() === 'POST' && new URL(request.url()).pathname === '/api/mokelay/save_api'
  );
  await dialog.getByRole('button', { name: '保存并打开' }).click();
  const savePayload = (await saveRequestPromise).postDataJSON();
  expect(savePayload.apiJson).toMatchObject({
    uuid: 'create_orders',
    alias: '动态订单接口',
    method: 'POST',
    request: { query: ['customerId'] },
    blocks: [{ uuid: 'starter', nextBlock: 'read_orders' }, { uuid: 'read_orders', functionName: 'read' }],
    response: { orders: [] }
  });
});

test('creates a page inside the current APP', async ({ page }) => {
  await resetEditor(page, {
    initialRoute: '/#/app?uuid=console',
    apps: [{ id: 1, uuid: 'console', alias: 'Console', description: 'Internal tools' }]
  });

  await page.getByRole('tab', { name: '页面' }).click();
  await page.getByRole('button', { name: '创建页面' }).click();
  const dialog = page.getByTestId('action-dialog');
  await dialog.getByTestId('mokelay-create-page-uuid-input').fill('orders');
  await dialog.getByTestId('mokelay-create-page-name-input').fill('Orders');
  const createRequestPromise = page.waitForRequest((request) =>
    request.method() === 'POST' && new URL(request.url()).pathname === '/api/mokelay/create_page'
  );
  await dialog.getByRole('button', { name: '保存页面' }).click();
  await page.getByTestId('global-call-ok').click();

  expect((await createRequestPromise).postDataJSON()).toMatchObject({
    uuid: 'orders',
    name: 'Orders',
    appUuid: 'console'
  });
});

test('renders the app list from the deployed editor html entrypoint', async ({ page }) => {
  await mockPagesApi(page, {
    apps: [
      {
        id: 1,
        uuid: 'console',
        alias: 'Console',
        description: 'Internal tools'
      }
    ]
  });

  await page.goto('/static/editor.html');

  await expect(page.getByTestId('not-found-page')).toHaveCount(0);
  await expect(page.getByTestId('preview-panel')).toBeVisible();
  await expect(page.getByTestId('layout-page-slot-panel')).toBeVisible();
  await expect(page.getByRole('row', { name: /Console/ })).toBeVisible();
});

test('creates an app from the app list', async ({ page }) => {
  const apiState = await resetEditor(page, {
    initialRoute: '/'
  });

  const createRequestPromise = page.waitForRequest((request) =>
    request.method() === 'POST' && new URL(request.url()).pathname === '/api/mokelay/create_app'
  );

  await page.getByTestId('create-app-button').click();
  const generatedUuid = await page.getByTestId('app-uuid').inputValue();
  expect(generatedUuid).toMatch(/^app_[a-z0-9]{4}$/);
  await page.getByTestId('create-app-alias').fill('  Mobile Console  ');
  await page.getByTestId('create-app-description').fill('  App for mobile operations  ');
  await page.getByTestId('create-app-submit').click();

  const createRequest = await createRequestPromise;
  expect(createRequest.postDataJSON()).toEqual({
    uuid: generatedUuid,
    alias: 'Mobile Console',
    description: 'App for mobile operations'
  });

  await expect(page.getByRole('row', { name: /Mobile Console/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /App for mobile operations/ })).toBeVisible();
  expect(apiState.apps.get(generatedUuid)).toMatchObject({
    id: 1,
    alias: 'Mobile Console',
    description: 'App for mobile operations'
  });
});

test('requires an app name when creating an app', async ({ page }) => {
  await resetEditor(page, { initialRoute: '/' });
  let createRequestCount = 0;
  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/mokelay/create_app') {
      createRequestCount += 1;
    }
  });

  await page.getByTestId('create-app-button').click();
  await expect(page.getByTestId('create-app-alias')).toHaveAttribute('required', '');
  await page.getByTestId('create-app-description').fill('Description without name');
  await page.getByTestId('create-app-submit').click();

  await page.waitForTimeout(250);
  expect(createRequestCount).toBe(0);
  await expect(page.getByTestId('create-app-alias')).toBeVisible();
});

test('edits an app while keeping its UUID read-only', async ({ page }) => {
  const apiState = await resetEditor(page, {
    initialRoute: '/',
    apps: [
      {
        id: 1,
        uuid: 'console',
        alias: 'Console',
        description: 'Internal tools'
      }
    ]
  });

  const updateRequestPromise = page.waitForRequest((request) =>
    request.method() === 'POST' && new URL(request.url()).pathname === '/api/mokelay/update_app_by_uuid'
  );
  await page.getByTestId('edit-app-button-console').click();
  await expect(page.getByTestId('app-uuid')).toHaveValue('console');
  await expect(page.getByTestId('app-uuid')).toBeDisabled();
  await page.getByTestId('create-app-alias').fill('Console Updated');
  await page.getByTestId('create-app-description').fill('Updated internal tools');
  await page.getByTestId('create-app-submit').click();

  const updateRequest = await updateRequestPromise;
  expect(new URL(updateRequest.url()).searchParams.get('uuid')).toBe('console');
  expect(updateRequest.postDataJSON()).toEqual({
    alias: 'Console Updated',
    description: 'Updated internal tools'
  });
  await expect(page.getByRole('row', { name: /Console Updated/ })).toContainText('Updated internal tools');
  expect(apiState.apps.get('console')).toMatchObject({ alias: 'Console Updated' });
});

test('requires an app UUID with at most eight characters', async ({ page }) => {
  await resetEditor(page, { initialRoute: '/' });
  await page.getByTestId('create-app-button').click();

  const uuidInput = page.getByTestId('app-uuid');
  await expect(uuidInput).toHaveAttribute('required', '');
  await expect(uuidInput).toHaveAttribute('maxlength', '8');
  await expect(uuidInput).toHaveCSS('border-top-width', '1px');
});

test('removes root API and page navigation entries', async ({ page }) => {
  await resetEditor(page, { initialRoute: '/' });

  await expect(page.locator('nav a[href="#/apis"]')).toHaveCount(0);
  await expect(page.locator('nav a[href="#/pages"]')).toHaveCount(0);

  await page.goto('/#/pages');
  await expect(page.getByTestId('not-found-page')).toContainText('404');
  await expect(page.getByRole('heading', { name: '页面不存在' })).toBeVisible();
});
