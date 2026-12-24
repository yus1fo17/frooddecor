// Fruit Decor — meyvə buketləri və səbətləri saytı
// Heç bir əlavə paket tələb etmir: `node server.js`
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { catalog } = require('./catalog');

const PORT = Number(process.env.PORT) || 3000;
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const UPLOAD_DIR = path.join(PUBLIC_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const MAX_BODY = 8 * 1024 * 1024; // 8 MB (şəkil yükləmə üçün)

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// ---------- Köməkçi funksiyalar ----------
const uid = () => crypto.randomBytes(6).toString('hex');
const round2 = (n) => Math.round(n * 100) / 100;
const hashPassword = (pw, salt) => crypto.scryptSync(String(pw), salt, 64).toString('hex');

function seed() {
  const salt = crypto.randomBytes(16).toString('hex');
  const c = catalog();
  return {
    settings: c.settings,
    admin: { salt, passwordHash: hashPassword(process.env.ADMIN_PASSWORD || 'admin123', salt) },
    fruits: c.fruits,
    packages: c.packages,
    products: c.products,
    orders: [],
  };
}

let db;
let saved; // diskdəki son vəziyyət: yazma alınmasa, yaddaş buna qaytarılır
function loadDb() {
  if (!fs.existsSync(DB_FILE)) {
    // serverdə ilk quraşdırma hamıya məlum şifrə ilə açılmasın
    const pw = process.env.ADMIN_PASSWORD;
    if (process.env.NODE_ENV === 'production' && (!pw || pw === 'admin123')) {
      console.error('Server başladılmadı: verilənlər bazası ilk dəfə yaranır. ADMIN_PASSWORD mühit dəyişənində standart olmayan şifrə verin.');
      process.exit(1);
    }
    db = seed();
    saveDb();
  } else {
    saved = fs.readFileSync(DB_FILE, 'utf8');
    db = JSON.parse(saved);
  }
}
function saveDb() {
  const tmp = DB_FILE + '.tmp';
  const json = JSON.stringify(db, null, 2);
  try {
    fs.writeFileSync(tmp, json);
    fs.renameSync(tmp, DB_FILE);
  } catch (e) {
    if (saved !== undefined) db = JSON.parse(saved);
    throw e;
  }
  saved = json;
}
loadDb();

// Müştəri səhvi: mətni cavabda göstərilir. Qalan xətalar 500-dür və təfərrüatı yalnız log-a yazılır
class ClientError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

// ---------- Qiymət hesablanması (server tərəfdə — saxtalaşdırıla bilməz) ----------
function priceCustomBouquet(spec) {
  const lines = [];
  let fruitsTotal = 0;
  let grams = 0;
  const merged = new Map();
  for (const item of Array.isArray(spec.fruits) ? spec.fruits.slice(0, 100) : []) {
    const g = Number(item?.grams);
    if (Number.isFinite(g) && g > 0) merged.set(item.fruitId, (merged.get(item.fruitId) || 0) + g);
  }
  for (const [fruitId, rawGrams] of merged) {
    const fruit = db.fruits.find((x) => x.id === fruitId && x.active);
    const g = Math.round(rawGrams);
    if (!fruit || !Number.isFinite(g) || g <= 0) continue;
    const clamped = Math.min(Math.max(g, fruit.minGrams || 0), fruit.maxGrams || 100000);
    const price = round2((clamped / 1000) * fruit.pricePerKg);
    lines.push({ fruitId: fruit.id, name: fruit.name, emoji: fruit.emoji, grams: clamped, pricePerKg: fruit.pricePerKg, price });
    fruitsTotal += price;
    grams += clamped;
  }
  if (!lines.length) throw new ClientError('Buketdə ən azı bir meyvə olmalıdır');
  if (grams < db.settings.minBouquetGrams) throw new ClientError(`Buketin minimum çəkisi ${db.settings.minBouquetGrams} qramdır`);
  const pkg = db.packages.find((p) => p.id === spec.packageId && p.active) || null;
  const total = round2(fruitsTotal + (pkg ? pkg.price : 0) + Number(db.settings.serviceFee || 0));
  return { lines, grams, fruitsTotal: round2(fruitsTotal), package: pkg ? { id: pkg.id, name: pkg.name, price: pkg.price } : null, serviceFee: db.settings.serviceFee, total };
}

// ---------- HTTP köməkçiləri ----------
function send(res, status, data, headers = {}) {
  const body = typeof data === 'string' ? data : JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(new ClientError('Fayl çox böyükdür', 413)); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        // toString/valueOf açarları mətnə çevirməni sındırır; obyekt olmayan gövdə də qəbul edilmir
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8'), (k, v) => {
          if (k === 'toString' || k === 'valueOf') throw new SyntaxError(k);
          return v;
        });
        if (!body || typeof body !== 'object') throw new SyntaxError('body');
        resolve(body);
      } catch { reject(new ClientError('Yanlış JSON')); }
    });
    req.on('error', reject);
  });
}
const parseCookies = (req) => Object.fromEntries(
  (req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((p) => p[0]).map(([k, ...v]) => {
    try { return [k, decodeURIComponent(v.join('='))]; } catch { return [k, '']; } // pozuq cookie
  })
);

// Admin sessiyaları (yaddaşda)
const sessions = new Map(); // token -> expires
const SESSION_MS = 1000 * 60 * 60 * 12;
function isAdmin(req) {
  const t = parseCookies(req).fd_admin;
  const exp = t && sessions.get(t);
  if (!exp) return false;
  if (exp < Date.now()) { sessions.delete(t); return false; }
  return true;
}

// Giriş cəhdlərini məhdudlaşdır
const loginAttempts = new Map();
function tooManyAttempts(ip) {
  const now = Date.now();
  const list = (loginAttempts.get(ip) || []).filter((t) => now - t < 15 * 60 * 1000);
  loginAttempts.set(ip, list);
  return list.length >= 10;
}

// ---------- Sahə təmizləyiciləri ----------
const str = (v, max = 500) => String(v ?? '').trim().slice(0, max);
const num = (v, def = 0) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : def; };
const bool = (v) => v === true || v === 'true' || v === 1;

const SHAPES = ['auto', 'strawberry', 'chocoStrawberry', 'greenPlum', 'cherry', 'grapeBerry', 'grape', 'blueberry', 'mandarin', 'mandarinHalf', 'lime', 'kiwiCrown', 'kiwi', 'pineapple', 'pineappleChunk', 'appleWedge', 'orangeWedge', 'feijoa', 'pomegranate', 'plum', 'apricot', 'apple', 'orange', 'lemon', 'banana', 'mango', 'generic'];
const PKG_STYLES = ['auto', 'basket', 'basketNatural', 'basketPink', 'basketLilac', 'hatbox', 'box', 'wrapPink', 'wrapBlack', 'kraft', 'paper', 'bowl'];
const sanitizers = {
  fruits: (b, old = {}) => ({
    name: str(b.name ?? old.name, 80) || 'Meyvə',
    emoji: str(b.emoji ?? old.emoji, 8),
    image: str(b.image ?? old.image, 300),
    pricePerKg: round2(num(b.pricePerKg ?? old.pricePerKg)),
    step: Math.max(10, Math.round(num(b.step ?? old.step, 100))),
    minGrams: Math.max(0, Math.round(num(b.minGrams ?? old.minGrams, 100))),
    maxGrams: Math.max(10, Math.round(num(b.maxGrams ?? old.maxGrams, 3000))),
    shape: SHAPES.includes(b.shape ?? old.shape) ? (b.shape ?? old.shape) : 'auto',
    color: /^#[0-9a-f]{6}$/i.test(b.color ?? old.color) ? (b.color ?? old.color) : '#e63946',
    active: b.active === undefined ? (old.active ?? true) : bool(b.active),
  }),
  packages: (b, old = {}) => ({
    name: str(b.name ?? old.name, 80) || 'Qablaşdırma',
    description: str(b.description ?? old.description, 300),
    price: round2(num(b.price ?? old.price)),
    style: PKG_STYLES.includes(b.style ?? old.style) ? (b.style ?? old.style) : 'auto',
    image: str(b.image ?? old.image, 300),
    active: b.active === undefined ? (old.active ?? true) : bool(b.active),
  }),
  products: (b, old = {}) => ({
    name: str(b.name ?? old.name, 120) || 'Buket',
    description: str(b.description ?? old.description, 1000),
    price: round2(num(b.price ?? old.price)),
    weight: Math.round(num(b.weight ?? old.weight)),
    emoji: str(b.emoji ?? old.emoji, 8),
    image: str(b.image ?? old.image, 300),
    active: b.active === undefined ? (old.active ?? true) : bool(b.active),
    featured: b.featured === undefined ? (old.featured ?? false) : bool(b.featured),
    composition: str(b.composition ?? old.composition, 600),
    style: PKG_STYLES.includes(b.style ?? old.style) ? (b.style ?? old.style) : 'auto',
  }),
};
const ORDER_STATUSES = ['yeni', 'təsdiqləndi', 'hazırlanır', 'çatdırılır', 'tamamlandı', 'ləğv edildi'];

// ---------- Təkrar sifarişdən qorunma ----------
const ORDER_KEY = /^[A-Za-z0-9_-]{16,64}$/;
// Müştərinin göndərdiyi məzmunun izi. Qiymət və ya çeşid sonradan dəyişsə də, təkrar sorğu eyni sayılır
function orderHash(customer, items) {
  const content = items.map((it) => [it?.type, it?.productId, it?.qty, it?.packageId,
    Array.isArray(it?.fruits) ? it.fruits.map((f) => [f?.fruitId, f?.grams]) : null, it?.arrangement || null]);
  return crypto.createHash('sha256').update(JSON.stringify([customer, content])).digest('hex');
}

// ---------- API ----------
async function handleApi(req, res, url) {
  const p = url.pathname;
  const m = req.method;

  // --- Açıq API ---
  if (p === '/api/public' && m === 'GET') {
    return send(res, 200, {
      settings: db.settings,
      fruits: db.fruits.filter((x) => x.active),
      packages: db.packages.filter((x) => x.active),
      products: db.products.filter((x) => x.active),
    });
  }

  if (p === '/api/quote' && m === 'POST') {
    const body = await readBody(req);
    return send(res, 200, priceCustomBouquet(body));
  }

  if (p === '/api/orders' && m === 'POST') {
    const body = await readBody(req);
    const c = body.customer || {};
    const customer = { name: str(c.name, 100), phone: str(c.phone, 40), address: str(c.address, 300), date: str(c.date, 40), note: str(c.note, 1000) };
    if (!customer.name || !customer.phone) throw new ClientError('Ad və telefon nömrəsi mütləqdir');
    const requested = Array.isArray(body.items) ? body.items.slice(0, 50) : [];
    // Açarsız köhnə klientlər əvvəlki kimi işləyir. Buradan saveDb-yə qədər await yoxdur,
    // ona görə paralel təkrarlar da bir sifariş yaradır
    const key = body.idempotencyKey ?? null;
    let requestHash;
    if (key !== null) {
      if (typeof key !== 'string' || !ORDER_KEY.test(key)) throw new ClientError('Sifariş açarı yanlışdır');
      requestHash = orderHash(customer, requested);
      const existing = db.orders.find((o) => o.idempotencyKey === key);
      if (existing) {
        if (existing.requestHash !== requestHash) throw new ClientError('Bu sifariş açarı başqa məzmunlu sifariş üçün işlədilib. Yenidən göndərin.', 409);
        if (existing.status === 'ləğv edildi') throw new ClientError('Bu məlumatla əvvəlki sifarişiniz ləğv edilib. Yeni sifariş üçün yenidən göndərin', 409);
        return send(res, 200, { ok: true, number: existing.number, total: existing.total });
      }
    }
    const items = [];
    for (const it of requested) {
      if (!it) continue;
      const qty = Math.min(Math.max(1, Math.round(num(it.qty, 1))), 99);
      if (it.type === 'product') {
        const prod = db.products.find((x) => x.id === it.productId && x.active);
        if (!prod) continue;
        items.push({ type: 'product', productId: prod.id, name: prod.name, unitPrice: prod.price, qty, total: round2(prod.price * qty) });
      } else if (it.type === 'custom') {
        const q = priceCustomBouquet(it);
        const a = it.arrangement && typeof it.arrangement === 'object' ? it.arrangement : null;
        const arrangement = a ? { label: String(a.label || '').slice(0, 120), pattern: String(a.pattern || '').slice(0, 20), text: String(a.text || '').slice(0, 2), accent: String(a.accent || '').slice(0, 60), decor: (Array.isArray(a.decor) ? a.decor : []).filter((d) => ['lettuce', 'gypsophila', 'redberries'].includes(d)) } : null;
        items.push({ type: 'custom', name: 'Fərdi buket', details: q, arrangement, unitPrice: q.total, qty, total: round2(q.total * qty) });
      }
    }
    if (!items.length) throw new ClientError('Səbət boşdur');
    const subtotal = round2(items.reduce((s, i) => s + i.total, 0));
    const deliveryFee = Number(db.settings.deliveryFee || 0);
    const order = {
      id: uid(),
      number: (db.orders.reduce((mx, o) => Math.max(mx, o.number || 0), 1000)) + 1,
      createdAt: new Date().toISOString(),
      status: 'yeni',
      customer, items, subtotal, deliveryFee,
      total: round2(subtotal + deliveryFee),
      ...(key !== null && { idempotencyKey: key, requestHash }),
    };
    db.orders.unshift(order);
    saveDb();
    return send(res, 201, { ok: true, number: order.number, total: order.total });
  }

  // --- Admin giriş ---
  if (p === '/api/admin/login' && m === 'POST') {
    const ip = req.socket.remoteAddress || '';
    if (tooManyAttempts(ip)) return send(res, 429, { error: 'Çox cəhd edildi. 15 dəqiqə sonra yenidən yoxlayın.' });
    const body = await readBody(req);
    const ok = crypto.timingSafeEqual(
      Buffer.from(hashPassword(body.password || '', db.admin.salt), 'hex'),
      Buffer.from(db.admin.passwordHash, 'hex')
    );
    if (!ok) { loginAttempts.get(ip).push(Date.now()); return send(res, 401, { error: 'Şifrə yanlışdır' }); }
    const token = crypto.randomBytes(32).toString('hex');
    sessions.set(token, Date.now() + SESSION_MS);
    return send(res, 200, { ok: true }, { 'Set-Cookie': `fd_admin=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_MS / 1000}` });
  }
  if (p === '/api/admin/logout' && m === 'POST') {
    sessions.delete(parseCookies(req).fd_admin);
    return send(res, 200, { ok: true }, { 'Set-Cookie': 'fd_admin=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
  }

  // --- Qorunan admin API ---
  if (p.startsWith('/api/admin/')) {
    if (!isAdmin(req)) return send(res, 401, { error: 'Giriş tələb olunur' });
    const parts = p.split('/').filter(Boolean).slice(2); // [collection, id?]
    const [col, id] = parts;

    if (col === 'me') return send(res, 200, { ok: true });

    if (col === 'data' && m === 'GET') {
      const { admin, ...rest } = db;
      return send(res, 200, { ...rest, statuses: ORDER_STATUSES });
    }

    if (col === 'settings' && m === 'PUT') {
      const b = await readBody(req);
      const s = db.settings;
      for (const k of ['shopName', 'slogan', 'phone', 'whatsapp', 'instagram', 'address', 'workHours', 'currency']) if (b[k] !== undefined) s[k] = str(b[k], 200);
      for (const k of ['serviceFee', 'deliveryFee', 'minBouquetGrams']) if (b[k] !== undefined) s[k] = round2(num(b[k], s[k]));
      saveDb();
      return send(res, 200, s);
    }

    if (col === 'password' && m === 'PUT') {
      const b = await readBody(req);
      const cur = hashPassword(b.current || '', db.admin.salt);
      if (cur !== db.admin.passwordHash) return send(res, 400, { error: 'Cari şifrə yanlışdır' });
      if (String(b.next || '').length < 6) return send(res, 400, { error: 'Yeni şifrə ən azı 6 simvol olmalıdır' });
      db.admin.salt = crypto.randomBytes(16).toString('hex');
      db.admin.passwordHash = hashPassword(b.next, db.admin.salt);
      saveDb();
      return send(res, 200, { ok: true });
    }

    if (col === 'upload' && m === 'POST') {
      const b = await readBody(req);
      const match = /^data:image\/(png|jpe?g|webp|gif);base64,(.+)$/.exec(b.dataUrl || '');
      if (!match) return send(res, 400, { error: 'Yalnız PNG, JPG, WEBP və ya GIF şəkil yükləyin' });
      const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
      const name = `${Date.now()}-${uid()}.${ext}`;
      fs.writeFileSync(path.join(UPLOAD_DIR, name), Buffer.from(match[2], 'base64'));
      return send(res, 200, { url: `/uploads/${name}` });
    }

    // Gövdə axtarışdan əvvəl oxunur: gözləmə zamanı db geri qaytarılsa, köhnə obyekt dəyişdirilməsin
    if (col === 'orders' && id) {
      const b = m === 'PUT' ? await readBody(req) : null;
      const order = db.orders.find((o) => o.id === id);
      if (!order) return send(res, 404, { error: 'Tapılmadı' });
      if (m === 'PUT') {
        if (ORDER_STATUSES.includes(b.status)) order.status = b.status;
        if (b.adminNote !== undefined) order.adminNote = str(b.adminNote, 1000);
        saveDb();
        return send(res, 200, order);
      }
      if (m === 'DELETE') {
        db.orders = db.orders.filter((o) => o.id !== id);
        saveDb();
        return send(res, 200, { ok: true });
      }
    }

    if (Object.hasOwn(sanitizers, col || '')) {
      const b = m === 'POST' || m === 'PUT' ? await readBody(req) : null;
      const list = db[col];
      if (!id && m === 'POST') {
        const item = { id: uid(), ...sanitizers[col](b) };
        list.push(item);
        saveDb();
        return send(res, 201, item);
      }
      const idx = list.findIndex((x) => x.id === id);
      if (idx === -1) return send(res, 404, { error: 'Tapılmadı' });
      if (m === 'PUT') {
        list[idx] = { id, ...sanitizers[col](b, list[idx]) };
        saveDb();
        return send(res, 200, list[idx]);
      }
      if (m === 'DELETE') {
        list.splice(idx, 1);
        saveDb();
        return send(res, 200, { ok: true });
      }
    }
  }

  return send(res, 404, { error: 'Tapılmadı' });
}

// ---------- Statik fayllar ----------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};
function serveStatic(req, res, url) {
  let rel;
  try { rel = decodeURIComponent(url.pathname); } catch { throw new ClientError('Yanlış ünvan'); }
  if (rel.includes('\0')) throw new ClientError('Yanlış ünvan');
  if (rel === '/admin' || rel === '/admin/') rel = '/admin/index.html';
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR + path.sep)) { res.writeHead(403); return res.end(); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Səhifə tapılmadı');
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': rel.startsWith('/uploads/') ? 'public, max-age=86400' : 'no-cache',
    });
    fs.createReadStream(file).pipe(res);
  });
}

http.createServer(async (req, res) => {
  try {
    let url;
    try { url = new URL(req.url, `http://${req.headers.host || 'localhost'}`); } catch { throw new ClientError('Yanlış ünvan'); }
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    serveStatic(req, res, url);
  } catch (e) {
    if (e instanceof ClientError) return send(res, e.status, { error: e.message });
    console.error(e);
    send(res, 500, { error: 'Daxili server xətası' });
  }
}).listen(PORT, () => {
  console.log(`\n🍓 Frood Decor işləyir:  http://localhost:${PORT}`);
  console.log(`🔐 Admin panel:          http://localhost:${PORT}/admin`);
  if (!process.env.ADMIN_PASSWORD) console.log('   (ilkin admin şifrəsi README-dədir — paneldə dəyişin)\n');
});
