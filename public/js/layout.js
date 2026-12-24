// Ölçü cədvəli və düzülüş riyaziyyatı. three.js-dən asılı deyil (node:test də istifadə edir).

// Miqyas: mandarinin diametri 6 sm = 0.34 səhnə vahidi.
export const CM = 0.34 / 6;

// MEYVƏ ÖLÇÜLƏRİ (sm) — ölçünü dəyişmək üçün yalnız bu cədvəl dəyişir.
// d = eni (üfüqi diametr), h = hündürlüyü / uzunluğu, p = düzülüşdə tutduğu en (yoxdursa d).
// Bunlar təxmini etalondur, brendin təsdiqlədiyi ölçülər DEYİL. Mənbə hər sətirdə:
//   [sənəd]  docs/fruitdecor/PLAN.md və ya koddakı əvvəlki şərh (təxmini sm);
//   [çəki]   docs/RESEPTLER.md və ya SHAPES-dəki bir ədədin çəkisindən hesablanıb (≈ həcm);
//   [təxmin] nə sənəddə sm, nə də ayrıca çəki var — adi meyvə ölçüsü.
export const SIZES = {
  mandarin: { d: 6, h: 5.1 }, // [sənəd] 6 sm
  mandarinHalf: { d: 6, h: 2.55 }, // [sənəd] bütöv mandarinin yarısı: en eyni, hündürlük yarı
  lime: { d: 5.75, h: 5 }, // [çəki] 70 q (mandarin 80 q → 6 sm)
  kiwiCrown: { d: 5, h: 2.25 }, // [sənəd] ~5 sm; h = tacın kasası
  pineapple: { d: 8, h: 1.5, p: 7.4 }, // [sənəd] ~8 sm çiçək; ləçək ucları qonşuya bir az keçir
  strawberry: { d: 3.5, h: 4.3 }, // [sənəd] ~3.5 sm (25 q)
  chocoStrawberry: { d: 3.8, h: 4.4 }, // [çəki] 30 q, şokoladla birlikdə
  cherry: { d: 2, h: 1.85, p: 3.9 }, // [sənəd] ~2 sm; model cüt gilasdır, p = cütün eni
  grapeBerry: { d: 2, h: 2.3 }, // [sənəd] ~2 sm
  grape: { d: 1.9, h: 2.25, p: 4.5 }, // [təxmin] salxım: d/h bir gilənin, p salxımın
  blueberry: { d: 1.5, h: 1.3, p: 3.4 }, // [təxmin] 4 gilədən dəstə
  greenPlum: { d: 3, h: 3.2 }, // [çəki] alça 15 q
  plum: { d: 4, h: 4.4 }, // [çəki] gavalı 40 q
  apricot: { d: 4.3, h: 4.1 }, // [çəki] 40 q
  feijoa: { d: 3.4, h: 5.2 }, // [çəki] 40 q, uzunsov
  pomegranate: { d: 8, h: 7.4 }, // [çəki] 250 q
  apple: { d: 6.5, h: 5.8 }, // [çəki] 120 q
  appleWedge: { d: 2.7, h: 7 }, // [çəki] 25 q, almanın 1/8-i
  orangeWedge: { d: 2.4, h: 8 }, // [çəki] 25 q
  kiwi: { d: 5, h: 1.5 }, // [çəki] 30 q dairəvi dilim
  orange: { d: 7.5, h: 1.2 }, // [təxmin] dairəvi dilim
  lemon: { d: 5.5, h: 1.2 }, // [təxmin] dairəvi dilim
  banana: { d: 3.2, h: 1.8 }, // [çəki] 20 q dilim
  pineappleChunk: { d: 3.5, h: 4 }, // [çəki] 45 q
  mango: { d: 3.7, h: 3.7 }, // [çəki] 50 q kub
  generic: { d: 4.5, h: 4.5 }, // [təxmin]
};

export const LAYER_OF = { appleWedge: 0, orangeWedge: 0, pomegranate: 1, pineapple: 1, mandarin: 1, lime: 1, apple: 1, orange: 1, kiwiCrown: 2, kiwi: 2, mandarinHalf: 2, feijoa: 2, plum: 2, apricot: 2, strawberry: 2, chocoStrawberry: 2, banana: 2, lemon: 2, grapeBerry: 3, grape: 3, cherry: 3, blueberry: 3, greenPlum: 3 };

const sizeOf = (shape) => SIZES[shape] || SIZES.generic;
export const packWidth = (shape) => (sizeOf(shape).p ?? sizeOf(shape).d) * CM;

// compact: halqada mərkəzdən mərkəzə məsafə / meyvənin eni; row: halqalar arası (şahmat düzülüşü ≈ √3/2).
// Səbətdə ölçülər qarışıqdır və aşağı sıranı ləçəklər örtür, qabda isə eyni ölçülü gilələr daha sıx düzülməlidir.
const TIGHT = { oval: { compact: 0.93, row: 0.82 }, round: { compact: 0.84, row: 0.73 } };
const tight = (ox, squeeze = 1) => { const t = ox > 1 ? TIGHT.oval : TIGHT.round; return { compact: t.compact * squeeze, row: t.row * squeeze }; };
const SAME_CLASS = 1.25; // en nisbəti bundan kiçik olan növlər bir halqada qarışır
// Meyvələrin MƏRKƏZLƏRİ bu səthdə durur (R-ə nisbətən). Aralar da məhz bu səthdə ölçülür.
export const SHELL = 0.95;
// Hər forma dairə kimi sahə tutmur: ləçəkli çiçək, cüt gilas, gilə dəstəsi aralıq buraxır, ona görə sıx düzülür
const FILL = { cherry: 0.79, grape: 0.75, blueberry: 0.75, pineapple: 0.88 };
const spaceWidth = (shape) => packWidth(shape) * (FILL[shape] || 1);
const TINY = 2.6 * CM; // bundan kiçiklər ən aşağı halqalara (doldurma)

const SQUEEZE = [1, 0.97, 0.94, 0.91];
const MAX_HOLES = 0.04;
const TOP_CHORD = 0.78;
// Boşluğa səpilən gilə qonşusuna ən çox bu qədər yaxınlaşa bilər (orta enə nisbətən): girmə ≤ 43%
const MIN_APART = 0.57;

// Ellips (x = a·cos t, z = c·sin t) üzrə qövs uzunluğu; s = 0 ön ortadır (t = π/2).
// Cədvəl sol-sağ simmetrik olduğu üçün s və L−s nöqtələri dəqiq güzgüdür.
export function ellipse(a, c) {
  const N = 720, cum = [0];
  for (let k = 0; k < N; k++) {
    const t = Math.PI / 2 + ((k + 0.5) / N) * 2 * Math.PI;
    cum.push(cum[k] + Math.hypot(a * Math.sin(t), c * Math.cos(t)) * ((2 * Math.PI) / N));
  }
  const L = cum[N];
  return {
    L,
    at(s) {
      s = ((s % L) + L) % L;
      let lo = 0, hi = N;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
      return Math.PI / 2 + ((lo + (s - cum[lo]) / (cum[hi] - cum[lo])) / N) * 2 * Math.PI;
    },
  };
}

// Halqada n bərabər aralı yer. front=true: biri ön ortada. Nəticə güzgü vahidlərinə bölünür:
// { axis: true, at: [i] } mərkəz oxunda tək yer, { at: [i, j] } sol-sağ cüt.
export function ringUnits(n, front) {
  const units = [];
  for (let i = 0; i < n; i++) {
    const j = front ? (n - i) % n : n - 1 - i;
    if (j === i) units.push({ axis: true, at: [i] });
    else if (j > i) units.push({ at: [i, j] });
  }
  return units;
}

// Cəmi total-ı çəkilərə mütənasib tam ədədlərə bölür (ən böyük qalıq üsulu)
function apportion(total, weights) {
  const sum = weights.reduce((s, w) => s + w, 0);
  const raw = weights.map((w) => (total * w) / sum);
  const out = raw.map(Math.floor);
  const order = raw.map((r, i) => [r - out[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0, left = total - out.reduce((s, x) => s + x, 0); k < left; k++) out[order[k][1]]++;
  return out;
}

const unitLength = new Map(); // ox → vahid ellipsin perimetri
const perimeter = (R, phi, ox) => {
  if (!unitLength.has(ox)) unitLength.set(ox, ellipse(ox, 1).L);
  return R * SHELL * Math.sin(phi) * unitLength.get(ox);
};

// Naxış üçün bərabər addımlı halqalar: hamısı eyni sıxlıqda, naxış "piksel toru" kimi oxunur.
function evenShell(fill, mean, { ox, maxPolar, minR, height = 1, squeeze = 1 }) {
  const { arc, angle } = meridian(height);
  let best = null;
  for (let K = 2; K <= 16; K++) {
    const phis = Array.from({ length: K }, (_, k) => angle((k / (K - 1)) * arc(maxPolar)));
    const len = phis.slice(1).reduce((a, phi) => a + perimeter(1, phi, ox), 0);
    const R = Math.max(minR, (fill * tight(ox, squeeze).compact) / len);
    const row = (R * arc(maxPolar)) / (K - 1);
    // sətirlər bir-birinə girməyən ən sıx variant
    if (!best || row >= tight(ox, squeeze).row * mean * 0.95) best = { R, phis };
  }
  return best;
}

// Yuxarıdan aşağı yığılma sırası: güzgü vahidləri (ox üçün tək meyvə və ya sol-sağ cüt).
// Eni yaxın növlər birlikdə qarışır.
function sequence(types) {
  const left = new Map(types.map((t) => [t.id, [...t.list]]));
  const n = (t) => left.get(t.id).length;
  const count = (list) => list.reduce((a, t) => a + n(t), 0);
  const out = [];
  const push = (t, size) => out.push({ w: t.w, items: left.get(t.id).splice(0, size).map((item) => ({ item })) });
  for (let i = 0; i < types.length; ) {
    let j = i + 1;
    while (j < types.length && types[i].w / types[j].w <= SAME_CLASS && types[j].w / types[i].w <= SAME_CLASS) j++;
    const group = types.slice(i, j);
    group.filter((t) => n(t) % 2).forEach((t) => push(t, 1));
    const size = new Map(group.map((t) => [t.id, n(t)]));
    const total = count(group);
    const credit = new Map(group.map((t) => [t.id, 0]));
    for (let pool; (pool = group.filter((t) => n(t) >= 2)).length; ) {
      pool.forEach((t) => credit.set(t.id, credit.get(t.id) + size.get(t.id)));
      const t = pool.reduce((a, b) => (credit.get(b.id) > credit.get(a.id) ? b : a));
      credit.set(t.id, credit.get(t.id) - total);
      push(t, 2);
    }
    i = j;
  }
  return out;
}

// Xırda gilələr halqalarda yer tutmur: iri meyvələrin arasında qalan ən böyük boşluqlara, sol-sağ cütlə səpilir
function fillHoles(fillers, placed, R, { ox, maxPolar, height = 1 }) {
  const point = (phi, t) => [SHELL * R * ox * Math.sin(phi) * Math.cos(t), SHELL * R * height * Math.cos(phi), SHELL * R * Math.sin(phi) * Math.sin(t)];
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const spots = [];
  for (let k = 1; k <= 48; k++) {
    const phi = (k / 48) * maxPolar;
    for (let j = 0; j <= 48; j++) {
      const t = -Math.PI / 2 + (j / 48) * Math.PI; // sağ yarı; j = 0 və 48 mərkəz oxudur
      spots.push({ phi, t, axis: j === 0 || j === 48, p: point(phi, t), free: Infinity, room: Infinity });
    }
  }
  const occupy = (p, w, pw) => spots.forEach((s) => {
    const d = dist(s.p, p);
    s.free = Math.min(s.free, d - w / 2);
    s.room = Math.min(s.room, d - (MIN_APART * pw) / 2);
  });
  placed.forEach((o) => occupy(point(o.phi, o.t), o.w, o.pw));
  const out = [], left = new Map();
  const best = (ok) => spots.reduce((b, s) => (ok(s) && (!b || s.free > b.free) ? s : b), null);
  const put = (item, spot, t) => {
    out.push({ item, accent: false, ring: -1, filler: true, phi: spot.phi, t });
    occupy(point(spot.phi, t), spaceWidth(item.shape), packWidth(item.shape));
  };
  for (const { id, list, w } of fillers) {
    const queue = [...list];
    const pw = packWidth(list[0].shape);
    const fits = (s) => s.room >= (MIN_APART * pw) / 2;
    if (queue.length % 2) { const s = best((s) => s.axis && fits(s)); if (s) put(queue.pop(), s, s.t); }
    while (queue.length >= 2) {
      // güzgü cütü bir-birinə də girməməlidir
      const apart = (min) => (s) => !s.axis && fits(s) && 2 * Math.abs(s.p[0]) >= min;
      const s = best(apart(w * 0.9)) || best(apart(MIN_APART * pw));
      if (!s) break;
      put(queue.pop(), s, s.t);
      put(queue.pop(), s, Math.PI - s.t);
    }
    if (queue.length) left.set(id, queue.length); // boşluğa sığmayanlar halqalara keçəcək
  }
  return { out, left };
}

// Sıranı K halqaya bölür: hər halqanın dolulluğu eynidir (cəm üzrə), bir halqada ən çox 2 tək meyvə
function split(units, lengths) {
  const widthOf = (u) => u.w * u.items.length;
  const total = units.reduce((a, u) => a + widthOf(u), 0);
  const all = lengths.reduce((a, b) => a + b, 0);
  const rings = lengths.map(() => ({ singles: [], pairs: [] }));
  let k = 0, used = 0, limit = (total * lengths[0]) / all;
  const late = [];
  const place = (u) => {
    const ring = rings[k];
    if (u.items.length === 2) ring.pairs.push(u.items);
    else if (ring.singles.length < 2) ring.singles.push(u.items[0]);
    else return false;
    return true;
  };
  for (const u of units) {
    while (k < rings.length - 1 && used + widthOf(u) / 2 > limit) limit += (total * lengths[++k]) / all;
    for (let i = late.length - 1; i >= 0; i--) if (place(late[i])) late.splice(i, 1);
    if (!place(u)) late.push(u);
    used += widthOf(u);
  }
  // hələ yer tapmayan tək meyvələr: boş ox yeri olan ən yaxın halqaya
  for (const u of late) {
    const ring = [...rings].reverse().find((r) => r.singles.length < 2);
    if (ring) ring.singles.push(u.items[0]);
    else rings[rings.length - 1].singles.push(u.items[0]);
  }
  // növ sayı ox yerlərindən çoxdursa (kiçik buket), artıq tək meyvələr cüt yerinə keçir
  for (const ring of rings) while (ring.singles.length > 2) ring.pairs.push(ring.singles.splice(-2));
  return rings;
}

// Meridian üzrə qövs uzunluğu (R = 1): yastı günbəzdə bucaq bərabər addım vermir
function meridian(height) {
  const N = 180, cum = [0], step = Math.PI / 2 / N;
  for (let k = 0; k < N; k++) { const phi = (k + 0.5) * step; cum.push(cum[k] + SHELL * Math.hypot(Math.cos(phi), height * Math.sin(phi)) * step); }
  const arc = (phi) => { const x = Math.min(N, phi / step), k = Math.min(N - 1, Math.floor(x)); return cum[k] + (cum[k + 1] - cum[k]) * (x - k); };
  const angle = (s) => { let lo = 0, hi = Math.PI / 2; for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (arc(mid) < s) lo = mid; else hi = mid; } return lo; };
  return { arc, angle };
}

// Halqaların sayı, bucaqları və günbəzin ölçüsü: hamısı bərabər sıxlıqda, təpədən qabın kənarına qədər
function shell(types, topCount, { ox, maxPolar, minR: baseR, height = 1, squeeze = 1 }) {
  const { arc, angle } = meridian(height);
  // təpədəki meyvələr bir-birinə girməsin: qonşu mərkəzlər arasındakı vətər enin TOP_CHORD qədəri,
  // bu dairə günbəzin təpə hissəsinə (maxPolar-ın 0.6-sı) sığmalıdır, sığmırsa günbəz böyüyür
  const radius = topCount > 1 ? (TOP_CHORD * types[0].w) / (2 * Math.sin(Math.PI / topCount)) : 0;
  const minR = Math.max(baseR, radius / (SHELL * Math.sin(maxPolar * 0.6)));
  // təpə meyvələri yalnız birinci (mərkəz və ya ən iri) növdən ayrılır
  const top = types[0].list.slice(0, topCount).map((item) => ({ item }));
  const rest = types.map((t, i) => (i ? t : { ...t, list: t.list.slice(topCount) }));
  if (top.length < topCount) top.push(...rest[1].list.slice(0, 1).map((item) => ({ item }))), (rest[1] = { ...rest[1], list: rest[1].list.slice(1) });
  const units = sequence(rest);
  const topW = types[0].w;
  const fill = units.reduce((a, u) => a + u.w * u.items.length, 0);
  const topPhi = (R) => {
    if (topCount < 2) return 0;
    let lo = 0, hi = Math.PI / 2;
    for (let k = 0; k < 24; k++) { const mid = (lo + hi) / 2; if (R * SHELL * Math.sin(mid) < radius) lo = mid; else hi = mid; }
    return Math.min(hi, maxPolar * 0.6);
  };
  if (!units.length) return { R: minR, rings: [{ phi: topPhi(minR), top, singles: [], pairs: [] }] }; // yalnız təpə meyvələri
  let best = null;
  for (let K = 1; K <= 14 && K <= units.length; K++) {
    // ilkin təxmin: hər halqanın eni sıradakı yerinə görə
    let widths = Array.from({ length: K }, (_, k) => units[Math.floor(((k + 0.5) / K) * units.length)].w);
    let R = 1, phis, rings;
    for (let pass = 0; pass < 6; pass++) {
      const start = topPhi(R);
      const steps = widths.map((w, k) => (k ? widths[k - 1] : topW) + w);
      const sum = steps.reduce((a, b) => a + b, 0);
      let acc = 0;
      phis = steps.map((d) => angle(arc(start) + ((acc += d) / sum) * (arc(maxPolar) - arc(start))));
      const lengths = phis.map((phi) => perimeter(1, Math.min(phi, Math.PI / 2), ox));
      R = Math.max(minR, (fill * tight(ox, squeeze).compact) / lengths.reduce((a, b) => a + b, 0));
      rings = split(units, lengths);
      widths = rings.map((r, k) => {
        const items = [...r.singles, ...r.pairs.flat()].map((o) => spaceWidth(o.item.shape));
        const main = items.filter((w) => w >= TINY);
        const list = main.length ? main : items;
        return list.length ? list.reduce((a, b) => a + b, 0) / list.length : widths[k];
      });
    }
    const start = topPhi(R);
    const wanted = widths.reduce((a, w, k) => a + (tight(ox, squeeze).row * ((k ? widths[k - 1] : topW) + w)) / 2, 0);
    const ratio = (R * (arc(maxPolar) - arc(start))) / wanted;
    // sətirlər arası məsafə normaya ən yaxın olan variant; sıxılma (iç-içə girmə) daha baha sayılır
    const cost = Math.abs(Math.log(ratio)) * (ratio < 1 ? 2 : 1);
    if (!best || cost < best.cost) best = { cost, R, rings: [{ phi: start, top, singles: [], pairs: [] }, ...rings.map((r, k) => ({ ...r, phi: phis[k] }))] };
  }
  return best;
}
// Naxış: vurğu meyvəsi ən uyğun güzgü yerlərini tutur, qalanları mənfi boşluğu doldurur
function planPattern(items, types, opt, freeForm) {
  const { ox, maxPolar, accent, score } = opt;
  const total = items.length, topCount = 1;
  const mean = types.reduce((a, t) => a + t.w * t.list.length, 0) / total;
  const { R, phis } = evenShell(mean * (total - topCount), mean, opt);
  const lengths = phis.map((phi) => perimeter(R, phi, ox));
  const left = new Map(types.map((t) => [t.id, [...t.list]]));
  const credit = new Map(types.map((t) => [t.id, 0]));
  const take = (type) => left.get(type.id).shift();
  const choose = (size, odd) => {
    let pool = types.filter((t) => left.get(t.id).length >= size);
    if (odd) pool = pool.filter((t) => left.get(t.id).length % 2);
    if (!pool.length) return null;
    pool.forEach((t) => credit.set(t.id, credit.get(t.id) + t.list.length));
    const best = pool.reduce((a, b) => (credit.get(b.id) > credit.get(a.id) ? b : a));
    credit.set(best.id, credit.get(best.id) - pool.reduce((a, t) => a + t.list.length, 0));
    return best;
  };
  const counts = apportion(total - topCount, lengths.slice(1));
  const fronts = counts.map((_, k) => k % 2 === 0);
  const oddTypes = types.filter((t) => t.list.length % 2).length;
  const axisOf = () => counts.reduce((a, n, k) => a + (n % 2 ? 1 : fronts[k] ? 2 : 0), 0) + 1;
  for (let k = 0; k < counts.length && axisOf() < oddTypes; k++) if (counts[k] % 2 === 0) fronts[k] = true;
  const positions = [{ phi: 0, t: Math.PI / 2, ring: 0 }], units = [{ axis: true, at: [0] }];
  counts.forEach((n, k) => {
    const phi = phis[k + 1];
    const e = ellipse(R * SHELL * ox * Math.sin(phi), R * SHELL * Math.sin(phi));
    const base = positions.length;
    for (let i = 0; i < n; i++) positions.push({ phi, t: e.at((e.L * (i + (fronts[k] ? 0 : 0.5))) / n), ring: k + 1 });
    ringUnits(n, fronts[k]).forEach((u) => units.push({ axis: !!u.axis, at: u.at.map((i) => base + i) }));
  });
  const owner = Array(total).fill(null);
  const put = (i, type, isAccent) => (owner[i] = { item: take(type), accent: isAccent, lift: isAccent });
  const t = types.find((x) => x.id === accent);
  const sMax = Math.sin(maxPolar);
  const rate = (i) => score((Math.sin(positions[i].phi) * Math.cos(positions[i].t)) / sMax, (Math.sin(positions[i].phi) * Math.sin(positions[i].t)) / sMax, i);
  let need = t.list.length;
  if (freeForm) {
    positions.map((_, i) => [rate(i), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, need).forEach(([, i]) => put(i, t, true));
  } else {
    const ranked = units.map((u) => ({ u, s: u.at.reduce((a, i) => a + rate(i), 0) / u.at.length })).sort((a, b) => b.s - a.s);
    // tək say üçün bir ox yeri ayrılır
    const single = need % 2 ? ranked.find((x) => x.u.axis) : null;
    if (single) { put(single.u.at[0], t, true); need--; }
    for (const { u, s } of ranked) {
      if (need < u.at.length || owner[u.at[0]]) continue;
      // ürək: sonuncu tək meyvə konturdan uzaq ox yerinə düşməsin. Ən zəif tutulmuş ox yeri boşaldılır və
      // əvəzinə cüt götürülür (say və simmetriya qalır), əgər cüt həmin ox yerindən yaxşıdırsa
      if (need === 1 && opt.pattern === 'heart') {
        const weak = ranked.findLast((x) => x.u.axis && owner[x.u.at[0]]);
        const pair = ranked.find((x) => !x.u.axis && !owner[x.u.at[0]]);
        if (weak && pair && pair.s > s) {
          left.get(t.id).unshift(owner[weak.u.at[0]].item);
          owner[weak.u.at[0]] = null;
          pair.u.at.forEach((i) => put(i, t, true));
          need = 0;
          break;
        }
      }
      u.at.forEach((i) => put(i, t, true));
      need -= u.at.length;
    }
    for (let i = 0; need > 0 && i < total; i++) if (!owner[i]) { put(i, t, true); need--; }
  }
  const open = units.filter((u) => u.at.every((i) => !owner[i]));
  for (const u of [...open.filter((x) => x.axis), ...open.filter((x) => !x.axis)]) {
    const type = (u.axis && choose(1, true)) || choose(u.at.length, false);
    if (type) u.at.forEach((i) => put(i, type, false));
  }
  const rest = types.flatMap((x) => left.get(x.id).splice(0));
  for (let i = 0; i < total; i++) if (!owner[i]) owner[i] = { item: rest.shift(), accent: false };
  return { R, slots: owner.map((o, i) => ({ ...o, ...positions[i] })) };
}

// Boşluq təxmini: günbəz səthinin heç bir meyvə dairəsinə düşməyən payı
export function holeShare(slots, R, { ox, maxPolar, height = 1 }) {
  const point = (phi, t) => [SHELL * R * ox * Math.sin(phi) * Math.cos(t), SHELL * R * height * Math.cos(phi), SHELL * R * Math.sin(phi) * Math.sin(t)];
  const items = slots.map((s) => [...point(s.phi, s.t), spaceWidth(s.item.shape) / 2]);
  let open = 0, all = 0;
  for (let k = 0; k < 24; k++) {
    const phi = ((k + 0.5) / 24) * maxPolar * 0.92, area = Math.sin(phi);
    for (let j = 0; j < 72; j++) {
      const [x, y, z] = point(phi, (j / 72) * 2 * Math.PI);
      all += area;
      if (!items.some(([a, b, c, r]) => (x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2 <= r * r)) open += area;
    }
  }
  return open / all;
}

/**
 * Günbəz düzülüşü. items: [{ fruitId, shape }] — ölçülü meyvələr.
 * opt: { ox, rise, maxPolar, minR, center, accent, pattern, score(u, v, i) }
 * Qaytarır: { R, slots: [{ item, phi, t, ring, accent, lift }] }, nöqtə = (sin φ cos t, cos φ, sin φ sin t).
 * Halqada qonşu meyvələrin kənarları arasındakı qövs bərabərdir (eyni ölçüdə mərkəzlər də).
 */
export function planDome(items, opt) {
  // boşluq qalırsa, aralar addım-addım sıxılır
  let best = null;
  for (const squeeze of SQUEEZE) {
    const plan = arrangeDome(items, { ...opt, squeeze });
    const holes = holeShare(plan.slots, plan.R, opt);
    if (!best || holes < best.holes) best = { ...plan, holes };
    if (holes <= MAX_HOLES) break;
  }
  return best;
}

function arrangeDome(items, opt) {
  const { ox, maxPolar, center, accent, pattern, score } = opt;
  if (!items.length) return { R: opt.minR, slots: [] };
  const patterned = !!(pattern && pattern !== 'center' && accent && items.some((it) => it.fruitId === accent));
  const freeForm = patterned && (pattern === 'letter' || pattern === 'spiral');

  // növlər: mərkəz → iri → xırda (doldurma, ən aşağıda)
  const byId = new Map();
  items.forEach((it) => { if (!byId.has(it.fruitId)) byId.set(it.fruitId, []); byId.get(it.fruitId).push(it); });
  const types = [...byId.entries()].map(([id, list]) => ({ id, list, w: spaceWidth(list[0].shape), layer: LAYER_OF[list[0].shape] ?? 2 }));
  types.sort((a, b) => (b.id === center) - (a.id === center) || (a.w < TINY) - (b.w < TINY) || a.layer - b.layer || b.w - a.w || b.list.length - a.list.length);

  if (patterned) return planPattern(items, types, opt, freeForm);

  // yalnız xırdalardan ibarət buketdə onlar da halqalara düzülür
  const bigs = types.filter((t) => t.w >= TINY);
  const main = bigs.length ? bigs : types;
  const fillers = types.filter((t) => !main.includes(t));
  // xırdalar əvvəlcə boşluqlara səpilir; sığmayanı halqalara keçir və günbəz onlarla birlikdə böyüyür
  const ringed = new Map(fillers.map((t) => [t.id, 0]));
  for (;;) {
    const ringTypes = [...main, ...fillers.filter((t) => ringed.get(t.id)).map((t) => ({ ...t, list: t.list.slice(0, ringed.get(t.id)) }))];
    const holeTypes = fillers.map((t) => ({ ...t, list: t.list.slice(ringed.get(t.id)) })).filter((t) => t.list.length);
    const { slots, R, left } = layRings(ringTypes, holeTypes, main, opt);
    if (!left.size) return { R, slots };
    left.forEach((n, id) => ringed.set(id, ringed.get(id) + n));
  }
}

function layRings(types, fillers, main, opt) {
  const { ox, center, accent, pattern } = opt;
  const total = types.reduce((a, t) => a + t.list.length, 0);
  const centerType = main[0].id === center ? main[0] : null;
  const topCount = (centerType && centerType.list.length >= 2 && centerType.list.length <= 6 && centerType.list.length) || (total === 2 ? 2 : 1);

  const { R, rings } = shell(types, topCount, opt);
  // mərkəz düzülüşündə vurğu meyvəsi yığılmada ayrıca mərhələdir
  const isAccent = (o) => pattern === 'center' && o.item.fruitId === accent;

  // halqanı dairəvi sıraya düz: mirror cütləri eyni indeks qaydası ilə
  const arrange = (ring, n, front) => {
    const slots = Array(n).fill(null);
    let s = 0, p = 0;
    for (const u of ringUnits(n, front)) {
      if (u.axis) slots[u.at[0]] = ring.singles[s++];
      else { const pair = ring.pairs[p++]; u.at.forEach((i, j) => (slots[i] = pair[j])); }
    }
    return slots;
  };

  const slots = [];
  let flip = false;
  rings.forEach((ring, k) => {
    if (ring.top) {
      const n = ring.top.length;
      const e = ellipse(R * SHELL * ox * Math.sin(ring.phi), R * SHELL * Math.sin(ring.phi));
      ring.top.forEach((o, i) => slots.push({ ...o, accent: isAccent(o), ring: 0, phi: ring.phi, t: n === 1 ? Math.PI / 2 : e.at((e.L * (i + 0.5)) / n) }));
      return;
    }
    const n = ring.singles.length + ring.pairs.length * 2;
    if (!n) return;
    // tək sayda: ox meyvəsi növbə ilə öndə və arxada; cüt sayda: 2 tək varsa öndə və arxada
    flip = !flip;
    // cərgələri şahmat düzmək üçün: bir cütü ön və arxa ox yerinə keçirmək olar
    if (flip && !ring.singles.length && ring.pairs.length) ring.singles = ring.pairs.pop();
    const front = n % 2 ? flip : ring.singles.length === 2;
    const order = arrange(ring, n, front);
    // aralar meyvənin əsl eninə görə bölünür (kənardan kənara bərabər); FILL yalnız günbəzin ölçüsünü təyin edir
    const widths = order.map((o) => packWidth(o.item.shape));
    // güzgü yerlərinin enini bərabərləşdir ki, fərqli növlü cütdə də simmetriya qalsın
    for (const u of ringUnits(n, front)) if (!u.axis) widths[u.at[0]] = widths[u.at[1]] = (widths[u.at[0]] + widths[u.at[1]]) / 2;
    const e = ellipse(R * SHELL * ox * Math.sin(ring.phi), R * SHELL * Math.sin(ring.phi));
    const gap = (e.L - widths.reduce((a, b) => a + b, 0)) / n;
    let at = front ? 0 : (widths[0] + gap) / 2;
    order.forEach((o, i) => {
      if (i) at += (widths[i - 1] + widths[i]) / 2 + gap;
      slots.push({ ...o, accent: isAccent(o), ring: k, phi: ring.phi, t: e.at(at) });
    });
  });
  const placed = slots.map((o) => ({ phi: o.phi, t: o.t, w: spaceWidth(o.item.shape), pw: packWidth(o.item.shape) }));
  const holes = fillHoles(fillers, placed, R, opt);
  slots.push(...holes.out.map((o) => ({ ...o, accent: isAccent(o) })));
  return { R, slots, left: holes.left };
}

// Ləçək halqası cərgələri: hər cərgədə bərabər qövs, növlər güzgü ilə növbələşir.
// Qaytarır: [{ item, row, t }]
export function planRim(items, R, ox) {
  const n = items.length;
  if (!n) return [];
  const w = items.reduce((s, it) => s + packWidth(it.shape), 0) / n;
  const radius = (row) => R * (0.98 - row * 0.03);
  const L0 = ellipse(radius(0) * ox, radius(0)).L;
  const rows = Math.min(3, Math.ceil(n / Math.max(8, Math.floor(L0 / (w * 1.05)))));
  const counts = apportion(n, Array.from({ length: rows }, (_, r) => radius(r)));
  const groups = new Map();
  items.forEach((it) => { if (!groups.has(it.fruitId)) groups.set(it.fruitId, []); groups.get(it.fruitId).push(it); });
  const lists = [...groups.values()];
  // cərgələrin hamısında yerlər; ön/arxa ox yeri yalnız tək qalan dilim üçün lazımdır
  const odd = lists.filter((l) => l.length % 2).length;
  const plan = counts.map((cnt, row) => ({ cnt, row, front: cnt % 2 === 1 || row < Math.ceil(odd / 2) }));
  const units = plan.flatMap((r) => ringUnits(r.cnt, r.front).map((u) => ({ ...u, row: r.row })));
  const chosen = new Map();
  let turn = 0;
  const give = (unit, g) => {
    chosen.set(unit, unit.at.map((_, k) => (g >= 0 ? lists[g] : lists.find((l) => l.length)).shift()));
    turn = (Math.max(g, 0) + 1) % lists.length;
  };
  const search = (size, odd) => {
    for (let k = 0; k < lists.length; k++) {
      const g = (turn + k) % lists.length;
      if (lists[g].length >= size && (!odd || lists[g].length % 2)) return g;
    }
    return -1;
  };
  const axes = units.filter((u) => u.axis);
  axes.forEach((u) => {
    const g = search(1, true);
    give(u, g >= 0 ? g : search(1, false));
  });
  turn = 0;
  units.filter((u) => !u.axis).forEach((u) => give(u, search(2, false)));
  const out = [];
  plan.forEach(({ cnt, row, front }) => {
    const e = ellipse(radius(row) * ox, radius(row));
    units.filter((u) => u.row === row).forEach((u) => u.at.forEach((i, k) => out.push({ item: chosen.get(u)[k], row, t: e.at((e.L * (i + (front ? 0 : 0.5))) / cnt) })));
  });
  return out;
}

// Ləçək halqasının sığması üçün minimum R
export function rimMinR(items, ox) {
  if (!items.length) return 0;
  const w = items.reduce((s, it) => s + packWidth(it.shape), 0) / items.length;
  const rows = Math.min(3, Math.max(1, Math.ceil(items.length / 34)));
  return ((items.length / rows) * w) / ellipse(0.98 * ox, 0.98).L;
}
