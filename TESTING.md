# Testing

## Backend

```bash
cd booking-api
php artisan test
```

Test memakai SQLite `:memory:` dari `phpunit.xml` agar cepat. Untuk memeriksa kompatibilitas PostgreSQL 16, jalankan suite yang sama dengan environment PostgreSQL:

```bash
DB_CONNECTION=pgsql DB_HOST=127.0.0.1 DB_PORT=5432 \
DB_DATABASE=booking_test DB_USERNAME=postgres DB_PASSWORD=postgres \
php artisan test
```

## Frontend unit, lint, build, dan budget

```bash
cd booking-api
npm test
npm run lint
npm run build
npm run budget
```

`npm run budget` membaca `public/build/manifest.json`, jadi jalankan setelah `npm run build`. Skrip
mengukur JS awal setiap halaman Inertia (entry ditambah impor statis, gzip, dalam KiB) dan
membandingkannya dengan batas di `booking-api/scripts/bundle-budget.json`. Batas itu adalah ukuran
terukur saat gate dibuat (commit `9fd50c8`) ditambah 5%. Gate gagal bila halaman melewati batasnya, halaman baru belum
punya batas, atau batas merujuk halaman yang sudah tidak ada. Dua dashboard kalender
(`peminjam/index`, `admin/index`) dicetak tetapi tidak di-gate.

Target awal 200 KiB tidak tercapai untuk halaman role. Shell yang dimuat setiap halaman role
(React, Inertia, TopBar, sidebar, Button) sudah sekitar 194 KiB. Menaikkan batas hanya boleh
dengan alasan yang jelas di pesan commit.

## E2E

```bash
cd booking-api
npm run test:e2e
```

Playwright menjalankan Chromium dengan satu worker. Server Laravel dinyalakan di
`127.0.0.1:18100` dengan build Vite produksi dan database `booking-api/database/e2e-inertia.sqlite`
(`migrate:fresh --seed` setiap run). Semua env server diatur `playwright.config.ts`, termasuk
`DB_URL` kosong, sehingga database lokal di `.env` tidak disentuh. Login memakai dev login
(`AUTH_DEV_LOGIN=true`, `AUTH_DEV_LOGIN_RATE=1000`).

Port 18100 harus bebas dan tidak boleh ada `php artisan serve` sisa run sebelumnya
(`reuseExistingServer: false`). Laporan HTML: `npm run test:e2e:report`.

## Audit

```bash
(cd booking-api && composer audit --locked --no-dev)
(cd booking-api && npm audit --omit=dev)
```

## UAT

- Skenario dan hasil UAT disimpan di `docs/uat/inertia/` di mesin pengelola. Folder `docs/` di-ignore git, jadi bukti UAT tidak ikut repo.
- Simpan bukti: screenshot, ID request, potongan log, status sebelum/sesudah.
- Sign-off FSM disimpan bersama hasil UAT.
