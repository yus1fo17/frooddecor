// Fruit Decor (@fruitdecor) kataloqu — Instagram postlarının analizinə əsasən.
// Qiymətlər NÜMUNƏDİR: admin paneldən dəyişin.
const crypto = require('node:crypto');
const uid = () => crypto.randomBytes(6).toString('hex');

const settings = {
  shopName: 'Fruit Decor',
  slogan: 'Sözlər susanda bol vitaminli hədiyyəniz danışacaq ✨🍓',
  phone: '055 340 00 89',
  whatsapp: '994553400089',
  instagram: 'fruitdecor',
  address: 'Akademik Həsən Əliyev 1061, Bakı',
  workHours: 'Hər gün 09:00 – 20:00',
  currency: '₼',
  serviceFee: 5,
  deliveryFee: 5,
  minBouquetGrams: 500,
};

// [ad, emoji, qiymət/kq, addım, min, rəng, 3D forma]
const FRUITS = [
  ['Çiyələk', '🍓', 18, 100, 100, '#e63946', 'strawberry'],
  ['Şokoladlı çiyələk', '🍫', 35, 100, 100, '#3a1c0d', 'chocoStrawberry'],
  ['Alça (göy)', '🟢', 12, 100, 100, '#9cc43b', 'greenPlum'],
  ['Gilas', '🍒', 14, 100, 100, '#8d0018', 'cherry'],
  ['Qırmızı üzüm', '🍇', 8, 100, 100, '#9b3b4a', 'grapeBerry'],
  ['Qara üzüm', '🍇', 8, 100, 100, '#2a1630', 'grapeBerry'],
  ['Mandarin', '🍊', 5, 200, 200, '#f28a12', 'mandarin'],
  ['Mandarin (yarım)', '🍊', 5, 100, 100, '#f28a12', 'mandarinHalf'],
  ['Yaşıl mandarin', '🍈', 6, 200, 200, '#7fae2a', 'lime'],
  ['Kivi (tac kəsim)', '🥝', 7, 100, 100, '#6a994e', 'kiwiCrown'],
  ['Ananas çiçəyi', '🍍', 9, 100, 100, '#f4d35e', 'pineapple'],
  ['Alma dilimi (qırmızı)', '🍎', 4, 100, 100, '#c1121f', 'appleWedge'],
  ['Alma dilimi (yaşıl)', '🍏', 4, 100, 100, '#8fc23a', 'appleWedge'],
  ['Portağal dilimi', '🍊', 4, 100, 100, '#f77f00', 'orangeWedge'],
  ['Feyxoa', '🥒', 10, 100, 100, '#4d6b2a', 'feijoa'],
  ['Nar', '🔴', 6, 250, 250, '#a3192c', 'pomegranate'],
  ['Gavalı', '🟣', 7, 100, 100, '#3b1d4a', 'plum'],
  ['Ərik / şaftalı', '🍑', 9, 100, 100, '#f08a2c', 'apricot'],
  ['Göyəm', '🫐', 30, 100, 100, '#2c3a6b', 'blueberry'],
];

// [ad, qiymət, təsvir, 3D stil]
const PACKAGES = [
  ['Ağ hörmə səbət', 15, 'Fruit Decor-un klassik ağ səbəti', 'basket'],
  ['Təbii hörmə səbət', 15, 'Təbii rəngli hörmə səbət', 'basketNatural'],
  ['Çəhrayı səbət', 18, 'Çəhrayı hörmə səbət', 'basketPink'],
  ['Bənövşəyi səbət', 18, 'Lavanda rəngli hörmə səbət', 'basketLilac'],
  ['Qırmızı qutu', 12, 'Dairəvi qırmızı qutu, qızılı yazı ilə', 'hatbox'],
  ['Çəhrayı kağız buket', 6, 'Çəhrayı kağızda buket', 'wrapPink'],
  ['Qara kağız buket', 6, 'Qara kağızda buket', 'wrapBlack'],
  ['Kraft kağız buket', 5, 'Kraft kağızda buket', 'kraft'],
];

// Hazır məhsullar — Instagram postlarından
const PRODUCTS = [
  { name: 'Klassik meyvə səbəti', price: 120, weight: 3500, emoji: '🧺', featured: true, style: 'basket',
    description: 'Ağ hörmə səbətdə: ananas çiçəkləri, tac kivi, mandarin, feyxoa, üzüm və alma-portağal ləçəkləri',
    composition: 'Mandarin 640\nYaşıl mandarin 420\nFeyxoa 360\nKivi (tac kəsim) 405\nAnanas çiçəyi 240\nQara üzüm 120\nQırmızı üzüm 120\nAlma dilimi (qırmızı) 450\nAlma dilimi (yaşıl) 450\nPortağal dilimi 450\nKahı' },
  { name: 'Narlı payız səbəti', price: 140, weight: 4000, emoji: '🍎', featured: true, style: 'basketNatural',
    description: 'Mərkəzdə nar, ətrafında kivi tacları, feyxoa, mandarin və ananas çiçəkləri',
    composition: 'Nar 750 mərkəz\nKivi (tac kəsim) 450\nFeyxoa 400\nMandarin 640\nAnanas çiçəyi 200\nQara üzüm 120\nQırmızı üzüm 160\nAlma dilimi (qırmızı) 500\nAlma dilimi (yaşıl) 450\nPortağal dilimi 400\nKahı' },
  { name: 'Mandarinli bənövşəyi səbət', price: 115, weight: 3200, emoji: '🍊', featured: false, style: 'basketLilac',
    description: 'Yarım mandarinlər, ananas çiçəkləri, kivi və feyxoa',
    composition: 'Mandarin (yarım) 480\nMandarin 400\nAnanas çiçəyi 280\nKivi (tac kəsim) 315\nFeyxoa 320\nQırmızı üzüm 120\nAlma dilimi (qırmızı) 400\nAlma dilimi (yaşıl) 400\nPortağal dilimi 400\nKahı' },
  { name: 'Çəhrayı gavalı səbəti', price: 125, weight: 3300, emoji: '💗', featured: false, style: 'basketPink',
    description: 'Çəhrayı səbətdə gavalı, qırmızı üzüm, yaşıl mandarin və ananas çiçəkləri',
    composition: 'Gavalı 480\nQırmızı üzüm 240\nYaşıl mandarin 420\nAnanas çiçəyi 280\nMandarin 320\nAlma dilimi (qırmızı) 450\nAlma dilimi (yaşıl) 450\nPortağal dilimi 400\nKahı' },
  { name: 'Yay səbəti', price: 130, weight: 3500, emoji: '🍒', featured: true, style: 'basket',
    description: 'Gilas, çiyələk, ərik, yarım mandarin və gilas mərkəzli ananas çiçəkləri',
    composition: 'Gilas 400\nÇiyələk 500\nƏrik / şaftalı 400\nMandarin (yarım) 240\nAnanas çiçəyi 240\nKivi (tac kəsim) 180\nAlma dilimi (qırmızı) 450\nAlma dilimi (yaşıl) 400\nPortağal dilimi 450\nKahı' },
  { name: 'Çiyələk & alça buketi', price: 95, weight: 2500, emoji: '🍓', featured: true, style: 'wrapPink',
    description: 'Mərkəzdə göy alça, ətrafında çiyələklər, gipsofila ilə',
    composition: 'Alça (göy) 400 mərkəz\nÇiyələk 2000\nGipsofila' },
  { name: 'Qarışıq çiyələk-alça buketi', price: 90, weight: 2400, emoji: '🍓', featured: false, style: 'paper',
    description: 'Çiyələk və alça qarışıq, qırmızı quru giləmeyvə ilə',
    composition: 'Çiyələk 1600\nAlça (göy) 700\nQırmızı giləmeyvə' },
  { name: 'Gilas & alça buketi', price: 85, weight: 2000, emoji: '🍒', featured: false, style: 'paper',
    description: 'Gilas və göy alça, çəhrayı gipsofila ilə',
    composition: 'Gilas 1300\nAlça (göy) 600\nGipsofila' },
  { name: 'Ürək naxışlı çiyələk buketi', price: 110, weight: 2700, emoji: '💚', featured: true, style: 'wrapPink',
    description: 'Çiyələklərin üstündə göy alçadan ürək, gipsofila ilə',
    composition: 'Çiyələk 2200\nAlça (göy) 450\nNaxış: ürək\nGipsofila' },
  { name: 'Hərfli çiyələk buketi', price: 115, weight: 2800, emoji: '🔤', featured: false, style: 'wrapBlack',
    description: 'Sevdiyinizin baş hərfi — çiyələk üstündə alça ilə (hərfi sifarişdə yazın)',
    composition: 'Çiyələk 2300\nAlça (göy) 450\nNaxış: hərf F\nGipsofila' },
  { name: 'Halqalı çiyələk-gilas buketi', price: 100, weight: 2400, emoji: '⭕', featured: false, style: 'kraft',
    description: 'Çiyələk günbəzində gilas halqası',
    composition: 'Çiyələk 2000\nGilas 300\nNaxış: halqa\nGipsofila' },
  { name: 'Zolaqlı səbət', price: 105, weight: 2600, emoji: '🧺', featured: false, style: 'basketPink',
    description: 'Səbətdə çiyələk və alça zolaqları',
    composition: 'Çiyələk 1800\nAlça (göy) 600\nNaxış: zolaq\nKahı' },
  { name: 'Şokoladlı çiyələk qutusu', price: 70, weight: 900, emoji: '🍫', featured: true, style: 'hatbox',
    description: 'Tünd, ağ və çəhrayı şokoladlı, səpməli çiyələklər, kahı yatağında',
    composition: 'Şokoladlı çiyələk 750\nÇiyələk 150\nKahı' },
  { name: 'Qırmızı qutuda çiyələk', price: 65, weight: 1500, emoji: '❤️', featured: false, style: 'hatbox',
    description: 'Qırmızı dairəvi qutuda iri çiyələklər',
    composition: 'Çiyələk 1500\nKahı' },
];

function catalog() {
  return {
    settings: { ...settings },
    fruits: FRUITS.map(([name, emoji, pricePerKg, step, minGrams, color, shape]) =>
      ({ id: uid(), name, emoji, image: '', pricePerKg, step, minGrams, maxGrams: 4000, color, shape, active: true })),
    packages: PACKAGES.map(([name, price, description, style]) => ({ id: uid(), name, price, description, style, image: '', active: true })),
    products: PRODUCTS.map((p) => ({ id: uid(), image: '', active: true, ...p })),
  };
}

module.exports = { catalog };
