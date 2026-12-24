// Exercise the real workspace APIs in an empty browser context. No credentials
// or request mocks are used here. The website tests cover the logged-in return.
import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';

const editor = 'https://127.0.0.1:5173';
const api = 'https://127.0.0.1:' + Number(process.env.LARK_API_PORT || 8787);
const website = 'https://127.0.0.1:3000';
const route = '/workspace?mode=compact#/pages/example/edit';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ ignoreHTTPSErrors: true });
  // Chromium drops response bodies on cross-origin navigation by default.
  const network = await page.context().newCDPSession(page);
  await network.send('Network.enable', { enableDurableMessages: true, maxTotalBufferSize: 10_000_000 });
  let hmrConnected = false;
  page.on('websocket', (socket) => {
    if (new URL(socket.url()).origin !== 'wss://127.0.0.1:5173') return;
    socket.on('framereceived', ({ payload }) => {
      if (typeof payload === 'string' && JSON.parse(payload).type === 'connected') hmrConnected = true;
    });
  });
  const [navigation, { me, session }] = await Promise.all([
    page.goto('https://localhost:5173' + route, { waitUntil: 'commit' }),
    page.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname === '/api/mokelay/me' && url.searchParams.get('purpose') === 'editor-auth';
    }).then(async (me) => ({ me, session: await me.json() }))
  ]);
  assert.equal(new URL(navigation.url()).origin, editor);
  assert.equal(new URL(me.url()).origin, api);
  assert.equal(me.status(), 200);
  assert.equal(await me.headerValue('access-control-allow-origin'), editor);
  assert.equal(await me.headerValue('access-control-allow-credentials'), 'true');
  assert.equal(session.ok, true);
  assert.equal(session.data.loggedIn, false);

  await page.waitForURL((url) => url.origin === website && url.pathname === '/login', { waitUntil: 'commit' });
  const login = new URL(page.url());
  assert.equal(login.searchParams.get('redirect'), route);
  assert.equal(login.searchParams.get('redirect_origin'), editor);
  await expect(page.locator('form input[name="password"]')).toBeVisible();
  assert.ok(hmrConnected, 'Editor HMR should receive the secure WebSocket handshake');
  console.log('Passed editor HTTPS, HMR, credentialed session check and website login redirect at ' + api);
} finally {
  await browser.close();
}
