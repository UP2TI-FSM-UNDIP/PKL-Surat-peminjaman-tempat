# Deployment Peminjaman Ruang

## 1. Topologi

- Produksi (sejak 2026-12-19 Inertia): `/home/pinjam/peminjaman-ruang-production/current`.
  Gateway meneruskan `/peminjaman-ruang/*` ke port 20081 tanpa membuang prefix, dan
  `/peminjaman-ruang-api/*` ke 20082 dengan prefix dibuang. Keduanya tidak bisa diubah.
  - 20081: `proxy-production` (`booking-api/scripts/prefix-proxy.mjs`) membuang prefix,
    mengirim `X-Forwarded-Prefix`, lalu meneruskan `/peminjaman-ruang/staging` ke 20084 dan
    sisanya ke 20082.
  - 20082: `backend-production` (`php -S`, `PHP_CLI_SERVER_WORKERS=4`). Port ini juga melayani
    callback SSO terdaftar `/peminjaman-ruang-api/auth/sso`; setelah tukar kode, redirect ke
    `APP_URL` (`/peminjaman-ruang`).
  - Env `shared/.env.inertia` (APP_URL/ASSET_URL `/peminjaman-ruang`, `SESSION_PATH=/peminjaman-ruang`,
    `SESSION_LIFETIME=480`). `shared/.env` tetap milik release SPA lama untuk rollback.
  - Proses dari `shared/ecosystem.inertia.config.cjs`; SPA lama dari `shared/ecosystem.production.config.cjs`.
  - Pindah atau rollback: `shared/switch-release.sh inertia <release>` atau
    `shared/switch-release.sh spa 2026-12-16-e1092af`. Skrip menghapus keempat proses, mengganti
    `current`, start ecosystem yang sesuai, `pm2 save`, lalu mencetak status URL publik.
    Skema DB sama di kedua release, jadi rollback tidak perlu restore DB.
- Staging baru: `/home/pinjam/peminjaman-ruang-staging/current`, port 20084. Satu proses
  Laravel melayani halaman web, endpoint JSON yang tersisa, dan aset hasil build. Frontend Inertia dibangun ke
  `booking-api/public/build`; Vite hanya dipakai saat pengembangan, bukan di server.
- Gateway: `apps-fsm.undip.ac.id` (10.169.0.58) → VM 10.137.58.142.
- Database: PostgreSQL 16; staging memakai `peminjaman_ruang_staging`.

## 2. Prasyarat

- PHP 8.3.6, ekstensi `pdo_pgsql`, `pdo_sqlite`, `mbstring`, `gd`, `zip`, dan `intl` bila diminta `composer check-platform-reqs`.
- Composer user-local di `~/bin/composer.phar`.
- Node 24 untuk build frontend.
- SSO client staging dan aturan proxy gateway.

## 3. Environment matrix

| Variabel | Staging | Produksi |
|---|---|---|
| `APP_ENV` | `staging` | `production` |
| `APP_DEBUG` | `false` | `false` |
| `APP_URL` | `https://apps-fsm.undip.ac.id/peminjaman-ruang-staging` | `https://apps-fsm.undip.ac.id/peminjaman-ruang` |
| `ASSET_URL` | `https://apps-fsm.undip.ac.id/peminjaman-ruang-staging` | `https://apps-fsm.undip.ac.id/peminjaman-ruang` |
| `FRONTEND_URL` | `https://apps-fsm.undip.ac.id` | `https://apps-fsm.undip.ac.id` |
| `FRONTEND_APP_URL` | `https://apps-fsm.undip.ac.id/peminjaman-ruang-staging` | `https://apps-fsm.undip.ac.id/peminjaman-ruang` |
| `DB_CONNECTION` | `pgsql` | `pgsql` |
| `DB_DATABASE` | `peminjaman_ruang_staging` | `peminjaman_ruang_production` |
| `FILESYSTEM_DISK` | `local` | `s3`/`local` sesuai keputusan |
| `PRIVATE_FILESYSTEM_DRIVER` | `local` | `s3`/`local` sesuai keputusan |
| `SESSION_COOKIE` | `peminjaman_ruang_staging_session` | `peminjaman_ruang_session` |
| `SESSION_PATH` | `/peminjaman-ruang-staging` | `/peminjaman-ruang` |
| `SESSION_LIFETIME` | `480` | `480` |
| `AUTH_LOCAL_LOGIN` | `off` | `off` |
| `AUTH_DEV_LOGIN` | `false` | `false` |
| `LOG_LEVEL` | `warning` | `warning` |
| `LOG_STACK` | `single` | `single` |

Gunakan `booking-api/.env.staging.example` sebagai titik awal staging. Jangan menyalin `booking-api/.env.example` ke staging karena file itu memakai disk `s3` dan nilai pengembangan lokal. Set `LOG_LEVEL=warning` dan `LOG_STACK=single` agar log staging tidak menyimpan payload SSO berisi data pribadi. `SESSION_LIFETIME` adalah menit idle sebelum session berakhir; 480 menit menyamai masa token 8 jam di `main`.

## 4. Release layout

```text
/home/pinjam/peminjaman-ruang-staging/
├── releases/<sha>/
├── shared/.env
├── shared/storage/
├── shared/ecosystem.staging.config.cjs
└── current -> releases/<sha>/
```

## 5. Gateway

```apache
ProxyPreserveHost On
RequestHeader set X-Forwarded-Proto "https"
ProxyPass        /peminjaman-ruang-staging/     http://10.137.58.142:20084/
ProxyPassReverse /peminjaman-ruang-staging/     http://10.137.58.142:20084/
RedirectMatch 301 ^/peminjaman-ruang-staging$     /peminjaman-ruang-staging/
```

Satu prefix cukup: halaman, API, dan aset build semuanya dilayani proses Laravel di
port 20084. Prefix dibuang sebelum diteruskan karena route Laravel berada di root;
`APP_URL`/`ASSET_URL` yang memuat prefix membuat URL absolut dan aset tetap benar.
Prefix `-api` dari topologi SPA lama tidak dipakai lagi.

## 6. Storage

```bash
mkdir -p shared/storage/app/private shared/storage/logs \
  shared/storage/framework/cache shared/storage/framework/sessions \
  shared/storage/framework/views
rm -rf /home/pinjam/peminjaman-ruang-staging/releases/<sha>/booking-api/storage
ln -s /home/pinjam/peminjaman-ruang-staging/shared/storage \
  /home/pinjam/peminjaman-ruang-staging/releases/<sha>/booking-api/storage
ln -sfn /home/pinjam/peminjaman-ruang-staging/shared/.env \
  /home/pinjam/peminjaman-ruang-staging/releases/<sha>/booking-api/.env
# Hanya bila memakai public disk lokal:
php artisan storage:link
```

Gunakan path absolut. `booking-api/storage` sudah ada sebagai direktori nyata dari repo,
jadi direktori itu harus dihapus sebelum symlink dibuat. Symlink relatif akan menunjuk
ke dalam release, bukan ke `shared/storage`.

## 7. SSO

- Daftarkan client staging dengan callback
  `https://apps-fsm.undip.ac.id/peminjaman-ruang-staging/auth/sso`.
- Isi `SSO_CLIENT_ID`, `SSO_CLIENT_SECRET`, dan `SSO_REDIRECT_URI` di `shared/.env`.
- `SSO_REDIRECT_URI` harus memakai URL aplikasi staging (`FRONTEND_APP_URL`), bukan `localhost`.
- Untuk uji staging, client production boleh dipakai dengan `SSO_REDIRECT_URI` staging.
- Jika portal SSO menolak redirect staging, ajukan client staging; jangan mengubah client production.
- Alur login memakai kode sekali pakai, bukan token di URL: browser diarahkan ke portal SSO
  dengan `client_id` + `redirect_uri`; SSO Engine memanggil `GET /auth/sso` dengan header
  `Authorization` dan backend membalas `{"callback_url":"/redirect?code=…"}` (kode berlaku
  2 menit); SSO Engine menggabungkannya dengan callback terdaftar, sehingga browser mendarat di
  `GET /auth/sso/redirect?code=…` (atau `/redirect?code=…`), yang menukar kode menjadi session lalu mengarahkan ke home
  sesuai role. Kode yang hilang, kedaluwarsa, atau sudah dipakai diarahkan ke landing
  dengan flash error, dan session yang sudah ada tidak dihapus.

## 8. Deploy pertama

1. Buat database dan user.
2. Upload release.
3. `composer install --no-dev --optimize-autoloader`.
4. Salin `.env.staging.example` menjadi `shared/.env`; isi secret. Buat `shared/storage` dan symlink
   `storage` serta `.env` di release sesuai §6 sebelum langkah berikutnya.
5. `php artisan key:generate`.
6. `php artisan app:verify-environment`.
7. `php artisan migrate --force`.
8. `php artisan db:seed --class=ProductionSeeder --force`.
   Setelah role baru (Staff Akademik, Supervisor Akademik, Wakil Dekan 1) memiliki
   pengguna, alihkan dokumen IN_PROGRESS ke tahap 1 alur baru:
   `php artisan workflow:reroute-in-progress --dry-run` lalu jalankan tanpa `--dry-run`.
   Perintah ini idempoten dan mencatat log `UPDATED` pada tiap dokumen yang dialihkan.
9. `npm ci && npm run build`      # di booking-api, menghasilkan public/build
   `npm run budget` opsional di server untuk memeriksa ukuran bundle; gate utamanya di CI.
10. `php artisan config:cache && php artisan route:cache && php artisan view:cache`.
11. Arahkan `current` ke release.
12. Jalankan proses dari satu definisi
    `shared/ecosystem.staging.config.cjs` (lihat §4):

    ```bash
    pm2 delete backend-staging scheduler-staging 2>/dev/null || true
    pm2 start /home/pinjam/peminjaman-ruang-staging/shared/ecosystem.staging.config.cjs
    pm2 save
    systemctl is-enabled pm2-pinjam
    ```

    `pm2 startup` tidak perlu diulang bila `pm2-pinjam.service` sudah enabled.

    Ecosystem hanya menjalankan Laravel (`artisan serve` di port 20084) dan
    `schedule:work`. Tidak ada proses `frontend-staging`: aset sudah statis di
    `public/build` dan dilayani Laravel sendiri.

    Limit upload PHP CLI bawaan (`upload_max_filesize=2M`, `post_max_size=8M`) lebih kecil
    dari batas proposal 20 MB, dan `artisan serve` membuang env `PHP_INI_SCAN_DIR`. Karena itu
    backend production dijalankan dengan `php -S` langsung:

    ```js
    { name: "backend-production", cwd: `${base}/booking-api/public`,
      script: "../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php",
      interpreter: "php", interpreter_args: "-d upload_max_filesize=20M -d post_max_size=25M -S 0.0.0.0:20082",
      max_memory_restart: "512M", env: { APP_ENV: "production" } },
    ```

13. Tambahkan `ProxyPass` gateway.
14. Jalankan smoke test.

`npm run build` membaca `ASSET_URL` dari `booking-api/.env` (symlink `shared/.env`) untuk
menurunkan base aset, jadi build harus dijalankan setelah symlink `.env` ada. `npm ci`
memasang devDependency (Vite dan `tsc`) yang hanya dibutuhkan saat build. Base yang benar
terlihat dari manifest: URL aset berawalan
`https://apps-fsm.undip.ac.id/peminjaman-ruang-staging/build/`.

## 9. Deploy update

- Buat release baru, install dependency (`composer install` dan `npm ci && npm run build`
  di `booking-api`), migrate, cache, arahkan symlink `current`, lalu jalankan ulang
  proses dari ecosystem (bukan `pm2 restart <file.cjs>`; PM2 6 menganggap argumen itu
  nama proses):

  ```bash
  pm2 delete backend-staging scheduler-staging 2>/dev/null || true
  pm2 start /home/pinjam/peminjaman-ruang-staging/shared/ecosystem.staging.config.cjs
  pm2 save
  ```

- Simpan maksimal tiga release.

## 10. Backup dan rollback

```bash
pg_dump -Fc peminjaman_ruang_staging > staging-$(date +%F).dump
tar -czf storage-staging-$(date +%F).tgz -C shared/storage .
# rollback
ln -sfn /home/pinjam/peminjaman-ruang-staging/releases/<release-sebelumnya> current
pm2 delete backend-staging scheduler-staging 2>/dev/null || true
pm2 start /home/pinjam/peminjaman-ruang-staging/shared/ecosystem.staging.config.cjs
pm2 save
pg_restore -d peminjaman_ruang_staging staging-YYYY-MM-DD.dump
```

Uji rollback sekali sebelum UAT.

## 11. Scheduler dan monitoring

- `scheduler-staging` menjalankan `php artisan schedule:work`.
- Cek `schedule:list`, log harian, serta expiry dan completion yang berjalan tiap menit.
- Pantau `/up`, `laravel.log` level ERROR/CRITICAL, respons 5xx, dan kegagalan upload.

## 12. Smoke test

- `GET /up` → 200.
- `GET /api/user` → 404 (API halaman sudah dihapus).
- Halaman terproteksi tanpa session (mis. `/admin`) → 302 ke landing.
- Web root dan deep link → 200.
- SSO redirect memakai host staging.
- Aset hasil build (`/build/assets/...`, sesuai manifest) → 200 lewat gateway.
- `qr_url` dan `receipt_url` memakai prefix
  `https://apps-fsm.undip.ac.id/peminjaman-ruang-staging/`.
