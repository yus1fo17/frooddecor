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

async function start({ get = () => reply(200, data), post, online = true, store = new Map(), name = 'Test', broken = [] } = {}) {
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
  if (!store.has('fd_cart')) store.set('fd_cart', JSON.stringify([{ key: 'k', type: 'product', productId: 'p1', qty: 2 }]));
  vm.runInNewContext(code, {
    document: { querySelector: $, querySelectorAll: () => [], addEventListener() {} },
    window: { addEventListener() {}, dispatchEvent() {}, open: (u) => { opened.push(u); return null; } },
    // broken: xəta atan yaddaş əməliyyatları (kvota, bağlı yaddaş)
    localStorage: Object.fromEntries(Object.entries({ getItem: (k) => store.get(k), setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) })
      .map(([op, f]) => [op, (...a) => { if (broken.includes(op)) throw new Error('QuotaExceededError'); return f(...a); }])),
    navigator: { onLine: online },
    crypto,
    fetch: async (url, opt) => {
      calls.push(url);
      if (url === 'api/orders') return post(opt);
      return url === 'data.json' ? reply(200, data) : get(opt);
    },
    setTimeout: (f, ms) => setTimeout(f, ms / 1000), clearTimeout, AbortController,
    CustomEvent: class {}, IntersectionObserver: class { observe() {} },
    FormData: class { *[Symbol.iterator]() { yield ['name', name]; yield ['phone', '000']; } },
  });
  await wait();
  const submit = () => $('#checkoutForm').on.submit({ preventDefault() {}, target: $('#checkoutForm') });
  const cart = () => JSON.parse(store.get('fd_cart'));
  const add = (id) => $('#products').on.click({ target: { closest: (s) => (s === '[data-add-product]' ? { dataset: { addProduct: id } } : null) } });
  return { $, calls, opened, submit, cart, add, store };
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
  ['500', () => reply(500, '<html>'), /dəyişmədən təkrar göndərmək təhlükəsizdir/],
  ['nömrəsiz 200', () => reply(200, {}), /dəyişmədən təkrar göndərmək təhlükəsizdir/],
  ['cavab itib', () => { throw new TypeError('Failed to fetch'); }, /dəyişmədən təkrar göndərmək təhlükəsizdir/],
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

// server cavabı "status"-a görə; göndərilən açarlar yığılır
const posting = (keys, status) => (opt) => { keys.push(JSON.parse(opt.body).idempotencyKey); return status === 201 ? reply(201, { number: 1001, total: 25 }) : reply(status, status === 409 ? { error: 'açar' } : '<html>'); };

test('təkrar cəhd (səhifə yenilənsə də) eyni açarı göndərir', async () => {
  const keys = [];
  const t = await start({ post: posting(keys, 500) });
  await t.submit();
  await t.submit();
  const reloaded = await start({ post: posting(keys, 500), store: t.store });
  await reloaded.submit();
  assert.equal(keys.length, 3);
  assert.match(keys[0], /^[0-9a-f]{32}$/);
  assert.equal(new Set(keys).size, 1);
  assert.doesNotMatch(t.store.get('fd_order_key'), /Test|000/, 'yaddaşda müştəri məlumatı yoxdur');
});

test('məlumat və ya səbət dəyişəndə açar dəyişir', async () => {
  const keys = [];
  const t = await start({ post: posting(keys, 500) });
  await t.submit();
  await (await start({ post: posting(keys, 500), store: t.store, name: 'Başqa' })).submit();
  t.store.set('fd_cart', JSON.stringify([{ key: 'z', type: 'product', productId: 'p2', qty: 1 }]));
  await (await start({ post: posting(keys, 500), store: t.store, name: 'Başqa' })).submit();
  assert.equal(new Set(keys).size, 3);
});

test('uğurdan, 409-dan və bir gündən sonra yeni açar', async () => {
  for (const status of [201, 409]) {
    const keys = [], store = new Map();
    await (await start({ post: posting(keys, status), store })).submit();
    store.delete('fd_cart');
    await (await start({ post: posting(keys, 500), store })).submit();
    assert.notEqual(keys[0], keys[1], String(status));
  }
  const keys = [], store = new Map();
  await (await start({ post: posting(keys, 500), store })).submit();
  const saved = JSON.parse(store.get('fd_order_key'));
  store.set('fd_order_key', JSON.stringify({ ...saved, at: saved.at - 25 * 60 * 60 * 1000 }));
  await (await start({ post: posting(keys, 500), store })).submit();
  assert.notEqual(keys[0], keys[1]);
});

for (const broken of [['setItem'], ['getItem'], ['removeItem'], ['getItem', 'setItem', 'removeItem']]) {
  test(`yaddaş xətası (${broken}): sifariş göndərilir, təkrarda eyni açar, uğurdan sonra yeni`, async () => {
    const keys = [];
    let status = 500;
    const t = await start({ broken, post: (opt) => posting(keys, status)(opt) });
    // yaddaş oxunmursa, səbət boş başlayır
    if (broken.includes('getItem')) t.add('p1');
    await t.submit();
    assert.equal(t.$('#submitOrder').disabled, false);
    await t.submit();
    status = 201;
    await t.submit();
    assert.equal(t.$('#sNumber').textContent, '#1001');
    t.add('p1');
    if (!broken.includes('getItem')) t.add('p1'); // əvvəlki ilə eyni məzmun: 2 ədəd
    await t.submit();
    assert.equal(keys.length, 4);
    assert.match(keys[0], /^[0-9a-f]{32}$/);
    assert.equal(new Set(keys.slice(0, 3)).size, 1);
    assert.notEqual(keys[3], keys[0]);
  });
}

test('yaddaş yazılmırsa, dəyişən məzmun yeni açar alır', async () => {
  const keys = [];
  const t = await start({ broken: ['setItem'], post: posting(keys, 500) });
  await t.submit();
  t.add('p2');
  await t.submit();
  await t.submit();
  assert.notEqual(keys[0], keys[1]);
  assert.equal(keys[1], keys[2]);
});
