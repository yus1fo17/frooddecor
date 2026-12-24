// İşə salmaq: node --test tests/order.test.mjs
// Sifariş və yükləmə məntiqi: saxta DOM və fetch ilə, server tələb olunmur
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const code = readFileSync(new URL('../public/js/app.js', import.meta.url), 'utf8');
const data = { settings: { whatsapp: '000', deliveryFee: 5 }, fruits: [], packages: [], products: [{ id: 'p1', name: 'Buket', price: 10 }, { id: 'p2', name: 'Səbət', price: 20 }] };
const reply = (status, body) => ({ status, ok: status < 300, json: async () => { if (typeof body === 'string') throw new SyntaxError('html'); return body; } });
const wait = () => new Promise((r) => setTimeout(r, 80));

async function start({ get = () => reply(200, data), post, online = true } = {}) {
  const els = new Map(), calls = [], opened = [];
  const el = () => {
    const on = {};
    return {
      on, hidden: false, disabled: false, textContent: '', innerHTML: '', href: '', dataset: {}, style: {},
      classList: { list: new Set(), add(c) { this.list.add(c); }, remove(c) { this.list.delete(c); }, toggle() {}, contains: () => true },
      addEventListener: (t, f) => { on[t] = f; }, reset() { this.wasReset = true; },
    };
  };
  const $ = (s) => els.get(s) || els.set(s, el()).get(s);
  const store = new Map([['fd_cart', JSON.stringify([{ key: 'k', type: 'product', productId: 'p1', qty: 2 }])]]);
  vm.runInNewContext(code, {
    document: { querySelector: $, querySelectorAll: () => [], addEventListener() {} },
    window: { addEventListener() {}, dispatchEvent() {}, open: (u) => { opened.push(u); return null; } },
    localStorage: { getItem: (k) => store.get(k), setItem: (k, v) => store.set(k, v) },
    navigator: { onLine: online },
    crypto,
    fetch: async (url, opt) => {
      calls.push(url);
      if (url === 'api/orders') return post(opt);
      return url === 'data.json' ? reply(200, data) : get(opt);
    },
    setTimeout: (f, ms) => setTimeout(f, ms / 1000), clearTimeout, AbortController,
    CustomEvent: class {}, IntersectionObserver: class { observe() {} },
    FormData: class { *[Symbol.iterator]() { yield ['name', 'Test']; yield ['phone', '000']; } },
  });
  await wait();
  const submit = () => $('#checkoutForm').on.submit({ preventDefault() {}, target: $('#checkoutForm') });
  const cart = () => JSON.parse(store.get('fd_cart'));
  return { $, calls, opened, submit, cart };
}

test('api/public 404: statik rejim', async () => {
  const t = await start({ get: () => reply(404, 'html') });
  await t.submit();
  assert.equal(t.opened.length, 1);
  assert.equal(t.$('#sTitle').textContent, 'Sifariş hələ göndərilməyib');
  assert.equal(t.cart().length, 1, 'səbət təsdiqə qədər qalır');
  t.$('#sSent').on.click();
  assert.equal(t.cart().length, 0);
});

for (const [name, get] of [
  ['500', () => reply(500, { error: 'x' })],
  ['HTML 500', () => reply(500, '<html>')],
  ['şəbəkə xətası', () => { throw new TypeError('Failed to fetch'); }],
  ['vaxt aşımı', ({ signal }) => new Promise((_, no) => signal.addEventListener('abort', () => no(new Error('abort'))))],
]) {
  test(`api/public ${name}: statik rejimə keçmir, 2 təkrar cəhd`, async () => {
    const t = await start({ get });
    assert.equal(t.$('#loadError').hidden, false);
    assert.deepEqual(t.calls, ['api/public', 'api/public', 'api/public']);
    assert.equal(t.cart().length, 1);
  });
}

test('uğur yalnız server nömrə qaytaranda', async () => {
  const t = await start({ post: () => reply(201, { number: 1001, total: 25 }) });
  await t.submit();
  assert.equal(t.$('#sNumber').textContent, '#1001');
  assert.equal(t.cart().length, 0);
});

for (const [name, post, text] of [
  ['500', () => reply(500, '<html>'), /iki dəfə/],
  ['nömrəsiz 200', () => reply(200, {}), /iki dəfə/],
  ['cavab itib', () => { throw new TypeError('Failed to fetch'); }, /iki dəfə/],
  ['400', () => reply(400, { error: 'Səbət boşdur' }), /qəbul edilmədi: Səbət boşdur/],
]) {
  test(`POST ${name}: səbət və forma qalır, WhatsApp ehtiyatı`, async () => {
    const t = await start({ post });
    await t.submit();
    assert.match(t.$('#formError').textContent, text);
    assert.match(t.$('#fallbackWa').href, /^https:\/\/wa\.me\/000\?text=/);
    assert.equal(t.$('#fallbackWa').hidden, false);
    assert.equal(t.cart().length, 1);
    assert.ok(!t.$('#checkoutForm').wasReset);
  });
}

test('offline: sorğu göndərilmir', async () => {
  const t = await start({ online: false });
  await t.submit();
  assert.match(t.$('#formError').textContent, /İnternet bağlantısı yoxdur/);
  assert.ok(!t.calls.includes('api/orders'));
});

test('ikiqat göndərmə: bir POST', async () => {
  let done;
  const t = await start({ post: () => new Promise((r) => { done = r; }) });
  const a = t.submit(), b = t.submit();
  done(reply(201, { number: 1, total: 1 }));
  await Promise.all([a, b]);
  assert.equal(t.calls.filter((u) => u === 'api/orders').length, 1);
});

test('uğur pəncərəsi ikiqat klikin ikinci klikini udur, tək kliki yox', async () => {
  const t = await start({ get: () => reply(404, 'html') });
  const swallowed = (detail) => {
    let stopped = false, prevented = false;
    t.$('#successModal').on.click({ detail, stopPropagation() { stopped = true; }, preventDefault() { prevented = true; } });
    return stopped && prevented;
  };
  assert.ok(swallowed(2));
  assert.ok(swallowed(3));
  assert.ok(!swallowed(1), 'fon kliki və Bağla işləyir');
  assert.ok(!swallowed(0), 'klaviatura ilə basma işləyir');
});

test('göndəriş zamanı əlavə olunan məhsul səbətdə qalır', async () => {
  let done, body, message;
  const t = await start({ post: (opt) => { body = JSON.parse(opt.body); return new Promise((r) => { done = r; }); } });
  const sending = t.submit();
  const add = (id) => t.$('#products').on.click({ target: { closest: (s) => (s === '[data-add-product]' ? { dataset: { addProduct: id } } : null) } });
  add('p1');
  add('p2');
  done(reply(201, { number: 7, total: 25 }));
  await sending;
  message = decodeURIComponent(t.$('#sWhatsapp').href);
  assert.equal(body.items[0].qty, 2);
  assert.deepEqual(t.cart().map((i) => [i.productId, i.qty]), [['p1', 1], ['p2', 1]]);
  assert.match(message, /Buket x2/);
  assert.doesNotMatch(message, /Səbət x/);
});

test('göndəriş zamanı forma bağlanıbsa, xəta ilə yenidən açılır', async () => {
  let done;
  const t = await start({ post: () => new Promise((r) => { done = r; }) });
  const sending = t.submit();
  t.$('#checkoutModal').classList.remove('open');
  done(reply(500, '<html>'));
  await sending;
  assert.ok(t.$('#checkoutModal').classList.list.has('open'));
});
