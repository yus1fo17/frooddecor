// Fruit Decor düzülüş qaydaları — @fruitdecor işlərinin analizinə əsasən.
// Həm 3D mühərrik (bouquet3d.js), həm konstruktor (app.js) bu faylı istifadə edir.
// Ətraflı yazılı reseptlər: docs/RESEPTLER.md
(() => {
  // Qatlar — Fruit Decor səbəti həmişə bu ardıcıllıqla yığılır
  const LAYERS = [
    { id: 'base', label: 'Kahı yatağı', note: 'Qabın ağzı boyunca kahı yarpaqları — meyvələr yaşıl "yaxalıq" üzərində oturur' },
    { id: 'rim', label: 'Ləçək halqası', note: 'Alma və portağal dilimləri qabığı çölə, 2–3 cərgə, növbələşən rəngdə' },
    { id: 'anchor', label: 'Əsas meyvələr', note: 'Nar, ananas çiçəkləri, bütöv mandarinlər — günbəzin skeleti' },
    { id: 'mid', label: 'Orta qat', note: 'Kivi tacları, yarım mandarin, feyxoa, gavalı, ərik — boşluqları bərabər doldurur' },
    { id: 'fill', label: 'Doldurma', note: 'Üzüm giləsi, gilas, göyəm — kiçik boşluqlara' },
    { id: 'accent', label: 'Naxış / vurğu', note: 'Vurğu meyvəsi (alça, gavalı, gilas) naxış yaradır' },
    { id: 'decor', label: 'Bəzək', note: 'Gipsofila, qırmızı giləmeyvə, lent' },
  ];
  // 3D forma → qat
  const SHAPE_LAYER = {
    appleWedge: 'rim', orangeWedge: 'rim',
    pomegranate: 'anchor', pineapple: 'anchor', mandarin: 'anchor', lime: 'anchor', apple: 'anchor', orange: 'anchor',
    kiwiCrown: 'mid', kiwi: 'mid', mandarinHalf: 'mid', feijoa: 'mid', plum: 'mid', apricot: 'mid', banana: 'mid', lemon: 'mid',
    grapeBerry: 'fill', grape: 'fill', cherry: 'fill', blueberry: 'fill', greenPlum: 'fill',
    strawberry: 'mid', chocoStrawberry: 'mid',
  };
  const PATTERNS = [
    { id: 'auto', label: 'Avtomatik', icon: '✨' },
    { id: 'center', label: 'Mərkəz', icon: '◉' },
    { id: 'ring', label: 'Halqa', icon: '◯' },
    { id: 'heart', label: 'Ürək', icon: '♥' },
    { id: 'stripes', label: 'Zolaqlar', icon: '☰' },
    { id: 'spiral', label: 'Spiral', icon: '꩜' },
    { id: 'letter', label: 'Hərf / rəqəm', icon: 'A' },
    { id: 'mix', label: 'Qarışıq', icon: '⁘' },
  ];
  // Naxış üçün minimum vurğu meyvəsi sayı (ədəd)
  const MIN_ACCENT = { center: 4, ring: 10, heart: 14, stripes: 12, spiral: 12, letter: 12, mix: 3 };
  // Vurğu ola bilən formalar (kontrast, kiçik, yuvarlaq)
  const ACCENT_SHAPES = ['greenPlum', 'plum', 'cherry', 'blueberry', 'grapeBerry', 'chocoStrawberry', 'apricot', 'strawberry'];
  const WEIGHT = { strawberry: 22, chocoStrawberry: 30, greenPlum: 15, cherry: 8, plum: 40, apricot: 40, grapeBerry: 8, blueberry: 2, mandarin: 80, lime: 70, pomegranate: 250 };

  const isBasket = (s) => /^basket/.test(s || '');
  const isWrap = (s) => ['wrapPink', 'wrapBlack', 'kraft', 'paper'].includes(s);

  const parsePattern = (txt) => {
    const t = String(txt || '').toLowerCase().trim();
    if (!t) return null;
    if (/ürək|urek|heart|♥/.test(t)) return { type: 'heart' };
    if (/halqa|ring|dairə/.test(t)) return { type: 'ring' };
    if (/zolaq|stripe/.test(t)) return { type: 'stripes' };
    if (/spiral|burul/.test(t)) return { type: 'spiral' };
    if (/qarış|qaris|mix/.test(t)) return { type: 'mix' };
    if (/mərkəz|merkez|center/.test(t)) return { type: 'center' };
    const m = t.match(/(?:hərf|herf|rəqəm|reqem|letter)\s*[:\-]?\s*(\S)/) || t.match(/^(\S)$/);
    if (m) return { type: 'letter', text: m[1].toUpperCase() };
    return null;
  };

  // Ağıllı düzülüş: seçilmiş meyvələrə və qaba görə Fruit Decor qaydalarını tətbiq edir.
  // lines: [{fruit:{id,name,shape}, grams}], style: 3D stil, want: {pattern,text,accent,decor}
  function arrange(lines, style, want = {}, shapeOf = (f) => f.shape) {
    const tips = [];
    const L = lines.map((l) => ({ ...l, shape: shapeOf(l.fruit) }));
    const count = (l) => Math.max(1, Math.round(l.grams / (WEIGHT[l.shape] || 25)));
    const total = L.reduce((s, l) => s + l.grams, 0) || 1;
    const rim = L.filter((l) => SHAPE_LAYER[l.shape] === 'rim');
    const straw = L.filter((l) => l.shape === 'strawberry' || l.shape === 'chocoStrawberry');
    // vurğu meyvəsi: istifadəçi seçimi → kontrast kiçik meyvə (çoxluq təşkil etməyən)
    let accent = want.accent && want.accent !== 'auto' ? L.find((l) => l.fruit.id === want.accent) : null;
    if (!accent) {
      const main = [...L].sort((a, b) => b.grams - a.grams)[0];
      accent = L.filter((l) => l !== main && ACCENT_SHAPES.includes(l.shape) && l.grams <= total * 0.45)
        .sort((a, b) => ACCENT_SHAPES.indexOf(a.shape) - ACCENT_SHAPES.indexOf(b.shape))[0] || null;
      if (!accent && L.some((l) => l.shape === 'pomegranate')) accent = L.find((l) => l.shape === 'pomegranate');
    }
    let type = want.pattern || 'auto';
    if (type === 'auto') {
      if (accent?.shape === 'pomegranate') type = 'center';
      else if (straw.length && accent && straw.reduce((s, l) => s + l.grams, 0) >= total * 0.5) type = 'center';
      else type = accent && !isBasket(style) ? 'mix' : 'none';
    }
    const n = accent ? count(accent) : 0;
    if (type !== 'none' && type !== 'center' && accent && n < (MIN_ACCENT[type] || 0)) {
      const need = Math.ceil((MIN_ACCENT[type] * (WEIGHT[accent.shape] || 25)) / 50) * 50;
      tips.push(`"${PATTERNS.find((p) => p.id === type)?.label}" naxışı aydın görünsün deyə ən az ${MIN_ACCENT[type]} ədəd ${accent.fruit.name} lazımdır (~${need} q).`);
    }
    if (type !== 'none' && !accent) tips.push('Naxış üçün kontrast vurğu meyvəsi seçin: göy alça, gavalı və ya gilas.');
    // bəzək
    let decor = want.decor;
    if (!decor || want.decorAuto) {
      decor = [];
      if (isBasket(style) || style === 'hatbox' || style === 'box') decor.push('lettuce');
      if (isWrap(style) && straw.length) decor.push('gypsophila');
    }
    if (isBasket(style) && !rim.length && L.length) tips.push('Fruit Decor səbətlərinin imzası — kənarda alma/portağal dilimlərindən "ləçək halqası". 300–450 q dilim əlavə edin.');
    if (isBasket(style) && total < 1500) tips.push('Səbət dolu görünsün deyə ən az 1.5 kq meyvə tövsiyə olunur.');
    if (isWrap(style) && rim.length) tips.push('Dilimlər kağız buketdə tez quruyur — onları səbətdə istifadə etmək daha yaxşıdır.');
    if (style === 'hatbox' && !straw.length && L.length) tips.push('Qırmızı qutu adətən çiyələk və ya şokoladlı çiyələklə yığılır.');
    return {
      pattern: type === 'none' ? null : { type, text: want.text || 'A', accent: accent?.fruit.id || null },
      center: type === 'center' && accent ? accent.fruit.id : null,
      decor, tips, accentName: accent?.fruit.name || null,
    };
  }

  window.FDRecipes = { LAYERS, SHAPE_LAYER, PATTERNS, MIN_ACCENT, parsePattern, arrange };
})();
