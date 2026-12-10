// GitHub Pages üçün statik məlumat faylı: data/db.json → public/data.json
// İstifadə: npm run export   (admin paneldə qiymətləri dəyişdikdən sonra işlədin və push edin)
const fs = require('node:fs');
const path = require('node:path');
const { catalog } = require('../catalog');
const dbFile = path.join(__dirname, '..', 'data', 'db.json');
const db = fs.existsSync(dbFile) ? JSON.parse(fs.readFileSync(dbFile, 'utf8')) : catalog();
const out = {
  settings: db.settings,
  fruits: db.fruits.filter((x) => x.active),
  packages: db.packages.filter((x) => x.active),
  products: db.products.filter((x) => x.active),
};
fs.writeFileSync(path.join(__dirname, '..', 'public', 'data.json'), JSON.stringify(out, null, 1));
console.log(`public/data.json: ${out.fruits.length} meyvə, ${out.packages.length} qab, ${out.products.length} məhsul`);
