# Checklist sinkron `main` → `feat/inertia` (fase 2)

Merge-base `c3ea608`, merge `3430633`. Fase 1 hanya membawa backend.
Semua perubahan `booking-web/**` dari `main` **tidak** ikut. File Inertia
yang terkena konflik atau auto-merge dikembalikan ke versi `feat/inertia`.
Merge berikutnya tidak akan membawa ulang perubahan itu, jadi port manual
lewat daftar ini.

Baca perubahan asli dengan:

```sh
git show <hash> -- booking-web/<path-sumber>
```

Path Inertia relatif terhadap `booking-api/resources/js/` (kecuali `e2e/`,
yang relatif terhadap `booking-api/`).

Area:

- **A**: persetujuan dan pembatalan SPV
- **B**: ruang, kalender, matriks
- **C**: form reservasi dan proposal
- **D**: e2e
- **U**: umum (UI lintas halaman, pengguna)

Status:

- **sudah**: sudah ada di `feat/inertia`
- **sebagian**: backend atau kontrak minimal sudah, UI belum
- **belum**: belum di-port

Sudah di fase 1:

- `4a1cd69`: backend dan route web
- `8ba7569`: kontrak form (`nama_organisasi`, hapus sifat kegiatan)

## 1. Commit `booking-web` di `main` (43)

| Hash | Perilaku | Sumber `booking-web/` | Target Inertia | Area | Status |
|---|---|---|---|
| 3b2296d | Animasi buka-tutup detail baris pengguna | `src/routes/admin/users/index.tsx` | `pages/admin/users/index.tsx`, `features/admin-users/UserTable.tsx` | U | sudah (7983384) |
| dfee568 | Ukuran font seragam di layar kecil (49 file) | banyak, lihat `git show --stat dfee568` | komponen padanan (`components/common/*`, `components/ui/*`, `features/*`, `pages/*`) | U | sudah (980ff2f mencakup semua 48 file padanan; dicek di area U: tidak ada `text-[Npx]` atau `text-xs sm:text-sm` tersisa di `resources/js`. Tidak ada file yang dilewati; port area lain dari `main` sudah berbasis rem) |
| 65b608d | Tabel pengguna adaptif tanpa scroll horizontal | `src/routes/admin/users/index.tsx` | `features/admin-users/UserTable.tsx` | U | sudah (bac6955, 07fcda9) |
| 1cb1d04 | Patch production: tombol CampusExplorer di TopBar dan landing, dialog, profil hanya `nim_nip` | `src/components/common/CampusExplorer.tsx`, `src/components/ui/dialog.tsx`, `src/layouts/TopBar.tsx`, `src/routes/index.tsx`, `src/components/Auth/ProfileCompletionModal.tsx`, `src/services/auth.service.ts` | `components/common/CampusExplorer.tsx` (baru), `components/ui/Dialog.tsx`, layout top bar, `pages/landing.tsx`, `components/Auth/ProfileCompletion*.tsx` | U | sudah (8544cb1 CampusExplorer lazy di TopBar tamu, `hideCloseButton`, teks landing; a174fb2 dialog profil hanya NIM/NIP, nama dan email dari SSO) |
| 32b97b8 | `CAMPUS_SIM_URL` tidak diekspor (lint react-refresh) | `src/components/common/CampusExplorer.tsx` | `components/common/CampusExplorer.tsx` | U | sudah (8544cb1) |
| a0092a9 | Palet warna status seragam | `src/index.css`, `src/components/DocumentStatusBadge.tsx`, `src/components/common/DocumentTimeline.tsx`, `src/features/bookings/{BookingCalendar,CalendarEventModal,DayBookingsModal,StatusBadge,calendarStatus(.test)}.ts(x)`, `src/routes/peminjam/index.tsx` | `resources/css/app.css`, file padanan di `components/`, `features/bookings/`, `pages/peminjam/index.tsx` | B | sudah (4818b9c; token kalender lama jadi alias palet terpadu) |
| 5300319 | Status "Diproses" di kalender | `src/features/bookings/{BookingCalendar.tsx,calendarStatus.ts,calendarStatus.test.ts}`, `src/types/calendar.ts` | `features/bookings/BookingCalendar.tsx`, `features/bookings/calendarStatus.ts`, `types/calendar.ts` | B | sudah (5b9d2f8) |
| 0df8a60 | Alur persetujuan Staff Akademik → Supervisor Akademik → Wadek 1 | `src/features/approvals/routes.ts`, `src/layouts/menu-config.ts`, `src/lib/{borrowerRoles,roleRoutes}.ts`, `src/routes/{staff-akademik,spv-akademik,wadek1}/*`, `src/types/auth.ts`, e2e | `config/navigation.php`, `Web/ApprovalController`, `lib/borrowerRoles.ts`, `types/auth.ts`, e2e | A | sudah (4a1cd69, edd8c79; e2e ff350ca) |
| 49819f4 | Halaman pembatalan peminjaman disetujui untuk SPV Sumberdaya | `src/routes/spv-sumberdaya/index.tsx`, `src/services/reservation.service.ts`, `src/layouts/menu-config.ts` | halaman baru `pages/spv-sumberdaya/index.tsx` (props `documents` dari `CancellationController@index`) | A | sudah (26c2763: `pages/spv-sumberdaya/index.tsx`) |
| c5dec68 | Tipe ruang LAPANGAN | `src/features/rooms/components/RoomEditWarnings.tsx`, `src/services/room.service.ts` | `features/rooms/RoomEditWarnings.tsx`, `types/room*.ts`, opsi tipe di `features/rooms/RoomForm.tsx` | B | sudah (1cf94b1) |
| 8bdc791 | Tampilan kalender per ruang | `src/features/bookings/BookingCalendar.tsx` | `features/bookings/BookingCalendar.tsx` (data dari props Inertia, bukan `bookingService`) | B | sudah (362673e; di main akhirnya diganti matriks ruang, bukan RoomPicker) |
| 62dbd91 | Breakpoint, padding kolom, seleksi teks tabel pengguna | `src/routes/admin/users/index.tsx` | `features/admin-users/UserTable.tsx` | U | sudah (breakpoint rem, padding, seleksi teks sudah ada; guard `matchMedia` dari 62dbd91 dan bagian tabel pengguna bf4ff86 di 7586bbe) |
| a38c5dc | Tampilkan nama file proposal yang sudah diunggah | `src/routes/peminjam/pinjam/$documentId/proposal.tsx`, `src/types/reservation.ts` | `pages/peminjam/pinjam/proposal.tsx`, `types/reservation.ts` | C | sudah (3d997e8) |
| 96d6c68 | Ringkasan digabung ke halaman proposal | `.../proposal.tsx`, `.../ringkasan.tsx` | `pages/peminjam/pinjam/proposal.tsx`, `pages/peminjam/pinjam/ringkasan.tsx` (+ route web) | C | sudah (0a81e5e; `/ringkasan` redirect ke `/proposal`) |
| bf4ff86 | Status kosong kalender ruang, guard `matchMedia` | `src/features/bookings/BookingCalendar.tsx`, `src/routes/admin/users/index.tsx`, `.../proposal.tsx` | `features/bookings/BookingCalendar.tsx`, `pages/peminjam/pinjam/proposal.tsx` | B | sudah (guard `matchMedia` di `UserTable.tsx`; label proposal lama "Proposal PDF tersimpan"; diverifikasi 2026-12-19) |
| ac24078 | Matriks ketersediaan ruang | `src/features/bookings/{RoomAvailabilityMatrix.tsx,roomAvailability.ts,roomAvailability.test.ts}`, `BookingCalendar.tsx` | `features/bookings/RoomAvailabilityMatrix.tsx` (baru), `features/bookings/roomAvailability.ts` (baru) | B | sudah (032b3ba prop `availability` optional + partial reload, 362673e komponen) |
| 01af214 | Seret dan lepas file proposal | `.../proposal.tsx` | `pages/peminjam/pinjam/proposal.tsx` (pakai `components/common/FileDropZone`) | C | sudah (9cf0595) |
| 7825977 | Alur ketersediaan ruang dan validasi file proposal | `RoomAvailabilityMatrix.tsx`, `roomAvailability(.test).ts`, `BookingCalendar.tsx`, `.../proposal.tsx` | idem | B, C | sudah (matriks 362673e; validasi file proposal 9cf0595) |
| 7493279 | Tinggi filter, kolom matriks bisa diubah lebarnya | `src/features/bookings/RoomAvailabilityMatrix.tsx` | `features/bookings/RoomAvailabilityMatrix.tsx` | B | sudah (362673e) |
| 0c1f561 | Lapisan, aksesibilitas, pegangan lebar kolom | idem | idem | B | sudah (362673e) |
| 33e28d5 | Tinggi trek timeline, lebar tabel ketersediaan | idem | idem | B | sudah (362673e) |
| e7a0d17 | Simpan reservasi diarahkan ke daftar pengajuan + toast | `src/routes/peminjam/pinjam/baru.tsx` | `Web/Peminjam/ReservationController@store` redirect + `pages/peminjam/pinjam/baru.tsx` | C | sudah (99802f7, 6813b82; flash `created` + toast aksi "Lengkapi proposal") |
| d01d78d | Validasi real-time form reservasi, teks ringkas | `src/features/bookings/{ReservationWizardForm,SlotEditor}.tsx` | `features/bookings/ReservationWizardForm.tsx`, `features/bookings/SlotEditor.tsx` | C | sudah (38466a1) |
| d6377f3 | Validasi real-time proposal, kartu kelengkapan dihapus | `.../proposal.tsx` | `pages/peminjam/pinjam/proposal.tsx` | C | sudah (ed38ab9) |
| 9129d78 | Simpan draf proposal tanpa validasi, PDF wajib; `lib/completeness` dihapus | `src/lib/completeness(.test).ts`, `.../proposal.tsx` | `lib/completeness.ts` (hapus), `pages/peminjam/pinjam/proposal.tsx`, `pages/peminjam/pinjam/ringkasan.tsx` | C | sudah (ed38ab9) |
| 33bf203 | Tunda error baris slot kosong, sinkron tanggal aturan | `ReservationWizardForm.tsx`, `SlotEditor.tsx` | idem | C | sudah (38466a1) |
| 6755aba | Bulatkan lebar resizer kolom matriks | `RoomAvailabilityMatrix.tsx` | idem | B | sudah (362673e) |
| 990c94a | Hapus teks petunjuk draf proposal; kunci tanggal tes slotRules | `src/lib/slotRules.test.ts`, `.../proposal.tsx` | `lib/slotRules.test.ts`, `pages/peminjam/pinjam/proposal.tsx` | C | sudah (ed38ab9; tes di 8ba7569) |
| a4d7bc2 | e2e alur reservasi, proposal, persetujuan | e2e | lihat bagian 3 | D | sudah (approval-flow memuat alur approver dan QR; diverifikasi 2026-12-19) |
| 9e3adc7 | e2e kalender, kursor, landing | e2e | lihat bagian 3 | D | sudah untuk `calendar`, `cursor`, `motion` (37a2ca1; judul landing "Peminjaman Ruang" menunggu port landing area U) |
| d006fac | e2e filter pengajuan, dialog profil, rute role | e2e | lihat bagian 3 | D | sudah (peminjam.spec filter + beranda approver, roles.spec rute per role; diverifikasi 2026-12-19) |
| 16666f7 | e2e form ruang admin, tanggal relatif | e2e | lihat bagian 3 | D | sudah (4c0b94c) |
| cca5946 | Teks slot kosong mengikuti mode | `ReservationWizardForm.tsx` | idem | C | sudah (38466a1) |
| 8c786c3 | Tombol Lengkapi sejajar badge status | `src/routes/peminjam/pinjam/index.tsx` | `pages/peminjam/pinjam/index.tsx` | C | sudah (fdc5f4a) |
| 4d69e5e | Kolom Hari kosong di matriks dihapus | `RoomAvailabilityMatrix.tsx`, `roomAvailability(.test).ts` | idem | B | sudah (362673e) |
| d888f14 | Garis kanan ganda kolom tanggal terakhir | `RoomAvailabilityMatrix.tsx` | idem | B | sudah (362673e) |
| 9e1a027 | Hapus field Sifat kegiatan | `ReservationDetail.tsx`, `proposalForm.types.ts`, `src/lib/proposalForm.ts`, `.../proposal.tsx`, `src/types/reservation.ts`, e2e | idem | C | sudah (8ba7569) |
| 0ddc0c8 | Field Nama organisasi | `ReservationWizardForm.tsx`, `reservationForm.types.ts`, `ReservationDetail.tsx`, `ReservationSummaryCard.tsx`, `src/types/reservation.ts`, e2e | idem | C | sudah (8ba7569) |
| f71fd80 | Panel keputusan di atas detail di layar sempit | `src/features/approvals/ApprovalDetailPage.tsx` | `pages/approval/show.tsx` | A | sudah (3700f2c) |
| 507739c | Ringkasan peminjaman di dialog pembatalan SPV | `src/routes/spv-sumberdaya/index.tsx` | `pages/spv-sumberdaya/index.tsx` / dialog batal | A | sudah, digantikan 52c0645 (di `main` dialog pindah ke detail; detail memuat ringkasan) |
| d392aaa | Batasi tinggi dialog pembatalan | idem | idem | A | sudah, digantikan 52c0645 (dialog daftar dihapus di `main`) |
| 52c0645 | Tombol Tinjau ke detail dengan aksi Batalkan untuk SPV | `src/features/approvals/{ApprovalDetailPage,CancelApprovedAction}.tsx`, `src/routes/spv-sumberdaya/*` | `pages/approval/show.tsx` + `pages/approval/CancelApprovedAction.tsx` (baru); POST `/spv-sumberdaya/{id}/cancel-approved` | A | sudah (e419fd1: `features/approvals/CancelApprovedAction.tsx`, bukan di `pages/`) |
| 6864784 | Sembunyikan Batalkan bila sudah dimulai; reset alasan saat dialog ditutup | `CancelApprovedAction.tsx`, `src/routes/spv-sumberdaya/$documentId.tsx` | idem | A | sudah (e419fd1: tombol mengikuti prop `cancellable`; alasan direset saat dialog ditutup) |

## 2. Perubahan route yang ditunda atau diubah bentuk

| Route `main` (bearer API) | Di `feat/inertia` | Sisa fase 2 |
|---|---|---|---|
| `GET /api/reservations/cancellable-approved` | `GET /spv-sumberdaya` (`CancellationController@index`, role `spv-sumberdaya`/`admin`) | sudah (26c2763) |
| `POST /api/reservations/{document}/cancel-approved` | `POST /spv-sumberdaya/{documentId}/cancel-approved` | sudah (e419fd1) |
| Halaman SPA `/spv-sumberdaya/$documentId` (detail) | `GET /spv-sumberdaya/{documentId}` → `approval/show` + prop `cancellable` | sudah (e419fd1) |
| Role pengelola ruang `/api/admin/rooms` | `/admin/rooms` web untuk `admin`, `staff-akademik`, `spv-akademik`, `wadek1`, `spv-sumberdaya` | — |
| Approver `/api/{staff-akademik,spv-akademik,wadek1}` | Route web `/{role}`, `/{role}/riwayat`, `/{role}/{id}` | — |
| `complete` booking admin-only | Sudah admin-only di web | — |
| `GET /api/rooms`, `GET /api/bookings/calendar` (matriks, kalender per ruang) | Prop optional `availability` (`availability_from`/`availability_to`, maks. 31 hari) di `/peminjam` dan `/admin` | — (032b3ba) |
| `PUT /api/profile` hanya `nim_nip` | Web `/profile` mengabaikan `name` | Sudah (a174fb2) |

## 3. File yang dikembalikan ke `feat/inertia` saat merge

Status merge: `UU` = konflik isi, `UA` = file baru di `main` yang dibuang,
`UD` = dihapus di `main`, `M` = auto-merge yang dibatalkan.

| Status | File Inertia | Sumber `booking-web/` | Commit |
|---|---|---|---|
| M | `types/reservation.ts` | `src/types/reservation.ts` | a38c5dc 9e1a027* 0ddc0c8* |
| UU | `pages/peminjam/pinjam/show.tsx` | `src/routes/peminjam/pinjam/$documentId/index.tsx` | dfee568 |
| UU | `pages/peminjam/pinjam/show.tsx` | `src/routes/peminjam/pinjam/$documentId/index.tsx` | dfee568 |
| UU | `pages/peminjam/pinjam/show.tsx` | `src/routes/peminjam/pinjam/$documentId/index.tsx` | dfee568 |
| UU | `pages/peminjam/pinjam/show.tsx` | `src/routes/peminjam/pinjam/$documentId/index.tsx` | dfee568 |
| UU | `pages/peminjam/pinjam/show.tsx` | `src/routes/peminjam/pinjam/$documentId/index.tsx` | dfee568 |
| UU | `pages/peminjam/pinjam/show.tsx` | `src/routes/peminjam/pinjam/$documentId/index.tsx` | dfee568 |
| UU | `pages/peminjam/pinjam/show.tsx` | `src/routes/peminjam/pinjam/$documentId/index.tsx` | dfee568 |
| UU | `pages/peminjam/pinjam/show.tsx` | `src/routes/peminjam/pinjam/$documentId/index.tsx` | dfee568 |
| UU | `pages/peminjam/pinjam/show.tsx` | `src/routes/peminjam/pinjam/$documentId/index.tsx` | dfee568 |
| M | `types/reservation.ts` | `src/types/reservation.ts` | a38c5dc 9e1a027* 0ddc0c8* |
| UU | `pages/peminjam/pinjam/show.tsx` | `src/routes/peminjam/pinjam/$documentId/index.tsx` | dfee568 |
| UA | `pages/approval/CancelApprovedAction.tsx` | `src/features/approvals/CancelApprovedAction.tsx` | 52c0645 6864784 |
| M | `types/reservation.ts` | `src/types/reservation.ts` | a38c5dc 9e1a027* 0ddc0c8* |
| M | `types/reservation.ts` | `src/types/reservation.ts` | a38c5dc 9e1a027* 0ddc0c8* |
| UU | `pages/peminjam/pinjam/show.tsx` | `src/routes/peminjam/pinjam/$documentId/index.tsx` | dfee568 |
| UU | `pages/peminjam/pinjam/show.tsx` | `src/routes/peminjam/pinjam/$documentId/index.tsx` | dfee568 |
| M | `types/reservation.ts` | `src/types/reservation.ts` | a38c5dc 9e1a027* 0ddc0c8* |
| M | `types/reservation.ts` | `src/types/reservation.ts` | a38c5dc 9e1a027* 0ddc0c8* |
| M | `types/reservation.ts` | `src/types/reservation.ts` | a38c5dc 9e1a027* 0ddc0c8* |
| UU | `pages/peminjam/pinjam/show.tsx` | `src/routes/peminjam/pinjam/$documentId/index.tsx` | dfee568 |
| UA | `pages/approval/CancelApprovedAction.tsx` | `src/features/approvals/CancelApprovedAction.tsx` | 52c0645 6864784 |
| M | `types/reservation.ts` | `src/types/reservation.ts` | a38c5dc 9e1a027* 0ddc0c8* |
| M | `types/reservation.ts` | `src/types/reservation.ts` | a38c5dc 9e1a027* 0ddc0c8* |
| UU | `pages/peminjam/pinjam/show.tsx` | `src/routes/peminjam/pinjam/$documentId/index.tsx` | dfee568 |
| UU | `pages/peminjam/pinjam/show.tsx` | `src/routes/peminjam/pinjam/$documentId/index.tsx` | dfee568 |
| M | `types/reservation.ts` | `src/types/reservation.ts` | a38c5dc 9e1a027* 0ddc0c8* |
| M | `types/reservation.ts` | `src/types/reservation.ts` | a38c5dc 9e1a027* 0ddc0c8* |
| UA | `pages/approval/CancelApprovedAction.tsx` | `src/features/approvals/CancelApprovedAction.tsx` | 52c0645 6864784 |
| UA | `pages/approval/CancelApprovedAction.tsx` | `src/features/approvals/CancelApprovedAction.tsx` | 52c0645 6864784 |
| M | `types/reservation.ts` | `src/types/reservation.ts` | a38c5dc 9e1a027* 0ddc0c8* |
| UU | `pages/peminjam/pinjam/show.tsx` | `src/routes/peminjam/pinjam/$documentId/index.tsx` | dfee568 |
| M | `types/reservation.ts` | `src/types/reservation.ts` | a38c5dc 9e1a027* 0ddc0c8* |
| UD | `lib/completeness.test.ts` | `src/lib/completeness.test.ts` | 9129d78 |
| UD | `lib/completeness.test.ts` | `src/lib/completeness.test.ts` | 9129d78 |
| M | `types/reservation.ts` | `src/types/reservation.ts` | a38c5dc 9e1a027* 0ddc0c8* |
| M | `types/reservation.ts` | `src/types/reservation.ts` | a38c5dc 9e1a027* 0ddc0c8* |
| UA | `pages/approval/CancelApprovedAction.tsx` | `src/features/approvals/CancelApprovedAction.tsx` | 52c0645 6864784 |
| UU | `pages/peminjam/pinjam/show.tsx` | `src/routes/peminjam/pinjam/$documentId/index.tsx` | dfee568 |
| UU | `pages/peminjam/pinjam/show.tsx` | `src/routes/peminjam/pinjam/$documentId/index.tsx` | dfee568 |
| UU | `pages/peminjam/pinjam/show.tsx` | `src/routes/peminjam/pinjam/$documentId/index.tsx` | dfee568 |
| UU | `pages/peminjam/pinjam/show.tsx` | `src/routes/peminjam/pinjam/$documentId/index.tsx` | dfee568 |
| M | `types/reservation.ts` | `src/types/reservation.ts` | a38c5dc 9e1a027* 0ddc0c8* |
| M | `types/reservation.ts` | `src/types/reservation.ts` | a38c5dc 9e1a027* 0ddc0c8* |
| M | `types/reservation.ts` | `src/types/reservation.ts` | a38c5dc 9e1a027* 0ddc0c8* |

`*` = sudah di-port di 8ba7569 (hanya bagian kontrak form).

File `booking-web` lain yang tidak punya padanan otomatis (rename tidak
terdeteksi) tetap perlu dicek lewat bagian 1, misalnya
`src/features/approvals/ApprovalDetailPage.tsx` → `pages/approval/show.tsx`,
`src/routes/spv-sumberdaya/index.tsx` → halaman baru, `src/layouts/TopBar.tsx`
→ layout Inertia, dan `src/routes/peminjam/pinjam/baru.tsx` →
`pages/peminjam/pinjam/baru.tsx`.

## 4. E2E (19 file berubah di `main`) — area D

| Spec `main` (`booking-web/e2e/`) | Spec Inertia (`booking-api/e2e/`) | Commit | Status |
|---|---|---|---|
| `access-matrix.spec.ts` | `access-matrix.spec.ts` | 0df8a60 | sudah (ff350ca) |
| `admin-manual-booking.spec.ts` | `admin-manual-booking.spec.ts` | 0ddc0c8 | sudah (8ba7569) |
| `admin-policy.spec.ts` | `admin-policy.spec.ts` | 16666f7 | sudah (4c0b94c) |
| `admin-rooms.spec.ts` | `admin-rooms.spec.ts` | 0df8a60 | sudah (ff350ca) |
| `admin-write.spec.ts` | `admin-write.spec.ts` | 16666f7 | sudah (4c0b94c) |
| `approval-branches.spec.ts` | `approval-branches.spec.ts` | 0df8a60 | sudah (ff350ca) |
| `approval-flow.spec.ts` | `approval-flow.spec.ts` | 0df8a60 a38c5dc 96d6c68 a4d7bc2 9e1a027 0ddc0c8 | sudah: ringkasan proposal, toast, alur approver dan QR (diverifikasi 2026-12-19) |
| `calendar.spec.ts` | `calendar.spec.ts` | 9e3adc7 | sudah (37a2ca1, + e2e matriks) |
| `cancellation.spec.ts` | `cancellation.spec.ts` | a4d7bc2 0ddc0c8 | sudah; tes pembatalan SPV (fd379ed), toast simpan reservasi (area C) |
| `cursor.spec.ts` | `cursor.spec.ts` | 9e3adc7 | sudah (Inertia sudah setara; tidak diubah) |
| `dosen.spec.ts` | `dosen.spec.ts` | a38c5dc 96d6c68 a4d7bc2 9e1a027 0ddc0c8 | sudah (area C) |
| `helpers/auth.ts` | `helpers/auth.ts` | 0df8a60 | sudah: role dev baru (8ba7569) |
| `helpers/reservation.ts` | `helpers/reservation.ts` | a4d7bc2 9e1a027 0ddc0c8 | sudah untuk kontrak form (8ba7569) |
| `motion.spec.ts` | `motion.spec.ts` | 9e3adc7 | sudah (37a2ca1; judul landing menunggu area U) |
| `peminjam.spec.ts` | `peminjam.spec.ts` | d006fac | sudah: `:5` sesuai d006fac (area U), `:31` login `wadek1` (ff350ca) |
| `profile.spec.ts` | `profile.spec.ts` | d006fac | sudah (a174fb2, e6256cb) |
| `proposal-flow.spec.ts` | `proposal-flow.spec.ts` | a38c5dc 96d6c68 a4d7bc2 9e1a027 0ddc0c8 | sudah (area C) |
| `reservation-flow.spec.ts` | `reservation-flow.spec.ts` | a38c5dc 96d6c68 a4d7bc2 9e1a027 0ddc0c8 | sudah (area C); cek booking kedua tetap lewat props Inertia, bukan API |
| `roles.spec.ts` | `roles.spec.ts` | 0df8a60 d006fac | sudah: role baru (ff350ca) dan rute role d006fac (diverifikasi 2026-12-19) |

Juga `e2e/dev-switcher.spec.ts` (khusus Inertia): sudah pindah ke `wadek1` (ff350ca).

Hasil e2e penuh setelah 8ba7569: lihat bagian 5.

## 5. Hasil verifikasi fase 1

Hasil setelah 8ba7569, dijalankan 2026-12-19:

- `php artisan test`: 287 lulus (2265 assertion).
- `npm run build` (tsc + vite): lulus.
- `npm test` (vitest): 55/55 lulus.
- `npm run lint`: bersih.
- E2E terkait form: 10/10 lulus. Spec yang dijalankan: `reservation-flow`,
  `proposal-flow`, `admin-manual-booking`, `dosen`, `approval-flow`,
  `cancellation`.
- E2E penuh (`npx playwright test`): **47 lulus, 18 gagal**.
  - 17 gagal karena memakai role atau akun lama yang sudah tidak di-seed
    (`wadek2`, `manajer-tata-usaha`, `spv-sumberdaya` sebagai approver):
    - `access-matrix` ×6
    - `admin-rooms` ×2
    - `approval-branches` ×5
    - `dev-switcher` ×1
    - `peminjam.spec.ts:31` ×1
    - `roles` ×2
  - 1 flaky: `dev-login.spec.ts:11` timeout di run penuh, tetapi lulus saat
    dijalankan sendiri (2/2).
    Akar masalah (area U, e6256cb): kalender dashboard me-reload props
    dengan `?from=&to=` rentang grid FullCalendar (mis. 2026-11-29..2027-01-09)
    karena berbeda dari rentang default server (bulan berjalan), sehingga
    `waitForURL(/\/admin$/)` balapan dengan perubahan URL. Regex kini menerima
    query. Catatan area B: setiap buka dashboard memicu satu partial reload
    tambahan karena rentang default server tidak sama dengan grid.

  Perbaiki semuanya di fase 2 (area D) bersama port UI area A.

## Sinkron 2026-12-19 (merge `main` 851612b)

| Commit | Isi | Status di `feat/inertia` |
|---|---|---|
| 127a5ba | spv-sumberdaya hanya melihat booking dokumen APPROVED | sudah (`RoomBookingPolicy`, ff4031d); tes di-port ke route web |
| eda5a0a, f829a8d | proxy staging di `booking-web/vite.config.ts` | tidak berlaku: SPA dihapus; dipakai `main` di server selama cutover belum |
| 6777c9e | update symfony/guzzle (advisory) | sudah (4f41e88) |
