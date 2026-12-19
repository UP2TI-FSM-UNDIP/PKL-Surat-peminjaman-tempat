# Parity e2e: `main` → Inertia

Sumber `main`: `git ls-tree -r e1092af -- booking-web/e2e` (41 deklarasi `test(...)`, 56 kasus setelah loop role diekspansi).
Kolom Inertia merujuk `booking-api/e2e`. Status: SETARA / LEBIH LEMAH / TIDAK ADA. Perbedaan yang hanya selector,
base path (`/peminjaman-ruang/` → `/`), atau cara login (token `localStorage` → cookie session) dihitung SETARA.

Ringkasan:

| Status | Sebelum | Sesudah |
| --- | --- | --- |
| SETARA | 37 | 41 |
| LEBIH LEMAH | 4 | 0 |
| TIDAK ADA | 0 | 0 |

BUG PARITY (`test.fixme`): tidak ada.

## Matriks

| Test `main` (`booking-web/e2e`) | Test Inertia (`booking-api/e2e`) | Status | Catatan |
| --- | --- | --- | --- |
| `access-matrix.spec.ts:7` `${role} ditolak dari halaman admin` (peminjam, dosen) | `access-matrix.spec.ts:18` | SETARA | Beda disengaja: role salah → 403 "Akses Ditolak", bukan redirect ke `/peminjam` (README `EnsureHasRole`). Cakupan lebih luas. |
| `access-matrix.spec.ts:17` `${role} hanya boleh manajemen ruang` (4 role) | `access-matrix.spec.ts:29`, `:51` | SETARA | Kebijakan ditolak (403) untuk approver dan spv-sumberdaya. |
| `access-matrix.spec.ts:26` `admin boleh kebijakan dan ruang` | `access-matrix.spec.ts:63` | SETARA | |
| `access-matrix.spec.ts:34` `user tanpa role diarahkan ke menunggu-role` | `access-matrix.spec.ts:79`, `roles.spec.ts:23` | SETARA | Beda disengaja: `/` → `/menunggu-role`; `/peminjam` → 403 (README `role.assigned`). |
| `admin-bookings.spec.ts:5` `admin melihat halaman peminjaman tanpa aksi hapus` | `admin-bookings.spec.ts:5` | SETARA | |
| `admin-manual-booking.spec.ts:5` `admin membuat manual booking yang langsung disetujui` | `admin-manual-booking.spec.ts:5` | SETARA | Inertia juga cek baris berstatus Approved. |
| `admin-policy.spec.ts:5` `admin mengubah tier dan melihat simulasi` | `admin-policy.spec.ts:6` | SETARA | Tanggal lewat `pickDate` (markup DatePicker). |
| `admin-rooms.spec.ts:5` `admin dapat mencari ruangan seed` | `admin-rooms.spec.ts:5` | SETARA | |
| `admin-rooms.spec.ts:34` `${role} dapat membuka manajemen ruang` (4 role) | `admin-rooms.spec.ts:41` | SETARA | |
| `admin-rooms.spec.ts:43` `peminjam ditolak dari manajemen ruang admin` | `admin-rooms.spec.ts:48` | SETARA | Beda disengaja: 403, bukan redirect `/peminjam`. |
| `admin-write.spec.ts:4` `admin menyimpan policy, melihat audit, dan menghitung ulang` | `admin-write.spec.ts:14` | SETARA | Restore lewat route web + cek flash. |
| `admin-write.spec.ts:43` `admin menambah ruang uji lalu membersihkannya via API` | `admin-write.spec.ts:48` | SETARA | Inertia menambah edit + hapus via UI. |
| `approval-branches.spec.ts:29` `Staff Akademik mengembalikan pengajuan untuk revisi` | `approval-branches.spec.ts:20` | SETARA | |
| `approval-branches.spec.ts:52` `Staff Akademik menolak pengajuan dengan catatan minimal` | `approval-branches.spec.ts:34` | SETARA | Inertia juga cek tombol disabled untuk catatan pendek. |
| `approval-branches.spec.ts:75` `approver di luar giliran tidak melihat tombol Tinjau` | `approval-branches.spec.ts:50` | SETARA | |
| `approval-branches.spec.ts:92` `Supervisor Akademik mengembalikan ... setelah Staff Akademik menyetujui` | `approval-branches.spec.ts:61` | SETARA | |
| `approval-branches.spec.ts:116` `Supervisor Akademik menolak ... setelah Staff Akademik menyetujui` | `approval-branches.spec.ts:76` | SETARA | |
| `approval-flow.spec.ts:6` `rantai Staff Akademik → Supervisor Akademik → Wakil Dekan 1 menyetujui pengajuan` | `approval-flow.spec.ts:8` | LEBIH LEMAH → SETARA | Dikuatkan: status "Disetujui" di baris daftar pengajuan, QR `^QR F104`. |
| `auth.spec.ts:5` `admin dev login membuka dashboard` | `auth.spec.ts:5` | SETARA | |
| `calendar.spec.ts:6` `kalender menampilkan warna, multi-slot, filter, dan copy tanggal` | `calendar.spec.ts:7` | SETARA | |
| `cancellation.spec.ts:6` `pembatalan reservasi mengubah status dan membatalkan booking` | `cancellation.spec.ts:8` | LEBIH LEMAH → SETARA | Dikuatkan: badge "Dibatalkan" di header (sibling `h1`), bukan teks mana saja. |
| `cursor.spec.ts:4` `tombol, trigger select, dan option memakai cursor pointer` | `cursor.spec.ts:4` | SETARA | |
| `cursor.spec.ts:26` `kalender pointer dan tombol disabled tetap not-allowed` | `cursor.spec.ts:22` | SETARA | Kelas hari lampau `fsm-day-past` (markup). |
| `dosen.spec.ts:6` `dosen menyelesaikan reservasi dan proposal dengan NIP 18 digit` | `dosen.spec.ts:6` | SETARA | |
| `motion.spec.ts:4` `logo FSM menjadi link beranda` | `motion.spec.ts:4` | SETARA | Base path `/`. |
| `motion.spec.ts:16` `segmented control menggeser indikator dan mengubah filter` | `motion.spec.ts:15` | SETARA | `expect.poll` menggantikan jeda tetap. |
| `motion.spec.ts:45` `checkbox menampilkan animasi check-pop` | `motion.spec.ts:34` | SETARA | |
| `motion.spec.ts:63` `landing menampilkan judul dan roll link` | `motion.spec.ts:49` | SETARA | |
| `peminjam.spec.ts:5` `peminjam melihat daftar pengajuan dan wizard reservasi` | `peminjam.spec.ts:5` | SETARA | |
| `profile.spec.ts:4` `melengkapi profil hanya NIM/NIP dengan nama terkunci dari SSO` | `profile.spec.ts:4` | LEBIH LEMAH → SETARA | Dikuatkan: placeholder "Nama lengkap" dan `/unit/i` tidak ada di dialog. |
| `proposal-flow.spec.ts:6` `mengisi proposal, validasi inline, lalu submit` | `proposal-flow.spec.ts:6` | SETARA | |
| `reservation-flow.spec.ts:11` `membuat satu ruang banyak tanggal lalu masuk step proposal` | `reservation-flow.spec.ts:12` | SETARA | |
| `reservation-flow.spec.ts:30` `menampilkan Buka Sekat hanya untuk ruang bersebelahan` | `reservation-flow.spec.ts:31` | SETARA | |
| `reservation-flow.spec.ts:45` `membuat satu tanggal banyak ruang sampai submit` | `reservation-flow.spec.ts:47` | SETARA | |
| `reservation-flow.spec.ts:87` `step 1 read-only dan proposal menolak non-PDF` | `reservation-flow.spec.ts:90` | SETARA | |
| `reservation-flow.spec.ts:119` `slot yang sudah dipesan ditolak dan tidak membuat booking kedua` | `reservation-flow.spec.ts:122` | LEBIH LEMAH → SETARA | Dikuatkan: tepat satu booking non-batal pada tanggal itu (prop `calendar`), setara cek `/api/room-bookings`. |
| `roles.spec.ts:16` `role ${role} mendarat di ${path}` (7 role) | `roles.spec.ts:16` | SETARA | |
| `roles.spec.ts:23` `user tanpa role diarahkan ke menunggu-role` | `roles.spec.ts:23` | SETARA | |
| `sidebar.spec.ts:5` `item sidebar aktif walau masuk lewat path berakhiran slash` | `sidebar.spec.ts:5` | SETARA | |
| `sidebar.spec.ts:22` `user yang sudah login diarahkan dari landing ke dashboard` | `sidebar.spec.ts:16` | SETARA | |
| `upload.spec.ts:9` `foto ruangan bisa dipilih dan dijatuhkan ke drop zone` | `upload.spec.ts:9` | SETARA | |

## Perbedaan perilaku disengaja

Bukan BUG PARITY karena terdokumentasi di `booking-api/README.md` (`role.assigned`, `EnsureHasRole`):

- Role yang tidak berhak membuka halaman ber-role mendapat 403 "Akses Ditolak". `main` me-redirect ke `/peminjam`.
- User tanpa role yang membuka `/peminjam` mendapat 403. `main` me-redirect ke `/menunggu-role`; `/` tetap mendarat di `/menunggu-role` di kedua versi.

## Test khusus Inertia (tanpa padanan `main`)

`access-matrix.spec.ts:71`, `admin-bookings.spec.ts:22`, `admin-rooms.spec.ts:22`, `admin-write.spec.ts:94`, `:120`,
`calendar.spec.ts:84`, `:115`, `cancellation.spec.ts:37`, `:70`, `date-picker.spec.ts:5`, `dev-login.spec.ts:5`, `:11`,
`dev-switcher.spec.ts:5`, `peminjam.spec.ts:31`, `proposal-flow.spec.ts:50`, `sidebar.spec.ts:28`, `:46`, `:67`,
`time-select.spec.ts:6`.
