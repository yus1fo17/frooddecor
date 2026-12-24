# Frood Decor — Meyvə buketləri saytı

## İşə salmaq
Kompüterdə [Node.js](https://nodejs.org) (18+) olmalıdır. Əlavə paket quraşdırmaq lazım deyil.

```bash
cd frooddecor
npm start
```

- Sayt: http://localhost:3000
- Admin panel: http://localhost:3000/admin — lokal işə salmada ilkin şifrə **admin123** (Parametrlər bölməsində dərhal dəyişin)

Başqa port və ya şifrə ilə: `PORT=8080 ADMIN_PASSWORD=gizli123 npm start`
(`ADMIN_PASSWORD` yalnız ilk işə salınmada, verilənlər bazası yaranarkən istifadə olunur.)

Serverdə (`NODE_ENV=production`, Docker-də belədir) yeni baza yaranarkən `ADMIN_PASSWORD` mütləqdir və `admin123` ola bilməz, əks halda server başlamır:
`ADMIN_PASSWORD=... docker compose up -d --build`. Bazası artıq olan server əvvəlki kimi başlayır.

## Qiymət necə hesablanır
Fərdi buket = Σ (meyvənin qramı ÷ 1000 × 1 kq qiyməti) + qablaşdırma + yığma xidməti.
Sifarişə bir dəfə çatdırılma haqqı əlavə olunur. Qiymət serverdə yenidən hesablanır — müştəri onu dəyişə bilməz.

## Admin paneldə
- **Sifarişlər** — yeni sifarişlər (hər 30 san avtomatik yoxlanılır), status, WhatsApp ilə əlaqə
- **Meyvələr və qiymətlər** — 1 kq qiyməti birbaşa cədvəldə dəyişilir; addım, min/maks qram, rəng, şəkil
- **Hazır buketlər** — məhsullar, şəkil, qiymət, "Populyar" nişanı
- **Qablaşdırma** — fərdi buket üçün qablaşdırma növləri və qiymətləri
- **Parametrlər** — xidmət/çatdırılma haqqı, minimum çəki, əlaqə məlumatları, şifrə

## Fayllar
- `server.js` — server və API
- `data/db.json` — bütün məlumatlar (ilk işə salınanda yaranır; ehtiyat nüsxəsini saxlayın)
- `public/` — sayt; `public/admin/` — admin panel; `public/uploads/` — yüklənən şəkillər
