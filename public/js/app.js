// Frood Decor — müştəri tərəfi
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const round2 = (n) => Math.round(n * 100) / 100;

  let S = {}; // settings
  let fruits = [], packages = [], products = [];
  const sel = new Map(); // fruitId -> grams
  let packageId = null;
  // Ağıllı düzülüş seçimi
  const arr = { pattern: 'auto', text: 'A', accent: 'auto', decor: null }; // decor: null = avtomatik
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem('fd_cart') || '[]'); } catch { /* yaddaş bağlıdır və ya pozulub */ }
  let STATIC = false; // API yoxdursa (GitHub Pages, 404) sifariş WhatsApp ilə göndərilir

  const money = (n) => `${round2(n).toFixed(2).replace(/\.00$/, '')} ${S.currency || '₼'}`;
  const grams = (g) => (g >= 1000 ? `${round2(g / 1000)} kq` : `${g} q`);
  const visual = (o, cls = '') => (o.image ? `<img src="${esc(o.image)}" alt="" class="${cls}">` : esc(o.emoji || '🍓'));
  // Meyvə üçün: şəkil → 3D render → emoji
  const fruitVisual = (f) => {
    if (f.image) return visual(f);
    const u = window.FD3D?.icon('fruit', f);
    return u ? `<img src="${u}" alt="" class="r3d">` : esc(f.emoji || '🍓');
  };

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => t.classList.remove('show'), 2200);
  }

  // ---------- Yükləmə ----------
  // Vaxt aşımlı sorğu. Cavab JSON deyilsə, data = null olur
  async function request(url, options = {}, ms = 8000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
      const res = await fetch(url, { ...options, signal: ctrl.signal });
      const data = await res.json().catch(() => null);
      return { status: res.status, ok: res.ok, data };
    } finally {
      clearTimeout(timer);
    }
  }
  const isCatalog = (d) => !!d?.settings && [d.fruits, d.packages, d.products].every(Array.isArray);
  async function loadData() {
    let r = await request('api/public');
    // Statik rejim yalnız API həqiqətən olmayanda (404). 5xx və şəbəkə xətası müvəqqətidir
    const isStatic = r.status === 404;
    if (isStatic) r = await request('data.json');
    if (!r.ok || !isCatalog(r.data)) throw new Error('load');
    STATIC = isStatic;
    return r.data;
  }
  // Məlumat gəlməyibsə, yadda saxlanmış səbət "boş" görünməsin
  function renderCartPending() {
    const count = cart.reduce((s, i) => s + i.qty, 0);
    $('#cartCount').textContent = count;
    $('#cartItems').innerHTML = `<div class="empty-cart"><div>🧺</div>${count ? `Səbətinizdə ${count} məhsul yadda saxlanılıb. Məlumat yüklənəndə görünəcək.` : 'Səbətiniz boşdur'}</div>`;
    $('#checkoutBtn').disabled = true;
  }

  async function init() {
    $('#year').textContent = new Date().getFullYear();
    $('#loadError').hidden = true;
    $('#products').innerHTML = '<p class="muted" role="status">Yüklənir…</p>';
    renderCartPending();
    let data;
    for (let attempt = 1; !data; attempt++) {
      try {
        data = await loadData();
      } catch {
        if (attempt === 3) { // ilk cəhd + 2 avtomatik təkrar
          $('#products').innerHTML = '';
          $('#loadError').hidden = false;
          return;
        }
        await new Promise((done) => setTimeout(done, attempt * 1000));
      }
    }
    ({ settings: S, fruits, packages, products } = data);
    packageId = packages[0]?.id || null;
    applySettings();
    renderProducts();
    renderFruits();
    renderPackages();
    updateBuilder();
    cleanCart();
    renderCart();
  }
  $('#retryLoad').addEventListener('click', init);

  function applySettings() {
    document.querySelectorAll('[data-bind]').forEach((el) => { if (S[el.dataset.bind]) el.textContent = S[el.dataset.bind]; });
    document.title = `${S.shopName} — Meyvə buketləri`;
    $('#cPhone').textContent = S.phone;
    $('#cPhone').href = `tel:${(S.phone || '').replace(/\s/g, '')}`;
    $('#cWhatsapp').href = `https://wa.me/${S.whatsapp}`;
    $('#cInstagram').textContent = `@${S.instagram}`;
    $('#cInstagram').href = `https://instagram.com/${S.instagram}`;
  }

  // ---------- Hazır buketlər ----------
  function renderProducts() {
    const list = [...products].sort((a, b) => b.featured - a.featured);
    $('#products').innerHTML = list.length ? list.map((p) => `
      <article class="product">
        <div class="product-img" data-p3d="${p.id}" data-view="${p.id}" role="button" tabindex="0" aria-label="${esc(p.name)} — 3D bax">
          ${window.FD3D ? (p.image ? `<img src="${esc(p.image)}" alt="" class="p-photo">` : '') : visual(p)}
          ${p.featured ? '<span class="tag">Populyar</span>' : ''}
          ${window.FD3D ? '<span class="p3d-badge">360° · 3D bax</span>' : ''}
        </div>
        <div class="product-body">
          <h3>${esc(p.name)}</h3>
          <p>${esc(p.description)}</p>
          <div class="product-foot">
            <span class="price">${money(p.price)}${p.weight ? `<small>~${grams(p.weight)}</small>` : ''}</span>
            <button class="btn btn-primary" data-add-product="${p.id}">Səbətə</button>
          </div>
        </div>
      </article>`).join('') : '<p class="muted" style="text-align:center">Hələ məhsul əlavə edilməyib.</p>';
    window.FD3D?.mountProducts(products, fruits);
  }
  function addProduct(id) {
    const ex = cart.find((i) => i.type === 'product' && i.productId === id);
    if (ex) ex.qty++; else cart.push({ key: crypto.randomUUID?.() || String(Date.now()), type: 'product', productId: id, qty: 1 });
    saveCart();
    toast('Səbətə əlavə edildi ✓');
  }
  // Məhsulun 3D baxışı
  let viewing = null;
  function openProduct(id) {
    const p = products.find((x) => x.id === id);
    if (!p || !window.FD3D) return;
    viewing = p;
    $('#pmName').textContent = p.name;
    $('#pmDesc').textContent = p.description || '';
    $('#pmPrice').innerHTML = `${money(p.price)}${p.weight ? `<small>~${grams(p.weight)}</small>` : ''}`;
    $('#productModal').classList.add('open');
    const d = window.FD3D.showProduct($('#pmStage'), p, fruits);
    const STY = { kraft: 'Kraft kağız', paper: 'Ağ kağız', wrapPink: 'Çəhrayı kağız', wrapBlack: 'Qara kağız', box: 'Məxmər qutu', hatbox: 'Qırmızı qutu', basket: 'Ağ hörmə səbət', basketNatural: 'Təbii hörmə səbət', basketPink: 'Çəhrayı səbət', basketLilac: 'Bənövşəyi səbət', bowl: 'Keramik kasa' };
    $('#pmComp').innerHTML = d.lines.map(({ fruit, grams: g }) => `<li><span>${fruitVisual(fruit)}</span>${esc(fruit.name)}<b>${grams(Math.round(g))}</b></li>`).join('') + `<li class="pm-pkg"><span>🎁</span>${STY[d.style] || ''}</li>`;
    $('#pmPhoto').innerHTML = p.image ? `<img src="${esc(p.image)}" alt="">` : '';
  }
  $('#pmAdd').addEventListener('click', () => { if (viewing) addProduct(viewing.id); });
  $('#products').addEventListener('click', (e) => {
    const id = e.target.closest('[data-add-product]')?.dataset.addProduct;
    if (id) return addProduct(id);
    const v = e.target.closest('[data-view]')?.dataset.view;
    if (v) openProduct(v);
  });
  $('#products').addEventListener('keydown', (e) => { const v = e.target.closest?.('[data-view]')?.dataset.view; if (v && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openProduct(v); } });

  // ---------- Konstruktor ----------
  function fruitCard(f) {
    const g = sel.get(f.id) || 0;
    const on = g > 0;
    const quick = [f.minGrams, f.minGrams * 2, Math.max(f.minGrams * 5, 500)].filter((v, i, a) => v <= f.maxGrams && a.indexOf(v) === i);
    return `
      <div class="fruit ${on ? 'selected' : ''}" data-id="${f.id}" style="--c:${esc(f.color)}">
        <div class="fruit-emoji">${fruitVisual(f)}</div>
        <div class="fruit-name">${esc(f.name)}</div>
        <div class="fruit-price">${money(f.pricePerKg)} / kq</div>
        ${on ? `
          <div class="qty">
            <button type="button" data-act="minus" aria-label="Azalt">−</button>
            <input type="number" inputmode="numeric" value="${g}" step="${f.step}" min="0" aria-label="Qram">
            <button type="button" data-act="plus" aria-label="Artır">+</button>
          </div>
          <div class="fruit-sub">${grams(g)} = ${money((g / 1000) * f.pricePerKg)}</div>`
        : `
          <div class="fruit-add">+ Toxun və əlavə et</div>
          <div class="chips">${quick.map((q) => `<button type="button" data-quick="${q}">${grams(q)}</button>`).join('')}</div>`}
      </div>`;
  }
  function renderFruits() {
    $('#fruitGrid').innerHTML = fruits.map(fruitCard).join('') || '<p class="muted">Meyvə əlavə edilməyib.</p>';
  }
  function rerenderFruit(id) {
    const f = fruits.find((x) => x.id === id);
    const old = $(`.fruit[data-id="${id}"]`);
    if (!f || !old) return;
    old.outerHTML = fruitCard(f);
  }
  function setGrams(id, g) {
    const f = fruits.find((x) => x.id === id);
    if (!f) return;
    g = Math.round(Number(g) || 0);
    if (g <= 0) sel.delete(id);
    else sel.set(id, Math.min(Math.max(g, f.minGrams), f.maxGrams));
    rerenderFruit(id);
    updateBuilder();
  }

  $('#fruitGrid').addEventListener('click', (e) => {
    const card = e.target.closest('.fruit');
    if (!card) return;
    const id = card.dataset.id;
    const f = fruits.find((x) => x.id === id);
    const cur = sel.get(id) || 0;
    const act = e.target.closest('[data-act]')?.dataset.act;
    const quick = e.target.closest('[data-quick]')?.dataset.quick;
    if (quick) return setGrams(id, quick);
    if (act === 'plus') return setGrams(id, cur + f.step);
    if (act === 'minus') return setGrams(id, cur - f.step < f.minGrams ? 0 : cur - f.step);
    if (e.target.tagName === 'INPUT') return;
    if (!cur) setGrams(id, f.minGrams || f.step);
  });
  $('#fruitGrid').addEventListener('change', (e) => {
    if (e.target.tagName !== 'INPUT') return;
    const id = e.target.closest('.fruit').dataset.id;
    const f = fruits.find((x) => x.id === id);
    // qramı addıma yuvarlaqlaşdır
    const v = Math.round((Number(e.target.value) || 0) / f.step) * f.step;
    setGrams(id, v);
  });

  // Qab seçimi kartları
  const PKG_ICONS = {
    kraft: '<svg viewBox="0 0 64 64"><circle cx="32" cy="20" r="14" fill="#e0344b"/><circle cx="22" cy="16" r="6" fill="#7b2cbf"/><circle cx="42" cy="17" r="6" fill="#f4a261"/><path d="M14 24h36L36 60h-8z" fill="#c39566"/><path d="M20 24h24L34 56h-4z" fill="#f4e9da" opacity=".6"/></svg>',
    paper: '<svg viewBox="0 0 64 64"><circle cx="32" cy="20" r="14" fill="#e0344b"/><circle cx="22" cy="16" r="6" fill="#6a994e"/><circle cx="42" cy="17" r="6" fill="#ffb703"/><path d="M14 24h36L36 60h-8z" fill="#f3d7dc"/></svg>',
    box: '<svg viewBox="0 0 64 64"><ellipse cx="32" cy="24" rx="20" ry="9" fill="#e0344b"/><circle cx="24" cy="20" r="6" fill="#ffb703"/><circle cx="40" cy="20" r="6" fill="#6a994e"/><path d="M12 26v22c0 5 9 9 20 9s20-4 20-9V26c0 5-9 9-20 9s-20-4-20-9z" fill="#e9a3b4"/><path d="M12 40c0 5 9 9 20 9s20-4 20-9v5c0 5-9 9-20 9s-20-4-20-9z" fill="#b8925a"/></svg>',
    basket: '<svg viewBox="0 0 64 64"><path d="M14 30C14 10 50 10 50 30" stroke="#7a4b22" stroke-width="4" fill="none"/><circle cx="26" cy="28" r="7" fill="#e0344b"/><circle cx="38" cy="27" r="7" fill="#f4a261"/><path d="M10 32h44l-6 24H16z" fill="#a0703c"/><path d="M12 38h40M14 45h36M15 51h34" stroke="#6f4520" stroke-width="2"/></svg>',
    bowl: '<svg viewBox="0 0 64 64"><circle cx="32" cy="26" r="16" fill="#e0344b"/><circle cx="22" cy="22" r="6" fill="#ffd447"/><circle cx="42" cy="22" r="6" fill="#6a994e"/><circle cx="32" cy="15" r="5" fill="#f4a261"/><path d="M10 32h44c0 13-10 22-22 22S10 45 10 32z" fill="#fbf8f2" stroke="#d4af37" stroke-width="2"/></svg>',
  };
  function pkgStyle(p) {
    if (!p) return 'paper';
    if (p.style && p.style !== 'auto') return p.style;
    const n = `${p.name} ${p.description || ''}`.toLowerCase();
    if (/kasa|vaza|bowl|klassik|qab/.test(n)) return 'bowl';
    if (/səbət|sebet|basket|zənbil/.test(n)) return 'basket';
    if (/qutu|box/.test(n)) return 'box';
    return 'kraft';
  }
  const SVG_OF = { basketNatural: 'basket', basketPink: 'basket', basketLilac: 'basket', hatbox: 'box', wrapPink: 'paper', wrapBlack: 'kraft' };
  const pkgVisual = (p) => { const u = window.FD3D?.icon('pkg', p); const st = pkgStyle(p); return u ? `<img src="${u}" alt="" class="r3d">` : PKG_ICONS[SVG_OF[st] || st] || PKG_ICONS.kraft; };
  function renderPackages() {
    $('#packages').innerHTML = [{ id: '', name: 'Sadə kağız', description: 'Əlavə ödənişsiz', price: 0 }, ...packages].map((p) => `
      <label class="pkg-card">
        <input type="radio" name="pkg" value="${p.id}" ${String(packageId || '') === p.id ? 'checked' : ''}>
        <span class="pkg-icon">${p.image ? `<img src="${esc(p.image)}" alt="">` : pkgVisual(p.id ? p : null)}</span>
        <span class="pkg-name">${esc(p.name)}</span>
        ${p.description ? `<small>${esc(p.description)}</small>` : ''}
        <b class="pkg-price">${p.price ? '+' + money(p.price) : 'Pulsuz'}</b>
      </label>`).join('');
  }
  $('#packages').addEventListener('change', (e) => { packageId = e.target.value || null; updateBuilder(); });

  function calc() {
    const lines = [];
    let fruitsTotal = 0, total_g = 0;
    for (const [id, g] of sel) {
      const f = fruits.find((x) => x.id === id);
      if (!f) continue;
      const price = round2((g / 1000) * f.pricePerKg);
      lines.push({ f, g, price });
      fruitsTotal += price;
      total_g += g;
    }
    const pkg = packages.find((p) => p.id === packageId);
    const pkgPrice = pkg && lines.length ? pkg.price : 0;
    const service = lines.length ? Number(S.serviceFee || 0) : 0;
    return { lines, grams: total_g, fruitsTotal: round2(fruitsTotal), pkg, pkgPrice, service, total: round2(fruitsTotal + pkgPrice + service) };
  }

  // ---------- Ağıllı düzülüş (Fruit Decor qaydaları) ----------
  function arrangement(q) {
    const R = window.FDRecipes;
    if (!R || !q.lines.length) return null;
    const lines = q.lines.map(({ f, g }) => ({ fruit: f, grams: g }));
    const style = window.FD3D?.styleOf(q.pkg) || pkgStyle(q.pkg);
    return R.arrange(lines, style, { pattern: arr.pattern, text: arr.text, accent: arr.accent, decor: arr.decor || undefined, decorAuto: !arr.decor }, (f) => window.FD3D?.shapeOf(f) || f.shape);
  }
  function renderArrange(q, a) {
    const box = $('#arrange');
    box.hidden = !a;
    if (!a) return;
    const R = window.FDRecipes;
    $('#arrPatterns').innerHTML = R.PATTERNS.map((p) => `<button type="button" role="radio" aria-checked="${arr.pattern === p.id}" data-pattern="${p.id}">${p.icon} ${p.label}</button>`).join('');
    const opts = q.lines.map(({ f }) => `<option value="${f.id}" ${arr.accent === f.id ? 'selected' : ''}>${esc(f.name)}</option>`).join('');
    $('#arrAccent').innerHTML = `<option value="auto">Avtomatik${a.accentName ? ` (${esc(a.accentName)})` : ''}</option>${opts}`;
    $('#arrTextWrap').hidden = arr.pattern !== 'letter';
    document.querySelectorAll('#arrDecor input').forEach((i) => { i.checked = a.decor.includes(i.value); });
    $('#arrTips').innerHTML = a.tips.map((t) => `<li>${esc(t)}</li>`).join('');
  }
  $('#arrPatterns').addEventListener('click', (e) => { const p = e.target.closest('[data-pattern]')?.dataset.pattern; if (p) { arr.pattern = p; updateBuilder(); } });
  $('#arrAccent').addEventListener('change', (e) => { arr.accent = e.target.value; updateBuilder(); });
  $('#arrText').addEventListener('input', (e) => { const v = e.target.value.trim().toUpperCase(); if (v) { arr.text = v; updateBuilder(); } });
  $('#arrDecor').addEventListener('change', () => { arr.decor = [...document.querySelectorAll('#arrDecor input:checked')].map((i) => i.value); updateBuilder(); });
  $('#playAsm').addEventListener('click', () => window.FD3D?.assemble('builder'));
  $('#pmAsm').addEventListener('click', () => window.FD3D?.assemble('viewer'));

  function renderPreview(q) {
    // 3D modul üçün məlumat
    const a = arrangement(q);
    renderArrange(q, a);
    const detail = { lines: q.lines.map(({ f, g }) => ({ fruit: f, grams: g })), pkg: q.pkg || null, pattern: a?.pattern || null, center: a?.center || null, decor: a?.decor, decorExplicit: !!arr.decor };
    window.__fdBouquet = detail;
    window.dispatchEvent(new CustomEvent('bouquet:change', { detail }));

    const box = $('#preview');
    if (box.classList.contains('is-3d')) return;
    // 2D ehtiyat görünüş (WebGL olmayan cihazlar üçün)
    const idx = packages.findIndex((p) => p.id === packageId);
    box.classList.remove('pkg-0', 'pkg-1', 'pkg-2');
    if (idx >= 0) box.classList.add(`pkg-${idx % 3}`);
    $('#stageEmpty').hidden = q.lines.length > 0;
    const items = [];
    q.lines.forEach(({ f, g }) => { const n = Math.max(1, Math.round(g / 100)); for (let i = 0; i < n; i++) items.push(f); });
    const max = 46;
    const pick = items.length > max ? items.filter((_, i) => i % Math.ceil(items.length / max) === 0) : items;
    const mixed = pick.map((f, i) => ({ f, k: (i * 7919) % 101 })).sort((a, b) => a.k - b.k).map((x) => x.f);
    const golden = Math.PI * (3 - Math.sqrt(5));
    const spread = Math.min(1, 0.45 + mixed.length / 60);
    $('#preview2d').innerHTML = mixed.map((f, i) => {
      const r = Math.sqrt((i + 0.5) / mixed.length) * 40 * spread;
      const a = i * golden;
      const x = 50 + Math.cos(a) * r;
      const y = 40 + Math.sin(a) * r * 0.85;
      const size = 1.6 + ((i * 37) % 10) / 12;
      return `<span class="pf" style="left:${x}%;top:${y}%;font-size:${size}rem;z-index:${100 - i}">${visual(f)}</span>`;
    }).join('');
  }

  function updateBuilder() {
    const q = calc();
    renderPreview(q);
    const min = Number(S.minBouquetGrams || 0);
    $('#totalWeight').textContent = grams(q.grams);
    $('#weightFill').style.width = `${Math.min(100, (q.grams / Math.max(min * 3, 1)) * 100)}%`;
    const hint = $('#minHint');
    const ok = q.grams >= min && q.lines.length > 0;
    hint.className = ok ? 'ok' : '';
    hint.textContent = !q.lines.length ? `Minimum buket çəkisi: ${grams(min)}` : ok ? '✓ Buket hazırdır' : `Daha ${grams(min - q.grams)} əlavə edin (minimum ${grams(min)})`;

    $('#lines').innerHTML = q.lines.map(({ f, g, price }) => `
      <div class="line">
        <span>${fruitVisual(f)}</span><span class="ln-name">${esc(f.name)}</span>
        <span class="ln-g">${grams(g)}</span><span class="ln-p">${money(price)}</span>
        <button data-remove="${f.id}" aria-label="Sil">✕</button>
      </div>`).join('');
    $('#tFruits').textContent = money(q.fruitsTotal);
    $('#tPackage').textContent = money(q.pkgPrice);
    $('#tPackageName').textContent = `Qab: ${q.pkg ? q.pkg.name : 'Sadə kağız'}`;
    $('#tService').textContent = money(q.service);
    $('#tTotal').textContent = money(q.total);
    $('#addCustom').disabled = !ok;
    $('#mbAdd').disabled = !ok;
    $('#mbTotal').textContent = `${money(q.total)} · ${grams(q.grams)}`;
    $('#mobileBar').classList.toggle('show', q.lines.length > 0 && builderVisible);
  }
  $('#lines').addEventListener('click', (e) => { const id = e.target.closest('[data-remove]')?.dataset.remove; if (id) setGrams(id, 0); });
  $('#resetBuilder').addEventListener('click', () => { sel.clear(); renderFruits(); updateBuilder(); });

  function arrangementSummary(q) {
    const a = arrangement(q);
    if (!a) return null;
    const P = window.FDRecipes.PATTERNS.find((p) => p.id === a.pattern?.type);
    const accent = fruits.find((f) => f.id === a.pattern?.accent);
    return { pattern: a.pattern?.type || 'none', text: a.pattern?.type === 'letter' ? a.pattern.text : '', accent: accent?.name || '', decor: a.decor, label: P ? `${P.label}${a.pattern.type === 'letter' ? ' «' + a.pattern.text + '»' : ''}${accent ? ' · ' + accent.name : ''}` : 'Sərbəst' };
  }
  function addCustomToCart() {
    const q = calc();
    if (!q.lines.length) return;
    cart.push({
      key: crypto.randomUUID?.() || String(Date.now()),
      type: 'custom', qty: 1,
      fruits: q.lines.map(({ f, g }) => ({ fruitId: f.id, grams: g })),
      packageId: q.pkg?.id || null,
      arrangement: arrangementSummary(q),
    });
    saveCart();
    sel.clear();
    renderFruits();
    updateBuilder();
    toast('Buketiniz səbətə əlavə edildi 🎉');
    openCart();
  }
  $('#addCustom').addEventListener('click', addCustomToCart);
  $('#mbAdd').addEventListener('click', addCustomToCart);

  // Mobil panel yalnız konstruktor görünəndə
  let builderVisible = false;
  new IntersectionObserver(([en]) => { builderVisible = en.isIntersecting; updateBuilder(); }, { threshold: 0.05 }).observe($('#konstruktor'));

  // ---------- Səbət ----------
  function customQuote(item) {
    let total = 0, g = 0;
    const parts = [];
    for (const fr of item.fruits) {
      const f = fruits.find((x) => x.id === fr.fruitId);
      if (!f) continue;
      total += round2((fr.grams / 1000) * f.pricePerKg);
      g += fr.grams;
      parts.push(`${f.emoji || ''} ${f.name} ${grams(fr.grams)}`);
    }
    const pkg = packages.find((p) => p.id === item.packageId);
    total += (pkg ? pkg.price : 0) + Number(S.serviceFee || 0);
    return { unit: round2(total), g, parts, pkg };
  }
  function itemInfo(i) {
    if (i.type === 'product') {
      const p = products.find((x) => x.id === i.productId);
      return p && { icon: visual(p), title: p.name, sub: p.weight ? `~${grams(p.weight)}` : '', unit: p.price };
    }
    const q = customQuote(i);
    return q.parts.length && { icon: '💐', title: `Fərdi buket · ${grams(q.g)}`, sub: q.parts.join(', ') + (q.pkg ? ` · ${q.pkg.name}` : '') + (i.arrangement?.label ? ` · Naxış: ${i.arrangement.label}` : ''), unit: q.unit };
  }
  function cleanCart() { cart = cart.filter((i) => itemInfo(i)); saveCart(false); }
  function saveCart(rerender = true) {
    try { localStorage.setItem('fd_cart', JSON.stringify(cart)); } catch { /* yazılmasa da, səbət səhifədə qalır */ }
    if (rerender) renderCart();
  }
  function cartTotals() {
    const sub = round2(cart.reduce((s, i) => s + (itemInfo(i)?.unit || 0) * i.qty, 0));
    const delivery = cart.length ? Number(S.deliveryFee || 0) : 0;
    return { sub, delivery, total: round2(sub + delivery) };
  }
  function renderCart() {
    const count = cart.reduce((s, i) => s + i.qty, 0);
    const badge = $('#cartCount');
    if (badge.textContent !== String(count)) { badge.classList.remove('bump'); void badge.offsetWidth; badge.classList.add('bump'); }
    badge.textContent = count;
    $('#cartItems').innerHTML = cart.length ? cart.map((i) => {
      const info = itemInfo(i);
      return `
        <div class="cart-item" data-key="${i.key}">
          <div class="ci-icon">${info.icon}</div>
          <div class="ci-main">
            <b>${esc(info.title)}</b><small>${esc(info.sub)}</small>
            <div class="ci-row">
              <div class="ci-qty"><button data-q="-1">−</button><span>${i.qty}</span><button data-q="1">+</button></div>
              <b>${money(info.unit * i.qty)}</b>
            </div>
            <button class="ci-remove" data-del>Sil</button>
          </div>
        </div>`;
    }).join('') : '<div class="empty-cart"><div>🧺</div>Səbətiniz boşdur</div>';
    const t = cartTotals();
    $('#cSubtotal').textContent = money(t.sub);
    $('#cDelivery').textContent = money(t.delivery);
    $('#cTotal').textContent = money(t.total);
    $('#fTotal').textContent = money(t.total);
    $('#checkoutBtn').disabled = !cart.length;
  }
  $('#cartItems').addEventListener('click', (e) => {
    const row = e.target.closest('.cart-item');
    if (!row) return;
    const item = cart.find((i) => i.key === row.dataset.key);
    const q = e.target.closest('[data-q]')?.dataset.q;
    if (q) item.qty = Math.min(99, Math.max(1, item.qty + Number(q)));
    if (e.target.closest('[data-del]')) cart = cart.filter((i) => i !== item);
    saveCart();
  });

  const openCart = () => { $('#cartDrawer').classList.add('open'); $('#overlay').classList.add('show'); };
  const closeAll = () => {
    $('#cartDrawer').classList.remove('open');
    $('#overlay').classList.remove('show');
    document.querySelectorAll('.modal').forEach((m) => m.classList.remove('open'));
  };
  $('#openCart').addEventListener('click', openCart);
  $('#overlay').addEventListener('click', closeAll);
  document.addEventListener('click', (e) => { if (e.target.closest('[data-close]') || e.target.classList.contains('modal')) closeAll(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAll(); });

  // ---------- Sifariş ----------
  let sending = false;
  let failedCart = ''; // uğursuz göndərişdəki səbət: dəyişməyibsə, xəbərdarlıq qalır
  let unsure = false; // server sifarişi almış ola bilər

  // Eyni səbət və məlumatla təkrar cəhd (səhifə yenilənsə də) eyni açarı göndərir, server ikinci sifariş yaratmır.
  // Yaddaşda müştəri məlumatı yox, yalnız onun izi saxlanılır
  const ORDER_KEY = 'fd_order_key';
  const ORDER_KEY_MS = 24 * 60 * 60 * 1000; // sonrakı günün eyni sifarişi yeni sayılır
  let pageKey = null; // yaddaş yazılmasa, açar səhifə açıq qaldıqca burada qalır
  let spentKey = ''; // yaddaşdan silinə bilməsə də, bir daha işlədilmir
  function forgetOrderKey() {
    spentKey = pageKey?.key || '';
    pageKey = null;
    try { localStorage.removeItem(ORDER_KEY); } catch { /* yaddaş bağlıdır */ }
  }
  function orderKey(customer, items) {
    const text = JSON.stringify([customer, items.map(({ key, ...item }) => item)]);
    let h1 = 2166136261, h2 = 5381;
    for (let i = 0; i < text.length; i++) { h1 = Math.imul(h1 ^ text.charCodeAt(i), 16777619); h2 = Math.imul(h2, 33) ^ text.charCodeAt(i); }
    const mark = `${h1 >>> 0}.${h2 >>> 0}.${text.length}`;
    let last = null;
    try { last = JSON.parse(localStorage.getItem(ORDER_KEY)); } catch { /* bağlıdır və ya pozulub */ }
    if (pageKey?.mark === mark) last = pageKey;
    if (last?.mark === mark && last.key !== spentKey && Date.now() - last.at < ORDER_KEY_MS) { pageKey = last; return last.key; }
    // randomUUID yalnız https-də var, getRandomValues hər yerdə
    const key = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
    pageKey = { key, mark, at: Date.now() };
    try { localStorage.setItem(ORDER_KEY, JSON.stringify(pageKey)); } catch { /* sifariş yenə göndərilir */ }
    return key;
  }

  function orderMessage(customer, intro) {
    const summary = cart.map((i) => { const inf = itemInfo(i); return `• ${inf.title} x${i.qty} — ${money(inf.unit * i.qty)}${i.type === 'custom' ? `\n   ${inf.sub}` : ''}`; }).join('\n');
    const t = cartTotals();
    return `${intro}\n${summary}\nÇatdırılma: ${money(t.delivery)}\nYekun: ${money(t.total)}\n\nAd: ${customer.name}\nTel: ${customer.phone}${customer.address ? `\nÜnvan: ${customer.address}` : ''}${customer.date ? `\nTarix: ${customer.date.replace('T', ' ')}` : ''}${customer.note ? `\nQeyd: ${customer.note}` : ''}`;
  }
  const waUrl = (msg) => `https://wa.me/${S.whatsapp}?text=${encodeURIComponent(msg)}`;

  function clearOrderError() {
    failedCart = '';
    unsure = false;
    $('#formError').textContent = '';
    $('#fallbackWa').hidden = true;
    $('#submitOrder').textContent = 'Sifariş ver';
  }
  function fallbackUrl() {
    const customer = Object.fromEntries(new FormData($('#checkoutForm')));
    return waUrl(orderMessage(customer, unsure
      ? 'Salam! Saytdan sifariş göndərdim, amma təsdiq gəlmədi. Zəhmət olmasa, təkrar yazılmadığını yoxlayın:'
      : 'Salam! Saytdan sifariş göndərmək alınmadı, buradan yazıram:'));
  }
  function showOrderError(text, maybeSent) {
    failedCart = JSON.stringify(cart);
    unsure = unsure || maybeSent;
    $('#formError').textContent = text;
    $('#fallbackWa').href = fallbackUrl();
    $('#fallbackWa').hidden = false;
  }
  // Forma sonradan dəyişibsə, mesaj yenilənsin
  $('#fallbackWa').addEventListener('click', (e) => { e.currentTarget.href = fallbackUrl(); });

  function showSuccess({ icon, title, number, note, url, waLabel, manual }) {
    $('#sIcon').textContent = icon;
    $('#sTitle').textContent = title;
    $('#sNumberLine').hidden = !number;
    $('#sNumber').textContent = number || '';
    $('#sNote').textContent = note;
    $('#sWhatsapp').href = url;
    $('#sWhatsapp').textContent = waLabel;
    $('#sSent').hidden = !manual;
    closeAll();
    $('#successModal').classList.add('open');
  }
  // Yalnız göndərilən məhsullar silinir: gözləmə zamanı əlavə olunanlar qalır
  function finishOrder(sent = cart) {
    const sentQty = new Map(sent.map((i) => [i.key, i.qty]));
    cart = cart.map((i) => ({ ...i, qty: i.qty - (sentQty.get(i.key) || 0) })).filter((i) => i.qty > 0);
    saveCart();
    $('#checkoutForm').reset();
    clearOrderError();
  }
  // Statik rejim: səbət yalnız müştəri təsdiqləyəndə boşalır
  $('#sSent').addEventListener('click', () => { finishOrder(); closeAll(); toast('Səbət boşaldıldı ✓'); });

  // İkiqat klikin ikinci kliki yeni açılan pəncərəyə (fon, düymələr) düşür: onu udur
  $('#successModal').addEventListener('click', (e) => { if (e.detail > 1) { e.preventDefault(); e.stopPropagation(); } }, true);

  $('#checkoutBtn').addEventListener('click', () => {
    if (!cart.length) return;
    closeAll();
    if (!sending && JSON.stringify(cart) !== failedCart) clearOrderError();
    $('#checkoutModal').classList.add('open');
  });
  $('#checkoutForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (sending) return;
    const btn = $('#submitOrder');
    const customer = Object.fromEntries(new FormData(e.target));
    if (STATIC) {
      // Statik sayt: sifarişi müştəri özü WhatsApp mesajı kimi göndərir
      const url = waUrl(orderMessage(customer, 'Salam! Saytdan sifariş:'));
      window.open(url, '_blank', 'noopener');
      showSuccess({ icon: '📩', title: 'Sifariş hələ göndərilməyib', note: 'WhatsApp-da hazır mesajı göndərin. Göndərməsəniz, sifariş bizə çatmayacaq. WhatsApp açılmayıbsa, aşağıdakı düyməyə basın.', url, waLabel: '💬 WhatsApp-da mesajı göndər', manual: true });
      return;
    }
    if (!navigator.onLine) {
      showOrderError('İnternet bağlantısı yoxdur, sifariş göndərilmədi. Səbətiniz və məlumatlarınız yerindədir.', false);
      btn.textContent = 'Yenidən cəhd edin';
      return;
    }
    sending = true;
    btn.disabled = true;
    btn.textContent = 'Göndərilir…';
    $('#formError').textContent = '';
    $('#fallbackWa').hidden = true;
    const sent = cart.map((i) => ({ ...i }));
    const sentTotal = cartTotals().total;
    const idempotencyKey = orderKey(customer, sent);
    let r = null;
    try {
      r = await request('api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customer, items: sent, idempotencyKey }),
      }, 15000);
    } catch { /* şəbəkə xətası və ya vaxt aşımı */ }
    sending = false;
    btn.disabled = false;

    if (r?.ok && Number.isFinite(r.data?.number)) {
      forgetOrderKey();
      const summary = sent.map((i) => { const inf = itemInfo(i); return `• ${inf.title} x${i.qty}${i.type === 'custom' ? ` (${inf.sub})` : ''}`; }).join('\n');
      const msg = `Salam! Sifariş #${r.data.number}\n${summary}\nYekun: ${money(Number(r.data.total) || sentTotal)}\nAd: ${customer.name}\nTel: ${customer.phone}`;
      finishOrder(sent);
      showSuccess({ icon: '🎉', title: 'Sifarişiniz qəbul edildi!', number: `#${r.data.number}`, note: 'Tezliklə sizinlə əlaqə saxlayacağıq.', url: waUrl(msg), waLabel: '💬 WhatsApp-da təsdiqlə', manual: false });
      return;
    }
    btn.textContent = 'Yenidən cəhd edin';
    // Müştəri gözləyərkən formanı bağlayıbsa, xəta görünməz qalmasın
    closeAll();
    $('#checkoutModal').classList.add('open');
    if (r?.status === 409) forgetOrderKey();
    if (r && r.status >= 400 && r.status < 500) {
      // Server sifarişi dəqiq rədd edib
      showOrderError(`Sifariş qəbul edilmədi${r.data?.error ? `: ${r.data.error}` : ''}. Səbətiniz və məlumatlarınız yerindədir.`, false);
    } else {
      showOrderError('Serverdən təsdiq gəlmədi: sifariş çatmış da ola bilər, çatmamış da. Məlumatı dəyişmədən təkrar göndərmək təhlükəsizdir, dəyişsəniz, ikinci sifariş yarana bilər. Səbətiniz yerindədir.', true);
    }
  });

  // 3D modul yükləndikdə kartları 3D ilə yenidən çək
  window.addEventListener('fd3d:ready', () => { if (!fruits.length && !products.length) return; renderProducts(); renderFruits(); renderPackages(); updateBuilder(); });

  init();
})();
