// Frood Decor — admin panel
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let D = null; // bütün məlumat
  let tab = 'orders';
  let orderFilter = 'hamısı';

  const cur = () => D?.settings?.currency || '₼';
  const money = (n) => `${(Math.round(n * 100) / 100).toFixed(2).replace(/\.00$/, '')} ${cur()}`;
  const grams = (g) => (g >= 1000 ? `${Math.round(g / 10) / 100} kq` : `${g} q`);
  const vis = (o) => (o.image ? `<img src="${esc(o.image)}" alt="">` : esc(o.emoji || '🍓'));
  const statusCls = (s) => `status s-${s.split(' ')[0]}`;

  function toast(m) {
    const t = $('#toast'); t.textContent = m; t.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2000);
  }

  async function api(path, method = 'GET', body) {
    const res = await fetch('/api/admin/' + path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && path !== 'login') { showLogin(); throw new Error('Giriş tələb olunur'); }
    if (!res.ok) throw new Error(data.error || 'Xəta baş verdi');
    return data;
  }

  // ---------- Giriş ----------
  function showLogin() { $('#appView').hidden = true; $('#loginView').hidden = false; }
  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('#loginErr').textContent = '';
    try {
      await api('login', 'POST', { password: e.target.password.value });
      e.target.reset();
      await start();
    } catch (err) { $('#loginErr').textContent = err.message; }
  });
  $('#logout').addEventListener('click', async () => { await api('logout', 'POST').catch(() => {}); showLogin(); });

  async function load() { D = await api('data'); }
  async function start() {
    try { await load(); } catch { return showLogin(); }
    $('#loginView').hidden = true;
    $('#appView').hidden = false;
    $('#brandName').textContent = D.settings.shopName;
    render();
  }

  $('#tabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]');
    if (!b) return;
    tab = b.dataset.tab;
    document.querySelectorAll('#tabs button').forEach((x) => x.classList.toggle('active', x === b));
    render();
  });

  function render() {
    const n = D.orders.filter((o) => o.status === 'yeni').length;
    $('#newCount').textContent = n || '';
    const views = { orders: renderOrders, fruits: renderFruits, products: renderProducts, packages: renderPackages, settings: renderSettings };
    $('#main').innerHTML = views[tab]();
  }

  // ---------- Sifarişlər ----------
  function renderOrders() {
    const today = new Date().toDateString();
    const done = D.orders.filter((o) => o.status !== 'ləğv edildi');
    const todays = done.filter((o) => new Date(o.createdAt).toDateString() === today);
    const list = orderFilter === 'hamısı' ? D.orders : D.orders.filter((o) => o.status === orderFilter);
    return `
      <div class="head"><div><h2>Sifarişlər</h2><p class="muted">Müştərilərdən gələn bütün sifarişlər</p></div>
        <button class="btn ghost" data-action="refresh">↻ Yenilə</button></div>
      <div class="stats">
        <div class="stat"><small>Yeni sifarişlər</small><b>${D.orders.filter((o) => o.status === 'yeni').length}</b></div>
        <div class="stat"><small>Bu gün</small><b>${todays.length} · ${money(todays.reduce((s, o) => s + o.total, 0))}</b></div>
        <div class="stat"><small>Ümumi dövriyyə</small><b>${money(done.reduce((s, o) => s + o.total, 0))}</b></div>
        <div class="stat"><small>Ümumi sifariş</small><b>${D.orders.length}</b></div>
      </div>
      <div class="filters">${['hamısı', ...D.statuses].map((s) => `<button data-filter="${s}" class="${s === orderFilter ? 'active' : ''}">${s}</button>`).join('')}</div>
      <div class="orders">${list.length ? list.map(orderCard).join('') : '<div class="empty">Sifariş yoxdur</div>'}</div>`;
  }
  function orderCard(o) {
    const c = o.customer;
    const d = new Date(o.createdAt);
    const items = o.items.map((i) => {
      if (i.type === 'custom') {
        const q = i.details;
        return `<div class="oi"><b>💐 Fərdi buket · ${grams(q.grams)}</b> × ${i.qty} — ${money(i.total)}
          <small>${q.lines.map((l) => `${esc(l.emoji)} ${esc(l.name)} ${grams(l.grams)} (${money(l.price)})`).join(', ')}</small>
          <small>Qablaşdırma: ${q.package ? `${esc(q.package.name)} (${money(q.package.price)})` : 'yoxdur'} · Xidmət: ${money(q.serviceFee)}</small>
          ${i.arrangement ? `<small>✨ Düzülüş: ${esc(i.arrangement.label)}${i.arrangement.decor?.length ? ' · Bəzək: ' + i.arrangement.decor.map((d) => ({ lettuce: 'kahı', gypsophila: 'gipsofila', redberries: 'giləmeyvə' }[d] || d)).join(', ') : ''}</small>` : ''}</div>`;
      }
      return `<div class="oi"><b>${esc(i.name)}</b> × ${i.qty} — ${money(i.total)}</div>`;
    }).join('');
    const wa = c.phone.replace(/[^\d]/g, '');
    return `
      <div class="order" data-id="${o.id}">
        <div class="order-top">
          <span class="num">#${o.number}</span>
          <span class="${statusCls(o.status)}">${esc(o.status)}</span>
          <span class="muted">${d.toLocaleDateString('az')} ${d.toLocaleTimeString('az', { hour: '2-digit', minute: '2-digit' })}</span>
          <span class="total">${money(o.total)}</span>
        </div>
        <div class="order-grid">
          <dl>
            <dt>Müştəri</dt><dd>${esc(c.name)}</dd>
            <dt>Telefon</dt><dd><a href="tel:${esc(c.phone)}">${esc(c.phone)}</a></dd>
            <dt>Ünvan</dt><dd>${esc(c.address) || '—'}</dd>
            <dt>Tarix</dt><dd>${c.date ? esc(c.date.replace('T', ' ')) : '—'}</dd>
            ${c.note ? `<dt>Qeyd</dt><dd>${esc(c.note)}</dd>` : ''}
          </dl>
          <div>${items}<div class="oi muted">Çatdırılma: ${money(o.deliveryFee)}</div></div>
        </div>
        <div class="order-foot">
          <select data-status>${D.statuses.map((s) => `<option ${s === o.status ? 'selected' : ''}>${s}</option>`).join('')}</select>
          ${wa ? `<a class="btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/${wa}">💬 WhatsApp</a>` : ''}
          <button class="btn danger sm" data-del-order style="margin-left:auto">Sil</button>
        </div>
      </div>`;
  }

  // ---------- Meyvələr ----------
  const toggle = (col, x) => `<label class="switch"><input type="checkbox" data-toggle="${col}" data-id="${x.id}" ${x.active ? 'checked' : ''}><span></span></label>`;
  function renderFruits() {
    return `
      <div class="head"><div><h2>Meyvələr və qiymətlər</h2><p class="muted">Konstruktorda müştərinin seçdiyi meyvələr. Qiymət 1 kq üçündür — buketin qiyməti qrama görə avtomatik hesablanır.</p></div>
        <button class="btn primary" data-new="fruits">+ Meyvə əlavə et</button></div>
      <div class="card table-wrap"><table>
        <thead><tr><th></th><th>Ad</th><th>Qiymət / kq</th><th>100 q qiyməti</th><th>Addım</th><th>Min – Maks</th><th>Aktiv</th><th></th></tr></thead>
        <tbody>${D.fruits.map((f) => `
          <tr class="${f.active ? '' : 'off'}">
            <td><div class="thumb">${vis(f)}</div></td>
            <td><b>${esc(f.name)}</b></td>
            <td><input class="inline-price" type="number" step="0.1" min="0" value="${f.pricePerKg}" data-price="${f.id}"> ${cur()}</td>
            <td class="muted">${money(f.pricePerKg / 10)}</td>
            <td>${f.step} q</td>
            <td>${grams(f.minGrams)} – ${grams(f.maxGrams)}</td>
            <td>${toggle('fruits', f)}</td>
            <td><div class="actions"><button class="btn ghost sm" data-edit="fruits" data-id="${f.id}">Redaktə</button><button class="btn danger sm" data-del="fruits" data-id="${f.id}">Sil</button></div></td>
          </tr>`).join('')}</tbody>
      </table></div>`;
  }

  // ---------- Hazır buketlər ----------
  function renderProducts() {
    return `
      <div class="head"><div><h2>Hazır buketlər</h2><p class="muted">Saytın "Hazır buketlər" bölməsində görünən məhsullar</p></div>
        <button class="btn primary" data-new="products">+ Buket əlavə et</button></div>
      <div class="card table-wrap"><table>
        <thead><tr><th></th><th>Ad</th><th>Qiymət</th><th>Çəki</th><th>Populyar</th><th>Aktiv</th><th></th></tr></thead>
        <tbody>${D.products.map((p) => `
          <tr class="${p.active ? '' : 'off'}">
            <td><div class="thumb">${vis(p)}</div></td>
            <td><b>${esc(p.name)}</b><br><small class="muted">${esc(p.description).slice(0, 70)}</small></td>
            <td><b>${money(p.price)}</b></td>
            <td>${p.weight ? grams(p.weight) : '—'}</td>
            <td>${p.featured ? '⭐' : ''}</td>
            <td>${toggle('products', p)}</td>
            <td><div class="actions"><button class="btn ghost sm" data-edit="products" data-id="${p.id}">Redaktə</button><button class="btn danger sm" data-del="products" data-id="${p.id}">Sil</button></div></td>
          </tr>`).join('') || '<tr><td colspan="7" class="muted">Məhsul yoxdur</td></tr>'}</tbody>
      </table></div>`;
  }

  // ---------- Qablaşdırma ----------
  function renderPackages() {
    return `
      <div class="head"><div><h2>Qablaşdırma növləri</h2><p class="muted">Fərdi buketə əlavə olunan qablaşdırma və onun qiyməti</p></div>
        <button class="btn primary" data-new="packages">+ Qablaşdırma əlavə et</button></div>
      <div class="card table-wrap"><table>
        <thead><tr><th>Ad</th><th>Təsvir</th><th>Qiymət</th><th>Aktiv</th><th></th></tr></thead>
        <tbody>${D.packages.map((p) => `
          <tr class="${p.active ? '' : 'off'}">
            <td><b>${esc(p.name)}</b></td><td class="muted">${esc(p.description)}</td><td>${money(p.price)}</td>
            <td>${toggle('packages', p)}</td>
            <td><div class="actions"><button class="btn ghost sm" data-edit="packages" data-id="${p.id}">Redaktə</button><button class="btn danger sm" data-del="packages" data-id="${p.id}">Sil</button></div></td>
          </tr>`).join('') || '<tr><td colspan="5" class="muted">Qablaşdırma yoxdur</td></tr>'}</tbody>
      </table></div>`;
  }

  // ---------- Parametrlər ----------
  function renderSettings() {
    const s = D.settings;
    const f = (k, label, type = 'text', hint = '') => `<label class="field">${label}<input name="${k}" type="${type}" ${type === 'number' ? 'step="0.01" min="0"' : ''} value="${esc(s[k])}">${hint ? `<small>${hint}</small>` : ''}</label>`;
    return `
      <div class="head"><div><h2>Parametrlər</h2><p class="muted">Mağaza məlumatları və qiymət qaydaları</p></div></div>
      <div class="settings">
        <form class="card" id="settingsForm">
          <h3>Qiymət qaydaları</h3>
          <div class="form-grid">
            ${f('serviceFee', 'Buket yığma xidməti', 'number', 'Hər fərdi buketə əlavə olunur')}
            ${f('deliveryFee', 'Çatdırılma haqqı', 'number', 'Hər sifarişə bir dəfə əlavə olunur')}
            ${f('minBouquetGrams', 'Minimum buket çəkisi (qram)', 'number')}
            ${f('currency', 'Valyuta işarəsi')}
            <div class="calc-preview full">Nümunə: 300 q çiyələk (${money(18)}/kq) = ${money(0.3 * 18)} + qablaşdırma + yığma xidməti ${money(s.serviceFee)} → buketin qiyməti avtomatik hesablanır.</div>
          </div>
          <h3 style="margin-top:1.2rem">Mağaza məlumatları</h3>
          <div class="form-grid">
            ${f('shopName', 'Mağazanın adı')}
            ${f('slogan', 'Şüar')}
            ${f('phone', 'Telefon')}
            ${f('whatsapp', 'WhatsApp nömrəsi', 'text', 'Yalnız rəqəmlər, məs: 994501234567')}
            ${f('instagram', 'Instagram istifadəçi adı')}
            ${f('address', 'Ünvan')}
            ${f('workHours', 'İş saatları')}
          </div>
          <div class="modal-actions"><button class="btn primary">Yadda saxla</button></div>
        </form>
        <form class="card" id="passwordForm">
          <h3>Şifrəni dəyiş</h3>
          <div class="form-grid">
            <label class="field">Cari şifrə<input name="current" type="password" required autocomplete="current-password"></label>
            <label class="field">Yeni şifrə<input name="next" type="password" minlength="6" required autocomplete="new-password"></label>
          </div>
          <div class="modal-actions"><button class="btn primary">Şifrəni yenilə</button></div>
        </form>
      </div>`;
  }

  // ---------- Redaktə formaları ----------
  const SCHEMAS = {
    fruits: {
      title: 'Meyvə',
      fields: [
        ['name', 'Ad', 'text'], ['emoji', 'Emoji', 'text', 'Şəkil yoxdursa göstərilir, məs: 🍓'],
        ['pricePerKg', 'Qiymət (1 kq)', 'number'], ['color', 'Rəng', 'color'],
        ['step', 'Artım addımı (qram)', 'number', '+ / − düyməsi neçə qram artırsın'], ['minGrams', 'Minimum (qram)', 'number'],
        ['maxGrams', 'Maksimum (qram)', 'number'],
        ['shape', '3D forma', 'select', 'Buketdə meyvənin 3D görünüşü', [['auto', 'Avtomatik (ada görə)'], ['strawberry', 'Çiyələk'], ['chocoStrawberry', 'Şokoladlı çiyələk'], ['greenPlum', 'Göy alça'], ['cherry', 'Gilas'], ['grapeBerry', 'Üzüm giləsi (tək)'], ['grape', 'Üzüm salxımı'], ['blueberry', 'Göyəm'], ['mandarin', 'Mandarin (bütöv)'], ['mandarinHalf', 'Mandarin (yarım)'], ['lime', 'Yaşıl mandarin / laym'], ['kiwiCrown', 'Kivi (tac kəsim)'], ['kiwi', 'Kivi dilimi'], ['pineapple', 'Ananas çiçəyi'], ['pineappleChunk', 'Ananas parçası'], ['appleWedge', 'Alma dilimi (ləçək)'], ['orangeWedge', 'Portağal dilimi (ləçək)'], ['feijoa', 'Feyxoa'], ['pomegranate', 'Nar'], ['plum', 'Gavalı'], ['apricot', 'Ərik / şaftalı'], ['apple', 'Alma (bütöv)'], ['orange', 'Portağal dilimi (dairə)'], ['lemon', 'Limon dilimi'], ['banana', 'Banan dilimi'], ['mango', 'Manqo kubu'], ['generic', 'Sadə kürə (rəngə görə)']]],
        ['active', 'Saytda göstər', 'checkbox'],
        ['image', 'Şəkil', 'image'],
      ],
      defaults: { name: '', emoji: '🍓', shape: 'auto', pricePerKg: 10, color: '#e63946', step: 100, minGrams: 100, maxGrams: 3000, active: true, image: '' },
    },
    products: {
      title: 'Hazır buket',
      fields: [
        ['name', 'Ad', 'text'], ['price', 'Qiymət', 'number'],
        ['weight', 'Təxmini çəki (qram)', 'number'], ['emoji', 'Emoji', 'text', 'Şəkil yoxdursa göstərilir'],
        ['description', 'Təsvir', 'textarea'],
        ['composition', '3D tərkib', 'textarea', 'Hər sətirdə: meyvə və qram (məs: Çiyələk 500). Mərkəzə: "Alça 400 mərkəz". Bəzək sətirləri: Kahı, Gipsofila, Qırmızı giləmeyvə. Naxış: "Naxış: ürək" / "Naxış: halqa" / "Naxış: zolaq" / "Naxış: spiral" / "Naxış: hərf F" (vurğu = mərkəz işarəli və ya ən az çəkili meyvə)'],
        ['style', 'Qab (3D)', 'select', 'Buketin 3D modelinin qabı', [['auto', 'Avtomatik (ada görə)'], ['basket', 'Ağ hörmə səbət'], ['basketNatural', 'Təbii hörmə səbət'], ['basketPink', 'Çəhrayı səbət'], ['basketLilac', 'Bənövşəyi səbət'], ['hatbox', 'Qırmızı dairəvi qutu'], ['box', 'Çəhrayı məxmər qutu'], ['wrapPink', 'Çəhrayı kağız buket'], ['wrapBlack', 'Qara kağız buket'], ['kraft', 'Kraft kağız buket'], ['paper', 'Ağ kağız buket'], ['bowl', 'Ağ keramik kasa']]],
        ['featured', 'Populyar kimi göstər', 'checkbox'], ['active', 'Saytda göstər', 'checkbox'],
        ['image', 'Şəkil', 'image'],
      ],
      defaults: { name: '', price: 30, weight: 1000, emoji: '💐', description: '', composition: '', style: 'auto', featured: false, active: true, image: '' },
    },
    packages: {
      title: 'Qablaşdırma',
      fields: [['name', 'Ad', 'text'], ['price', 'Qiymət', 'number'],
        ['style', 'Qabın növü (3D)', 'select', 'Konstruktorda buketin hansı qabda görünəcəyi', [['auto', 'Avtomatik (ada görə)'], ['basket', 'Ağ hörmə səbət'], ['basketNatural', 'Təbii hörmə səbət'], ['basketPink', 'Çəhrayı səbət'], ['basketLilac', 'Bənövşəyi səbət'], ['hatbox', 'Qırmızı dairəvi qutu'], ['box', 'Çəhrayı məxmər qutu'], ['wrapPink', 'Çəhrayı kağız buket'], ['wrapBlack', 'Qara kağız buket'], ['kraft', 'Kraft kağız buket'], ['paper', 'Ağ kağız buket'], ['bowl', 'Ağ keramik kasa']]],
        ['description', 'Təsvir', 'textarea'], ['active', 'Saytda göstər', 'checkbox'], ['image', 'Şəkil (istəyə görə)', 'image']],
      defaults: { name: '', price: 5, style: 'auto', description: '', active: true, image: '' },
    },
  };
  let editing = null; // { col, id }

  function openEditor(col, id) {
    const sc = SCHEMAS[col];
    const item = id ? D[col].find((x) => x.id === id) : sc.defaults;
    editing = { col, id };
    $('#modalTitle').textContent = `${sc.title} ${id ? '— redaktə' : '— yeni'}`;
    $('#modalErr').textContent = '';
    $('#modalBody').innerHTML = `<div class="form-grid">${sc.fields.map(([k, label, type, hint, opts]) => {
      const v = item[k];
      const h = hint ? `<small>${hint}</small>` : '';
      if (type === 'checkbox') return `<label class="check"><input type="checkbox" name="${k}" ${v ? 'checked' : ''}> ${label}</label>`;
      if (type === 'select') return `<label class="field">${label}<select name="${k}">${opts.map(([val, t]) => `<option value="${val}" ${(v || 'auto') === val ? 'selected' : ''}>${t}</option>`).join('')}</select>${h}</label>`;
      if (type === 'textarea') return `<label class="field full">${label}<textarea name="${k}" rows="3">${esc(v)}</textarea>${h}</label>`;
      if (type === 'image') return `<div class="field full">${label}
          <div class="img-field"><div class="img-prev" id="imgPrev">${v ? `<img src="${esc(v)}" alt="">` : '🖼️'}</div>
          <input type="hidden" name="image" value="${esc(v)}">
          <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" id="imgFile">
          ${v ? '<button type="button" class="btn ghost sm" id="imgClear">Şəkli sil</button>' : ''}</div>
          <small>Kvadrat şəkil tövsiyə olunur. Avtomatik kiçildilir.</small></div>`;
      return `<label class="field">${label}<input name="${k}" type="${type}" ${type === 'number' ? 'step="any" min="0"' : ''} value="${esc(v)}" ${k === 'name' ? 'required' : ''}>${h}</label>`;
    }).join('')}</div>`;
    $('#modal').classList.add('open');
    $('#modalBody input[name=name]')?.focus();
  }

  // Şəkli brauzerdə kiçilt və yüklə
  function resizeImage(file, max = 900) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        resolve(c.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => reject(new Error('Şəkil oxunmadı'));
      img.src = URL.createObjectURL(file);
    });
  }
  $('#modalBody').addEventListener('change', async (e) => {
    if (e.target.id !== 'imgFile' || !e.target.files[0]) return;
    $('#imgPrev').textContent = '⏳';
    try {
      const dataUrl = await resizeImage(e.target.files[0]);
      const { url } = await api('upload', 'POST', { dataUrl });
      $('#modalBody input[name=image]').value = url;
      $('#imgPrev').innerHTML = `<img src="${esc(url)}" alt="">`;
    } catch (err) { $('#imgPrev').textContent = '⚠️'; $('#modalErr').textContent = err.message; }
  });
  $('#modalBody').addEventListener('click', (e) => {
    if (e.target.id !== 'imgClear') return;
    $('#modalBody input[name=image]').value = '';
    $('#imgPrev').textContent = '🖼️';
  });

  $('#modalForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const { col, id } = editing;
    const body = {};
    for (const [k, , type] of SCHEMAS[col].fields) {
      const el = e.target.elements[k];
      body[k] = type === 'checkbox' ? el.checked : el.value;
    }
    try {
      await api(id ? `${col}/${id}` : col, id ? 'PUT' : 'POST', body);
      await load();
      closeModal();
      render();
      toast('Yadda saxlanıldı ✓');
    } catch (err) { $('#modalErr').textContent = err.message; }
  });
  const closeModal = () => $('#modal').classList.remove('open');
  $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal' || e.target.closest('[data-close]')) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

  // ---------- Əsas hadisələr ----------
  $('#main').addEventListener('click', async (e) => {
    const t = e.target.closest('button, [data-filter]');
    if (!t) return;
    try {
      if (t.dataset.action === 'refresh') { await load(); render(); toast('Yeniləndi'); }
      if (t.dataset.filter) { orderFilter = t.dataset.filter; render(); }
      if (t.dataset.new) openEditor(t.dataset.new);
      if (t.dataset.edit) openEditor(t.dataset.edit, t.dataset.id);
      if (t.dataset.del && confirm('Silmək istədiyinizə əminsiniz?')) {
        await api(`${t.dataset.del}/${t.dataset.id}`, 'DELETE');
        await load(); render(); toast('Silindi');
      }
      if (t.hasAttribute('data-del-order') && confirm('Sifarişi silmək istədiyinizə əminsiniz?')) {
        await api(`orders/${t.closest('.order').dataset.id}`, 'DELETE');
        await load(); render(); toast('Sifariş silindi');
      }
    } catch (err) { toast(err.message); }
  });

  $('#main').addEventListener('change', async (e) => {
    const el = e.target;
    try {
      if (el.dataset.toggle) {
        await api(`${el.dataset.toggle}/${el.dataset.id}`, 'PUT', { active: el.checked });
        await load(); render(); toast(el.checked ? 'Aktiv edildi' : 'Gizlədildi');
      }
      if (el.dataset.price) {
        await api(`fruits/${el.dataset.price}`, 'PUT', { pricePerKg: el.value });
        await load(); render(); toast('Qiymət yeniləndi ✓');
      }
      if (el.hasAttribute('data-status')) {
        await api(`orders/${el.closest('.order').dataset.id}`, 'PUT', { status: el.value });
        await load(); render(); toast('Status yeniləndi');
      }
    } catch (err) { toast(err.message); }
  });

  $('#main').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    try {
      if (e.target.id === 'settingsForm') {
        await api('settings', 'PUT', data);
        await load(); render();
        $('#brandName').textContent = D.settings.shopName;
        toast('Parametrlər yadda saxlanıldı ✓');
      }
      if (e.target.id === 'passwordForm') {
        await api('password', 'PUT', data);
        e.target.reset();
        toast('Şifrə dəyişdirildi ✓');
      }
    } catch (err) { toast(err.message); }
  });

  // Yeni sifarişləri hər 30 saniyədən bir yoxla
  setInterval(async () => {
    if ($('#appView').hidden || $('#modal').classList.contains('open')) return;
    const before = D.orders.length;
    try { await load(); } catch { return; }
    if (D.orders.length > before) { toast('🔔 Yeni sifariş gəldi!'); if (tab === 'orders') render(); }
    else $('#newCount').textContent = D.orders.filter((o) => o.status === 'yeni').length || '';
  }, 30000);

  start();
})();
