// İşə salmaq: node --test tests/layout.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const { Bouquet, productDetail, getKit, layout, THREE, catalog } = await load();
const { SIZES, SHELL, CM, packWidth, ellipse, holeShare } = layout;
const K = getKit();

const products = catalog.products.map((p) => {
  const detail = productDetail(p, catalog.fruits);
  const bouquet = new Bouquet();
  bouquet.update(detail);
  bouquet.settle();
  // mid = meyvə gövdəsinin mərkəzi (modelin başlanğıc nöqtəsi formadan formaya fərqlidir)
  const items = [...bouquet.live.entries()].map(([key, e]) => ({ id: key.split(':')[0], shape: e.shape, layer: e.layer, filler: e.filler, pos: e.obj.position, mid: e.center ? e.obj.position.clone().add(e.center) : e.obj.position, up: e.normal.y }));
  const patterned = !!detail.pattern && !['mix', 'center'].includes(detail.pattern.type);
  return { name: p.name, detail, bouquet, patterned, free: ['letter', 'spiral'].includes(detail.pattern?.type), dome: items.filter((i) => i.layer !== 0), rim: items.filter((i) => i.layer === 0) };
});

// güzgü cütünün ən böyük fərqi (R-ə nisbətən)
const mirrorError = (list, R) => Math.max(0, ...list.map((a) => Math.min(...list.filter((b) => b.id === a.id).map((b) => Math.hypot(a.pos.x + b.pos.x, a.pos.y - b.pos.y, a.pos.z - b.pos.z))))) / R;

// halqadakı qonşular arası qövsün (mərkəzdən və ya kənardan) orta addıma nisbətən yayılması
function spread(ring, ox, edges) {
  const r = Math.hypot(ring[0].mid.x / ox, ring[0].mid.z);
  const e = ellipse(r * ox, r);
  const N = 4000;
  const arcOf = (t) => { // ön ortadan ölçülən qövs
    let lo = 0, hi = e.L;
    const target = (((t - Math.PI / 2) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    for (let k = 0; k < Math.log2(N) + 4; k++) { const mid = (lo + hi) / 2; if (e.at(mid) - Math.PI / 2 < target) lo = mid; else hi = mid; }
    return lo;
  };
  const s = ring.map((i) => [arcOf(Math.atan2(i.mid.z, i.mid.x / ox)), packWidth(i.shape)]).sort((a, b) => a[0] - b[0]);
  const gaps = s.map(([at, w], i) => {
    const [prev, pw] = s[(i + s.length - 1) % s.length];
    return (i ? at - prev : at + e.L - prev) - (edges ? (w + pw) / 2 : 0);
  });
  return (Math.max(...gaps) - Math.min(...gaps)) / (e.L / s.length);
}
const rings = (list, key) => Object.values(list.reduce((o, i) => ((o[key(i)] ||= []).push(i), o), {})).filter((r) => r.length > 2);

test('render olunan meyvə gövdəsi ölçü cədvəlindən ən çox 3% fərqlənir', () => {
  for (const [shape, size] of Object.entries(SIZES)) {
    const root = K.builders[shape]('#a3192c', () => 0.5);
    root.updateMatrixWorld(true);
    const meshes = [];
    root.traverse((o) => o.isMesh && meshes.push(o));
    const dims = (mesh) => {
      mesh.geometry.computeBoundingBox();
      const scale = new THREE.Vector3();
      mesh.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), scale);
      return mesh.geometry.boundingBox.getSize(new THREE.Vector3()).multiply(scale);
    };
    // şokoladlıda en örtüyə, uzunluq giləyə görə; əyik modeldə ölçü meyvənin öz oxlarındadır
    const wide = dims(shape === 'chocoStrawberry' ? meshes.find((m) => m.geometry === K.G.chocoDip) : meshes[0]);
    const tall = dims(meshes[0]);
    const d = Math.max(Math.abs(wide.x), Math.abs(wide.z)) / CM, h = Math.abs(tall.y) / CM;
    assert.ok(Math.abs(d / size.d - 1) <= 0.03, `${shape} eni: ${d.toFixed(2)} sm, cədvəl ${size.d}`);
    assert.ok(Math.abs(h / size.h - 1) <= 0.03, `${shape} hündürlüyü: ${h.toFixed(2)} sm, cədvəl ${size.h}`);
  }
});

test('yığılmış buketdə meyvə miqyası 1-dir (cədvəl ölçüsü dəyişmir)', () => {
  for (const p of products) for (const e of p.bouquet.live.values()) assert.equal(e.obj.scale.x, 1, p.name);
});

test('hazır məhsulların heç biri kəsilmir: say tərkibə bərabərdir', () => {
  assert.equal(products.length, 14);
  for (const p of products) {
    const expected = p.detail.lines.reduce((s, l) => s + Math.max(1, Math.round(l.grams / K.SHAPES[K.shapeOf(l.fruit)])), 0);
    assert.equal(p.bouquet.count, expected, p.name);
    assert.equal(p.bouquet.live.size, expected, p.name);
  }
});

test('güzgü simmetriyası: eyni meyvənin sol-sağ cütü R-in 1%-indən az fərqlənir', () => {
  for (const p of products) {
    assert.ok(mirrorError(p.rim, p.bouquet.R) < 0.01, `${p.name}: ləçək halqası`);
    if (!p.free) assert.ok(mirrorError(p.dome, p.bouquet.R) < 0.01, `${p.name}: günbəz`);
  }
});

test('halqada aralar bərabərdir (fərq ən çox 5%)', () => {
  for (const p of products) {
    // naxışda yerlər mərkəzdən mərkəzə, qarışıq ölçülü halqada kənardan kənara bərabərdir
    // boşluqlara səpilən xırda gilələr (filler) halqa üzvü deyil
    for (const ring of rings(p.dome.filter((i) => !i.filler), (i) => i.up.toFixed(5))) assert.ok(spread(ring, p.bouquet.ox, !p.patterned) <= 0.05, `${p.name}: günbəz`);
    for (const ring of rings(p.rim, (i) => i.pos.y.toFixed(5))) assert.ok(spread(ring, p.bouquet.ox, false) <= 0.05, `${p.name}: ləçək`);
  }
});

test('iç-içə girmə həddi (kürə təxmini ilə): heç bir cüt 45%-dən çox deyil', () => {
  for (const p of products) {
    for (const a of p.dome) for (const b of p.dome) {
      if (a === b) continue;
      const pen = 1 - a.mid.distanceTo(b.mid) / ((packWidth(a.shape) + packWidth(b.shape)) / 2);
      assert.ok(pen <= 0.45, `${p.name}: ${a.shape}/${b.shape} ${(pen * 100).toFixed(0)}%`);
    }
  }
});

test('meyvə mərkəzləri günbəz səthindədir: heç biri havada qalmır', () => {
  for (const p of products) {
    const { R, ox, shell } = p.bouquet;
    for (const i of p.dome) {
      const rho = Math.hypot(i.mid.x / ox / (SHELL * R), (i.mid.y / R - shell.yc) / shell.h, i.mid.z / (SHELL * R));
      // qabarıq duran vurğu və gilə üçün kiçik pay (≤ 0.05 səhnə vahidi ≈ 1 sm)
      assert.ok(Math.abs(rho - 1) * R * SHELL <= 0.05, `${p.name}: ${i.shape} ${((rho - 1) * R).toFixed(3)}`);
    }
  }
});

test('günbəzdə boşluq: heç bir meyvə dairəsinə düşməyən səth 8%-dən azdır', () => {
  for (const p of products) {
    const { R, ox, shell } = p.bouquet;
    const slots = p.dome.map((i) => ({ item: i, phi: Math.acos(i.up), t: Math.atan2(i.mid.z, i.mid.x / ox) }));
    const maxPolar = ((p.rim.length ? 84 : 86) * Math.PI) / 180;
    const share = holeShare(slots, R, { ox, maxPolar, height: shell.h / SHELL });
    // bu, dairə təxminidir; piksel ölçməsi (render) 3% həddi ilə ayrıca aparılır
    assert.ok(share <= 0.08, `${p.name}: ${(share * 100).toFixed(1)}%`);
  }
});

test('mərkəz və naxış məhsullarında yığılmanın vurğu mərhələsi qalır', () => {
  for (const p of products) if (p.detail.pattern || p.detail.center) assert.ok(p.dome.some((i) => i.layer === 4), p.name);
});

test('istənilən say və qarışıqda hər meyvə bir dəfə yerləşir, yerlər güzgüdür', () => {
  const shapes = ['strawberry', 'greenPlum', 'mandarin', 'pineapple', 'grapeBerry', 'feijoa'];
  let seed = 1;
  const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let run = 0; run < 150; run++) {
    const items = [];
    const types = 1 + rnd(5);
    for (let t = 0; t < types; t++) {
      const count = 1 + rnd(run % 3 ? 30 : 4);
      for (let i = 0; i < count; i++) items.push({ fruitId: `f${t}`, shape: shapes[(run + t) % shapes.length], key: `${t}:${i}` });
    }
    const pattern = [null, 'center', 'ring', 'heart', 'stripes'][run % 5];
    const ox = run % 2 ? 1.22 : 1;
    const { R, slots } = layout.planDome(items, { ox, rise: ox > 1, maxPolar: 1.4, minR: 0.3, center: pattern === 'center' ? 'f0' : null, accent: pattern ? 'f0' : null, pattern, score: (u, v) => -Math.hypot(u, v) });
    assert.ok(Number.isFinite(R) && R > 0, `run ${run}`);
    assert.equal(slots.length, items.length, `run ${run}`);
    assert.equal(new Set(slots.map((s) => s.item.key)).size, items.length, `run ${run}`);
    const pts = slots.map((s) => [ox * Math.sin(s.phi) * Math.cos(s.t), Math.cos(s.phi), Math.sin(s.phi) * Math.sin(s.t)]);
    for (const a of pts) assert.ok(pts.some((b) => Math.hypot(a[0] + b[0], a[1] - b[1], a[2] - b[2]) < 0.01), `run ${run}: güzgü`);
  }
});

test('boş və yalnız ləçəkli buket xəta vermir', () => {
  const b = new Bouquet();
  b.update({ style: 'basket', lines: [] });
  assert.equal(b.count, 0);
  b.update({ style: 'basket', lines: [{ fruit: { id: 'a', name: 'Alma dilimi', shape: 'appleWedge', color: '#c1121f' }, grams: 100 }] });
  b.settle();
  assert.equal(b.count, 4);
  for (const e of b.live.values()) assert.ok(Number.isFinite(e.obj.position.length()));
});

const line = (shape, grams, id = shape) => ({ fruit: { id, name: id, shape, color: '#a3192c' }, grams });
const build = (detail) => { const b = new Bouquet(); b.update(detail); b.settle(); return b; };

// Hazır məhsullarda olmayan tərkiblər: yalnız bir neçə nar, iri meyvə + çoxlu xırda gilə
const HARD = [
  ['nar 4', [['pomegranate', 1000]]],
  ['nar 6', [['pomegranate', 1500]]],
  ['nar 4 + üzüm', [['pomegranate', 1000], ['grapeBerry', 1000]]],
  ['nar 1 + üzüm', [['pomegranate', 250], ['grapeBerry', 500]]],
  ['çiyələk 250 + üzüm', [['strawberry', 250], ['grapeBerry', 1000]]],
  ['çiyələk 500 + üzüm 500', [['strawberry', 500], ['grapeBerry', 500]]],
  ['çiyələk 500 + üzüm 1000', [['strawberry', 500], ['grapeBerry', 1000]]],
  ['çiyələk 1000 + üzüm', [['strawberry', 1000], ['grapeBerry', 1000]]],
  ['çiyələk + göyəm', [['strawberry', 500], ['blueberry', 200]]],
];

test('iç-içə girmə həddi: az nar və xırda gilə qarışıqlarında da heç bir cüt 45%-dən çox deyil', () => {
  for (const [name, lines] of HARD) for (const style of ['paper', 'basket']) {
    const l = lines.map(([s, g]) => line(s, g));
    const a = window.FDRecipes.arrange(l, style, {});
    const b = build({ style, lines: l, pattern: a.pattern, center: a.center, decor: a.decor });
    const items = [...b.live.values()].map((e) => ({ shape: e.shape, mid: e.obj.position.clone().add(e.center) }));
    for (let i = 0; i < items.length; i++) for (let j = 0; j < i; j++) {
      const pen = 1 - items[i].mid.distanceTo(items[j].mid) / ((packWidth(items[i].shape) + packWidth(items[j].shape)) / 2);
      assert.ok(pen <= 0.45, `${name} (${style}): ${items[i].shape}/${items[j].shape} ${(pen * 100).toFixed(0)}%`);
    }
  }
});

// Ürək konturu (patternScore ilə eyni düstur); vurğu meyvəsinin mərkəzi ondan ən çox öz eni qədər uzaq ola bilər
const HEART = Array.from({ length: 240 }, (_, i) => {
  const t = (i / 240) * Math.PI * 2;
  return [16 * Math.sin(t) ** 3 * 0.043, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2) * 0.043];
});
function heartOffset(style, strawberry, plum) {
  const b = build({ style, lines: [line('strawberry', strawberry), line('greenPlum', plum)], pattern: { type: 'heart', accent: 'greenPlum' } });
  const unit = b.R * SHELL * Math.sin((86 * Math.PI) / 180);
  const far = [...b.live].filter(([key]) => key.startsWith('greenPlum:')).map(([, e]) => {
    const p = e.obj.position.clone().add(e.center);
    return Math.min(...HEART.map(([x, z]) => Math.hypot(p.x / b.ox / unit - x, p.z / unit - z)));
  });
  return Math.max(...far) / (packWidth('greenPlum') / unit);
}

test('ürək: vurğu meyvəsi konturdan bir meyvə enindən uzağa düşmür', () => {
  for (const [style, s, a] of [['wrapPink', 1500, 350], ['wrapPink', 1000, 250], ['basket', 1500, 350], ['wrapPink', 600, 210]]) {
    const far = heartOffset(style, s, a);
    assert.ok(far <= 1, `${style} ${s}+${a}: ${far.toFixed(2)} en`);
  }
});

test('ürək, 33 vurğu meyvəsi: hamısı konturdan bir meyvə eni daxilindədir', () => {
  // kontur dolanda sonuncu tək meyvə uzaq ox yerinə düşürdü (1.1 en)
  for (const style of ['wrapPink', 'paper', 'hatbox', 'basket']) {
    const far = heartOffset(style, 2500, 500);
    assert.ok(far <= 1, `${style}: ${far.toFixed(2)} en`);
  }
  const b = build({ style: 'wrapPink', lines: [line('strawberry', 2500), line('greenPlum', 500)], pattern: { type: 'heart', accent: 'greenPlum' } });
  assert.equal(b.count, 133);
  const items = [...b.live].map(([key, e]) => ({ id: key.split(':')[0], pos: e.obj.position }));
  assert.ok(mirrorError(items, b.R) < 0.01, 'güzgü simmetriyası');
});

test('seyrək iri meyvəli kağız buket: tünd altlıq görünmür, tərkib və girmə həddi dəyişmir', () => {
  for (const grams of [1000, 1500]) for (const style of ['paper', 'kraft', 'wrapPink', 'wrapBlack']) {
    const lines = [line('pomegranate', grams)];
    const a = window.FDRecipes.arrange(lines, style, {});
    for (const detail of [{ style, lines }, { style, lines, pattern: a.pattern, center: a.center, decor: a.decor }]) {
      const b = build(detail);
      assert.equal(b.count, grams / 250);
      assert.equal(b.base.geometry, K.G.tissue, `${style} ${grams}`);
      assert.equal(b.base.material, b.wrapper.userData.tissue);
    }
  }
  // hazır məhsullarda və sıx buketdə altlıq əvvəlki kimidir
  for (const p of products) assert.notEqual(p.bouquet.base.geometry, K.G.tissue, p.name);
  assert.equal(build({ style: 'paper', lines: [line('strawberry', 1000)] }).base.material.color.getHex(), 0x223a1c);
});

test('az meyvə: qab kiçilmir, altlıq yastı yataqdır, meyvə ona söykənir', () => {
  for (const lines of [[['mandarin', 200]], [['mandarin', 400]], [['cherry', 100]], [['appleWedge', 100]], [['appleWedge', 500], ['orangeWedge', 600]]]) {
    const b = build({ style: 'basket', lines: lines.map(([s, g]) => line(s, g)) });
    assert.ok(b.bed && b.R >= 0.52, JSON.stringify(lines));
    assert.ok(b.base.scale.y <= 0.11 * b.R, 'altlıq alçaqdır');
    const fruit = [...b.live.values()].filter((e) => e.layer !== 0);
    if (fruit.length) {
      const bottom = Math.min(...fruit.map((e) => e.obj.position.y + e.center.y - (SIZES[e.shape].h * CM) / 2));
      assert.ok(Math.abs(bottom - 0.11 * b.R) < 0.03, `alt nöqtə ${bottom.toFixed(3)}`);
    }
  }
  const empty = build({ style: 'basket', lines: [] });
  assert.equal(empty.base.visible, false);
});

test('eyni tərkib təkrar gələndə yerlər yenidən hesablanmır', () => {
  const detail = { style: 'basket', lines: [line('strawberry', 500)] };
  const b = build(detail);
  const home = [...b.live.values()][0].home;
  b.update(detail);
  assert.equal([...b.live.values()][0].home, home);
  b.update({ style: 'basket', lines: [line('strawberry', 600)] });
  assert.notEqual([...b.live.values()][0].home, home);
});
