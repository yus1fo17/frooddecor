// İşə salmaq: node --test tests/server.test.mjs
// Server müvəqqəti qovluqdakı surətdə işə salınır: layihənin data/ qovluğuna toxunulmur
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { request as httpRequest } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PASSWORD = 'test-sifresi-1';

function copy() {
  const dir = mkdtempSync(path.join(tmpdir(), 'fd-server-'));
  for (const f of ['server.js', 'catalog.js']) cpSync(path.join(root, f), path.join(dir, f));
  return dir;
}
const freePort = () => new Promise((done) => {
  const s = createServer().listen(0, () => { const { port } = s.address(); s.close(() => done(port)); });
});

// Server ya "işləyir" yazır, ya da xəta ilə bağlanır
async function start(dir, env = {}) {
  const port = await freePort();
  const { NODE_ENV, ADMIN_PASSWORD, ...base } = process.env;
  const child = spawn(process.execPath, [path.join(dir, 'server.js')], { env: { ...base, PORT: String(port), ...env } });
  let out = '';
  const result = await new Promise((done, fail) => {
    const timer = setTimeout(() => { child.kill(); fail(new Error('server başlamadı: ' + out)); }, 10000);
    const finish = (r) => { clearTimeout(timer); done(r); };
    child.stdout.on('data', (c) => { out += c; if (out.includes('Admin panel')) finish({ running: true }); });
    child.stderr.on('data', (c) => (out += c));
    child.on('exit', (code) => finish({ running: false, code }));
  });
  const api = async (url, body, { method = 'POST', headers = {} } = {}) => {
    const res = await fetch(`http://127.0.0.1:${port}${url}`, { method: body === undefined ? 'GET' : method, headers: { 'Content-Type': 'application/json', ...headers }, body: typeof body === 'string' || body === undefined ? body : JSON.stringify(body) });
    const text = await res.text();
    let data = text;
    try { data = JSON.parse(text); } catch { /* mətn */ }
    return { status: res.status, data, text, headers: res.headers };
  };
  const db = () => JSON.parse(readFileSync(path.join(dir, 'data', 'db.json'), 'utf8'));
  const stop = () => new Promise((done) => { if (child.exitCode !== null || child.signalCode) return done(); child.on('exit', done); child.kill(); });
  return { ...result, port, api, db, stop, log: () => out };
}

async function withServer(fn, env) {
  const dir = copy();
  const s = await start(dir, env);
  try { await fn(s, dir); } finally { await s.stop(); rmSync(dir, { recursive: true, force: true }); }
}

const order = (s, extra = {}, qty = 1) => ({ customer: { name: 'Test', phone: '000' }, items: [{ key: 'k', type: 'product', productId: s.db().products[0].id, qty }], ...extra });
const KEY = 'a'.repeat(32);

test('eyni açarla təkrar sifariş yeni sifariş yaratmır', () => withServer(async (s, dir) => {
  const body = order(s, { idempotencyKey: KEY });
  const first = await s.api('/api/orders', body);
  assert.equal(first.status, 201);
  // səbət sətrinin açarı fərqli olsa da məzmun eynidir
  const again = await s.api('/api/orders', { ...body, items: [{ ...body.items[0], key: 'başqa' }] });
  assert.equal(again.status, 200);
  assert.deepEqual(again.data, first.data);
  assert.equal(s.db().orders.length, 1);
  // server yenidən başlayanda da
  await s.stop();
  const t = await start(dir);
  try {
    assert.equal((await t.api('/api/orders', body)).data.number, first.data.number);
    assert.equal(t.db().orders.length, 1);
  } finally { await t.stop(); }
}));

test('paralel təkrar: bir sifariş', () => withServer(async (s) => {
  const body = order(s, { idempotencyKey: KEY });
  const all = await Promise.all(Array.from({ length: 10 }, () => s.api('/api/orders', body)));
  assert.equal(new Set(all.map((r) => r.data.number)).size, 1);
  assert.equal(all.filter((r) => r.status === 201).length, 1);
  assert.equal(s.db().orders.length, 1);
}));

test('cavab yolda itir: təkrar göndəriş eyni nömrəni qaytarır', () => withServer(async (s) => {
  const body = JSON.stringify(order(s, { idempotencyKey: KEY }));
  // gövdə göndərilir, cavab oxunmadan bağlantı qırılır
  await new Promise((done) => {
    const req = httpRequest({ port: s.port, host: '127.0.0.1', path: '/api/orders', method: 'POST', headers: { 'Content-Length': Buffer.byteLength(body) } });
    req.on('error', () => {});
    req.end(body, () => setTimeout(() => { req.destroy(); done(); }, 100));
  });
  assert.equal(s.db().orders.length, 1);
  const again = await s.api('/api/orders', body);
  assert.equal(again.status, 200);
  assert.equal(again.data.number, s.db().orders[0].number);
  assert.equal(s.db().orders.length, 1);
}));

test('eyni açar başqa məzmunla: 409, sifariş yaranmır', () => withServer(async (s) => {
  await s.api('/api/orders', order(s, { idempotencyKey: KEY }));
  for (const body of [order(s, { idempotencyKey: KEY }, 2), order(s, { idempotencyKey: KEY, customer: { name: 'Test', phone: '111' } })]) {
    const r = await s.api('/api/orders', body);
    assert.equal(r.status, 409);
    assert.match(r.data.error, /başqa məzmunlu/);
  }
  assert.equal(s.db().orders.length, 1);
}));

test('açarın uzunluğu və formatı yoxlanır; açarsız köhnə klient işləyir', () => withServer(async (s) => {
  for (const idempotencyKey of ['qısa', 'a'.repeat(15), 'a'.repeat(65), 'a'.repeat(20) + '!', 12345678901234567, {}, '']) {
    assert.equal((await s.api('/api/orders', order(s, { idempotencyKey }))).status, 400, JSON.stringify(idempotencyKey));
  }
  assert.equal(s.db().orders.length, 0);
  for (const idempotencyKey of ['a'.repeat(16), 'A-_9'.repeat(16)]) assert.equal((await s.api('/api/orders', order(s, { idempotencyKey }))).status, 201);
  assert.equal((await s.api('/api/orders', order(s))).status, 201);
  assert.equal((await s.api('/api/orders', order(s))).status, 201);
  assert.equal(s.db().orders.length, 4);
}));

test('müştəri səhvi 4xx', () => withServer(async (s) => {
  for (const [url, body] of [
    ['/api/orders', 'yanlış{'], ['/api/orders', 'null'], ['/api/orders', '5'],
    ['/api/orders', { customer: {}, items: [] }], ['/api/orders', { customer: { name: 'Test', phone: '000' }, items: [null] }],
    ['/api/orders', { customer: { name: { toString: 1 }, phone: '000' } }],
    ['/api/quote', { fruits: [] }],
  ]) {
    const r = await s.api(url, body);
    assert.equal(r.status, 400, `${url} ${JSON.stringify(body)}`);
    assert.ok(r.data.error);
  }
  assert.equal((await s.api('/%E0%A4%A')).status, 400);
  assert.equal((await s.api('/a%00b')).status, 400);
  assert.equal((await s.api('/api/admin/me', undefined)).status, 401);
}));

test('yazma alınmasa: 500, təfərrüat yoxdur, yaddaş geri qayıdır', () => withServer(async (s, dir) => {
  const login = await s.api('/api/admin/login', { password: PASSWORD });
  const headers = { cookie: login.headers.get('set-cookie').split(';')[0] };
  const admin = (url, body, method) => s.api(url, body, { method, headers });
  assert.equal((await s.api('/api/orders', order(s))).status, 201);
  const state = async () => (await admin('/api/admin/data')).data;
  const before = await state();

  // müvəqqəti faylın yerində qovluq: yazma xətası
  const block = path.join(dir, 'data', 'db.json.tmp');
  mkdirSync(block);
  const id = before.orders[0].id;
  for (const r of [
    await s.api('/api/orders', order(s, { idempotencyKey: KEY })),
    await admin(`/api/admin/orders/${id}`, { status: 'tamamlandı' }, 'PUT'),
    await admin(`/api/admin/orders/${id}`, {}, 'DELETE'),
    await admin('/api/admin/settings', { shopName: 'Başqa' }, 'PUT'),
    await admin('/api/admin/fruits', { name: 'Yeni' }, 'POST'),
    await admin(`/api/admin/products/${before.products[0].id}`, {}, 'DELETE'),
  ]) {
    assert.equal(r.status, 500);
    assert.deepEqual(r.data, { error: 'Daxili server xətası' });
    assert.doesNotMatch(r.text, /EISDIR|db\.json|at /);
  }
  assert.deepEqual(await state(), before);

  rmSync(block, { recursive: true });
  const r = await s.api('/api/orders', order(s, { idempotencyKey: KEY }));
  assert.equal(r.status, 201, 'uğursuz cəhdin açarı yadda qalmır');
  assert.equal(r.data.number, before.orders[0].number + 1);
  assert.equal(s.db().orders.length, 2);
}, { ADMIN_PASSWORD: PASSWORD }));

for (const [name, env] of [['verilməyib', {}], ['boşdur', { ADMIN_PASSWORD: '' }], ['admin123-dür', { ADMIN_PASSWORD: 'admin123' }]]) {
  test(`production, yeni baza, ADMIN_PASSWORD ${name}: server başlamır`, () => withServer(async (s, dir) => {
    assert.equal(s.running, false);
    assert.equal(s.code, 1);
    assert.match(s.log(), /ADMIN_PASSWORD/);
    assert.doesNotMatch(s.log(), /admin123/);
    assert.ok(!existsSync(path.join(dir, 'data', 'db.json')));
  }, { NODE_ENV: 'production', ...env }));
}

test('production, yeni baza, ayrıca şifrə: başlayır, şifrə log-a yazılmır', () => withServer(async (s) => {
  assert.ok(s.running);
  assert.equal((await s.api('/api/admin/login', { password: PASSWORD })).status, 200);
  assert.ok(!s.log().includes(PASSWORD));
}, { NODE_ENV: 'production', ADMIN_PASSWORD: PASSWORD }));

test('köhnə formatlı mövcud baza: production-da şifrəsiz başlayır, miqrasiya yoxdur', async () => {
  const dir = copy();
  // əvvəlcə adi baza yaradılır, sonra açar sahəsi olmayan köhnə sifariş əlavə olunur
  const first = await start(dir);
  const db = first.db();
  await first.stop();
  db.orders = [{ id: 'kohne', number: 1007, createdAt: '2026-01-01T00:00:00.000Z', status: 'yeni', customer: { name: 'Test', phone: '000' }, items: [], subtotal: 0, deliveryFee: 0, total: 0 }];
  const file = path.join(dir, 'data', 'db.json');
  writeFileSync(file, JSON.stringify(db));
  const s = await start(dir, { NODE_ENV: 'production' });
  try {
    assert.ok(s.running, s.log());
    assert.equal(readFileSync(file, 'utf8'), JSON.stringify(db), 'başlanğıcda fayl dəyişmir');
    const r = await s.api('/api/orders', order(s, { idempotencyKey: KEY }));
    assert.equal(r.data.number, 1008);
    assert.deepEqual(s.db().orders[1], db.orders[0]);
  } finally { await s.stop(); rmSync(dir, { recursive: true, force: true }); }
});

test('favicon: nisbi yol, hər iki səhifə', () => {
  const read = (f) => readFileSync(path.join(root, 'public', f), 'utf8');
  for (const [page, at] of [['index.html', '/frooddecor/'], ['admin/index.html', '/frooddecor/admin/']]) {
    const href = read(page).match(/<link rel="icon" href="([^"]+)"/)?.[1];
    assert.equal(new URL(href, `http://x${at}`).pathname, '/frooddecor/favicon.svg', page);
  }
  assert.match(read('favicon.svg'), /^<svg /);
});

test('ləğv edilmiş sifarişin təkrarı: 409, yeni açarla yeni sifariş', () => withServer(async (s) => {
  const body = order(s, { idempotencyKey: KEY });
  await s.api('/api/orders', body);
  const login = await s.api('/api/admin/login', { password: PASSWORD });
  const headers = { cookie: login.headers.get('set-cookie').split(';')[0] };
  const set = await s.api(`/api/admin/orders/${s.db().orders[0].id}`, { status: 'ləğv edildi' }, { method: 'PUT', headers });
  assert.equal(set.status, 200);
  const again = await s.api('/api/orders', body);
  assert.equal(again.status, 409);
  assert.match(again.data.error, /ləğv edilib/);
  assert.equal(s.db().orders.length, 1);
  assert.equal((await s.api('/api/orders', { ...body, idempotencyKey: 'b'.repeat(32) })).status, 201);
  assert.equal(s.db().orders.length, 2);
}, { ADMIN_PASSWORD: PASSWORD }));
