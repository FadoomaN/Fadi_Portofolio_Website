import { expect, test } from './fixtures';

const PUBLIC = 'http://127.0.0.1:3111';

for (const [name, address] of [
  ['a public page', `${PUBLIC}/about`],
  ['sign-in', '/login'],
  ['a missing page', `${PUBLIC}/no-such-page`],
]) {
  test(`${name} is sent with the security headers`, async ({ page }) => {
    const headers = (await page.goto(address))!.headers();
    expect(headers).toMatchObject({
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'referrer-policy': 'strict-origin-when-cross-origin',
    });
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(headers['x-powered-by']).toBeUndefined();
  });
}

test('an API answer is sent with the security headers', async ({ page }) => {
  await page.goto('/login');
  const value = await page.evaluate(async () =>
    (await fetch('/api/admin/items')).headers.get('x-content-type-options'),
  );
  expect(value).toBe('nosniff');
});

test('each response has its own nonce, and an injected script does not run', async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  const nonce = async () =>
    /'nonce-([^']+)'/.exec((await page.goto(`${PUBLIC}/about`))!.headers()['content-security-policy'])?.[1];
  const first = await nonce();
  expect(first).toBeTruthy();
  expect(await nonce()).not.toBe(first);

  const ran = await page.evaluate(async () => {
    document.body.insertAdjacentHTML('beforeend', '<img src="/missing.png" onerror="window.injected = true">');
    await new Promise((resolve) => setTimeout(resolve, 500));
    return 'injected' in window;
  });
  expect(ran).toBe(false);
});

test('WebGL, canvas images and blob workers are allowed', async ({ page }) => {
  await page.goto(`${PUBLIC}/about`);
  const result = await page.evaluate(async () => {
    const worker = new Worker(URL.createObjectURL(new Blob(['postMessage("ready")'], { type: 'text/javascript' })));
    const answer = await new Promise((resolve) => {
      worker.onmessage = ({ data }) => resolve(data);
    });
    const image = new Image();
    image.src = document.createElement('canvas').toDataURL();
    await image.decode();
    return { answer, webgl: Boolean(document.createElement('canvas').getContext('webgl')) };
  });
  expect(result).toEqual({ answer: 'ready', webgl: true });
});
