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
|---|---|---|---|---|---|
| 3b2296d | Animasi buka-tutup detail baris pengguna | `src/routes/admin/users/index.tsx` | `pages/admin/users/index.tsx`, `features/admin-users/UserTable.tsx` | U | sudah (7983384) |
| dfee568 | Ukuran font seragam di layar kecil (49 file) | banyak, lihat `git show --stat dfee568` | komponen padanan (`components/common/*`, `components/ui/*`, `features/*`, `pages/*`) | U | sudah (980ff2f mencakup semua 48 file padanan; dicek di area U: tidak ada `text-[Npx]` atau `text-xs sm:text-sm` tersisa di `resources/js`. Tidak ada file yang dilewati; port area lain dari `main` sudah berbasis rem) |
| 65b608d | Tabel pengguna adaptif tanpa scroll horizontal | `src/routes/admin/users/index.tsx` | `features/admin-users/UserTable.tsx` | U | sudah (bac6955, 07fcda9) |
| 1cb1d04 | Patch production: tombol CampusExplorer di TopBar dan landing, dialog, profil hanya `nim_nip` | `src/components/common/CampusExplorer.tsx`, `src/components/ui/dialog.tsx`, `src/layouts/TopBar.tsx`, `src/routes/index.tsx`, `src/components/Auth/ProfileCompletionModal.tsx`, `src/services/auth.service.ts` | `components/common/CampusExplorer.tsx` (baru), `components/ui/Dialog.tsx`, layout top bar, `pages/landing.tsx`, `components/Auth/ProfileCompletion*.tsx` | U | sudah (8544cb1 CampusExplorer lazy di TopBar tamu, `hideCloseButton`, teks landing; a174fb2 dialog profil hanya NIM/NIP, nama dan email dari SSO) |
| 32b97b8 | `CAMPUS_SIM_URL` tidak diekspor (lint react-refresh) | `src/components/common/CampusExplorer.tsx` | `components/common/CampusExplorer.tsx` | U | sudah (8544cb1) |
| a0092a9 | Palet warna status seragam | `src/index.css`, `src/components/DocumentStatusBadge.tsx`, `src/components/common/DocumentTimeline.tsx`, `src/features/bookings/{BookingCalendar,CalendarEventModal,DayBookingsModal,StatusBadge,calendarStatus(.test)}.ts(x)`, `src/routes/peminjam/index.tsx` | `resources/css/app.css`, file padanan di `components/`, `features/bookings/`, `pages/peminjam/index.tsx` | B | belum |
| 5300319 | Status "Diproses" di kalender | `src/features/bookings/{BookingCalendar.tsx,calendarStatus.ts,calendarStatus.test.ts}`, `src/types/calendar.ts` | `features/bookings/BookingCalendar.tsx`, `features/bookings/calendarStatus.ts`, `types/calendar.ts` | B | sebagian (backend mengirim status; UI belum) |
| 0df8a60 | Alur persetujuan Staff Akademik → Supervisor Akademik → Wadek 1 | `src/features/approvals/routes.ts`, `src/layouts/menu-config.ts`, `src/lib/{borrowerRoles,roleRoutes}.ts`, `src/routes/{staff-akademik,spv-akademik,wadek1}/*`, `src/types/auth.ts`, e2e | `config/navigation.php`, `Web/ApprovalController`, `lib/borrowerRoles.ts`, `types/auth.ts`, e2e | A | sebagian (route, menu, dan RoleHome di 4a1cd69; `lib/borrowerRoles.ts` dan `types/auth.ts` belum) |
| 49819f4 | Halaman pembatalan peminjaman disetujui untuk SPV Sumberdaya | `src/routes/spv-sumberdaya/index.tsx`, `src/services/reservation.service.ts`, `src/layouts/menu-config.ts` | halaman baru `pages/spv-sumberdaya/index.tsx` (props `documents` dari `CancellationController@index`) | A | sebagian (route web `/spv-sumberdaya` merender `approval/queue` generik) |
| c5dec68 | Tipe ruang LAPANGAN | `src/features/rooms/components/RoomEditWarnings.tsx`, `src/services/room.service.ts` | `features/rooms/RoomEditWarnings.tsx`, `types/room*.ts`, opsi tipe di `features/rooms/RoomForm.tsx` | B | belum (backend menerima LAPANGAN) |
| 8bdc791 | Tampilan kalender per ruang | `src/features/bookings/BookingCalendar.tsx` | `features/bookings/BookingCalendar.tsx` (data dari props Inertia, bukan `bookingService`) | B | belum |
| 62dbd91 | Breakpoint, padding kolom, seleksi teks tabel pengguna | `src/routes/admin/users/index.tsx` | `features/admin-users/UserTable.tsx` | U | sudah (breakpoint rem, padding, seleksi teks sudah ada; guard `matchMedia` dari 62dbd91 dan bagian tabel pengguna bf4ff86 di 7586bbe) |
| a38c5dc | Tampilkan nama file proposal yang sudah diunggah | `src/routes/peminjam/pinjam/$documentId/proposal.tsx`, `src/types/reservation.ts` | `pages/peminjam/pinjam/proposal.tsx`, `types/reservation.ts` | C | belum |
| 96d6c68 | Ringkasan digabung ke halaman proposal | `.../proposal.tsx`, `.../ringkasan.tsx` | `pages/peminjam/pinjam/proposal.tsx`, `pages/peminjam/pinjam/ringkasan.tsx` (+ route web) | C | belum |
| bf4ff86 | Status kosong kalender ruang, guard `matchMedia` | `src/features/bookings/BookingCalendar.tsx`, `src/routes/admin/users/index.tsx`, `.../proposal.tsx` | `features/bookings/BookingCalendar.tsx`, `pages/peminjam/pinjam/proposal.tsx` | B | belum |
| ac24078 | Matriks ketersediaan ruang | `src/features/bookings/{RoomAvailabilityMatrix.tsx,roomAvailability.ts,roomAvailability.test.ts}`, `BookingCalendar.tsx` | `features/bookings/RoomAvailabilityMatrix.tsx` (baru), `features/bookings/roomAvailability.ts` (baru) | B | belum (SPA memakai `roomService.getRooms` + `bookingService.getCalendar`; di Inertia perlu props rooms aktif + kalender per rentang, mis. partial reload) |
| 01af214 | Seret dan lepas file proposal | `.../proposal.tsx` | `pages/peminjam/pinjam/proposal.tsx` (pakai `components/common/FileDropZone`) | C | belum |
| 7825977 | Alur ketersediaan ruang dan validasi file proposal | `RoomAvailabilityMatrix.tsx`, `roomAvailability(.test).ts`, `BookingCalendar.tsx`, `.../proposal.tsx` | idem | B, C | belum |
| 7493279 | Tinggi filter, kolom matriks bisa diubah lebarnya | `src/features/bookings/RoomAvailabilityMatrix.tsx` | `features/bookings/RoomAvailabilityMatrix.tsx` | B | belum |
| 0c1f561 | Lapisan, aksesibilitas, pegangan lebar kolom | idem | idem | B | belum |
| 33e28d5 | Tinggi trek timeline, lebar tabel ketersediaan | idem | idem | B | belum |
| e7a0d17 | Simpan reservasi diarahkan ke daftar pengajuan + toast | `src/routes/peminjam/pinjam/baru.tsx` | `Web/Peminjam/ReservationController@store` redirect + `pages/peminjam/pinjam/baru.tsx` | C | belum (sekarang redirect ke `/proposal`; e2e mengandalkan itu) |
| d01d78d | Validasi real-time form reservasi, teks ringkas | `src/features/bookings/{ReservationWizardForm,SlotEditor}.tsx` | `features/bookings/ReservationWizardForm.tsx`, `features/bookings/SlotEditor.tsx` | C | belum |
| d6377f3 | Validasi real-time proposal, kartu kelengkapan dihapus | `.../proposal.tsx` | `pages/peminjam/pinjam/proposal.tsx` | C | belum |
| 9129d78 | Simpan draf proposal tanpa validasi, PDF wajib; `lib/completeness` dihapus | `src/lib/completeness(.test).ts`, `.../proposal.tsx` | `lib/completeness.ts` (hapus), `pages/peminjam/pinjam/proposal.tsx`, `pages/peminjam/pinjam/ringkasan.tsx` | C | belum (label `event_nature` sudah dihapus di 8ba7569) |
| 33bf203 | Tunda error baris slot kosong, sinkron tanggal aturan | `ReservationWizardForm.tsx`, `SlotEditor.tsx` | idem | C | belum |
| 6755aba | Bulatkan lebar resizer kolom matriks | `RoomAvailabilityMatrix.tsx` | idem | B | belum |
| 990c94a | Hapus teks petunjuk draf proposal; kunci tanggal tes slotRules | `src/lib/slotRules.test.ts`, `.../proposal.tsx` | `lib/slotRules.test.ts`, `pages/peminjam/pinjam/proposal.tsx` | C | sebagian (tes sudah di 8ba7569; teks petunjuk belum) |
| a4d7bc2 | e2e alur reservasi, proposal, persetujuan | e2e | lihat bagian 3 | D | sebagian |
| 9e3adc7 | e2e kalender, kursor, landing | e2e | lihat bagian 3 | D | belum |
| d006fac | e2e filter pengajuan, dialog profil, rute role | e2e | lihat bagian 3 | D | sebagian (U: `profile` sudah a174fb2; filter `peminjam.spec.ts:5` sudah sebelumnya; `peminjam.spec.ts:31` area A; `roles` area D) |
| 16666f7 | e2e form ruang admin, tanggal relatif | e2e | lihat bagian 3 | D | belum |
| cca5946 | Teks slot kosong mengikuti mode | `ReservationWizardForm.tsx` | idem | C | belum |
| 8c786c3 | Tombol Lengkapi sejajar badge status | `src/routes/peminjam/pinjam/index.tsx` | `pages/peminjam/pinjam/index.tsx` | C | belum |
| 4d69e5e | Kolom Hari kosong di matriks dihapus | `RoomAvailabilityMatrix.tsx`, `roomAvailability(.test).ts` | idem | B | belum |
| d888f14 | Garis kanan ganda kolom tanggal terakhir | `RoomAvailabilityMatrix.tsx` | idem | B | belum |
| 9e1a027 | Hapus field Sifat kegiatan | `ReservationDetail.tsx`, `proposalForm.types.ts`, `src/lib/proposalForm.ts`, `.../proposal.tsx`, `src/types/reservation.ts`, e2e | idem | C | sudah (8ba7569) |
| 0ddc0c8 | Field Nama organisasi | `ReservationWizardForm.tsx`, `reservationForm.types.ts`, `ReservationDetail.tsx`, `ReservationSummaryCard.tsx`, `src/types/reservation.ts`, e2e | idem | C | sudah (8ba7569) |
| f71fd80 | Panel keputusan di atas detail di layar sempit | `src/features/approvals/ApprovalDetailPage.tsx` | `pages/approval/show.tsx` | A | belum |
| 507739c | Ringkasan peminjaman di dialog pembatalan SPV | `src/routes/spv-sumberdaya/index.tsx` | `pages/spv-sumberdaya/index.tsx` / dialog batal | A | belum |
| d392aaa | Batasi tinggi dialog pembatalan | idem | idem | A | belum |
| 52c0645 | Tombol Tinjau ke detail dengan aksi Batalkan untuk SPV | `src/features/approvals/{ApprovalDetailPage,CancelApprovedAction}.tsx`, `src/routes/spv-sumberdaya/*` | `pages/approval/show.tsx` + `pages/approval/CancelApprovedAction.tsx` (baru); POST `/spv-sumberdaya/{id}/cancel-approved` | A | sebagian (route + prop `cancellable` di `CancellationController@show`; tombol belum) |
| 6864784 | Sembunyikan Batalkan bila sudah dimulai; reset alasan saat dialog ditutup | `CancelApprovedAction.tsx`, `src/routes/spv-sumberdaya/$documentId.tsx` | idem | A | sebagian (aturan "sudah dimulai" ada di `ReservationService::isCancellableApproved`) |

## 2. Perubahan route yang ditunda atau diubah bentuk

| Route `main` (bearer API) | Di `feat/inertia` | Sisa fase 2 |
|---|---|---|
| `GET /api/reservations/cancellable-approved` | `GET /spv-sumberdaya` (`CancellationController@index`, role `spv-sumberdaya`/`admin`) | Halaman khusus: daftar, ringkasan, dialog batal (A: 49819f4, 507739c, d392aaa) |
| `POST /api/reservations/{document}/cancel-approved` | `POST /spv-sumberdaya/{documentId}/cancel-approved` | Tombol + dialog di detail (A: 52c0645, 6864784) |
| Halaman SPA `/spv-sumberdaya/$documentId` (detail) | `GET /spv-sumberdaya/{documentId}` → `approval/show` + prop `cancellable` | Render aksi batal bila `cancellable` |
| Role pengelola ruang `/api/admin/rooms` | `/admin/rooms` web untuk `admin`, `staff-akademik`, `spv-akademik`, `wadek1`, `spv-sumberdaya` | — |
| Approver `/api/{staff-akademik,spv-akademik,wadek1}` | Route web `/{role}`, `/{role}/riwayat`, `/{role}/{id}` | — |
| `complete` booking admin-only | Sudah admin-only di web | — |
| `GET /api/rooms`, `GET /api/bookings/calendar` (matriks, kalender per ruang) | Tidak ada API; kalender lewat props halaman | Props/partial reload untuk matriks (B: ac24078, 8bdc791) |
| `PUT /api/profile` hanya `nim_nip` | Web `/profile` mengabaikan `name` | Sudah (a174fb2) |

## 3. File yang dikembalikan ke `feat/inertia` saat merge

Status merge: `UU` = konflik isi, `UA` = file baru di `main` yang dibuang,
`UD` = dihapus di `main`, `M` = auto-merge yang dibatalkan.

| Status | File Inertia | Sumber `booking-web/` | Commit |
|---|---|---|---|
| M | `e2e/admin-manual-booking.spec.ts` | `e2e/admin-manual-booking.spec.ts` | 0ddc0c8 |
| UU | `e2e/admin-policy.spec.ts` | `e2e/admin-policy.spec.ts` | 16666f7 |
| UU | `e2e/approval-flow.spec.ts` | `e2e/approval-flow.spec.ts` | 0df8a60 a38c5dc 96d6c68 a4d7bc2 9e1a027 0ddc0c8 |
| UU | `e2e/calendar.spec.ts` | `e2e/calendar.spec.ts` | 9e3adc7 |
| UU | `e2e/cancellation.spec.ts` | `e2e/cancellation.spec.ts` | a4d7bc2 0ddc0c8 |
| UU | `e2e/cursor.spec.ts` | `e2e/cursor.spec.ts` | 9e3adc7 |
| UU | `e2e/dosen.spec.ts` | `e2e/dosen.spec.ts` | a38c5dc 96d6c68 a4d7bc2 9e1a027 0ddc0c8 |
| UU | `e2e/proposal-flow.spec.ts` | `e2e/proposal-flow.spec.ts` | a38c5dc 96d6c68 a4d7bc2 9e1a027 0ddc0c8 |
| UU | `e2e/reservation-flow.spec.ts` | `e2e/reservation-flow.spec.ts` | a38c5dc 96d6c68 a4d7bc2 9e1a027 0ddc0c8 |
| UU | `e2e/roles.spec.ts` | `e2e/roles.spec.ts` | 0df8a60 d006fac |
| M | `resources/css/app.css` | `src/index.css` | a0092a9 |
| UU | `components/DocumentStatusBadge.tsx` | `src/components/DocumentStatusBadge.tsx` | a0092a9 |
| UA | `components/common/CampusExplorer.tsx` | `src/components/common/CampusExplorer.tsx` | 1cb1d04 32b97b8 |
| M | `components/common/DocumentTimeline.tsx` | `src/components/common/DocumentTimeline.tsx` | dfee568 a0092a9 |
| M | `components/ui/dialog.tsx` | `src/components/ui/dialog.tsx` | 1cb1d04 |
| UU | `features/bookings/BookingCalendar.tsx` | `src/features/bookings/BookingCalendar.tsx` | dfee568 a0092a9 5300319 8bdc791 bf4ff86 ac24078 7825977 |
| UU | `features/bookings/CalendarEventModal.tsx` | `src/features/bookings/CalendarEventModal.tsx` | dfee568 a0092a9 |
| M | `features/bookings/DayBookingsModal.tsx` | `src/features/bookings/DayBookingsModal.tsx` | dfee568 a0092a9 |
| M | `features/bookings/ReservationDetail.tsx` | `src/features/bookings/ReservationDetail.tsx` | dfee568 9e1a027* 0ddc0c8* |
| M | `features/bookings/ReservationSummaryCard.tsx` | `src/features/bookings/ReservationSummaryCard.tsx` | dfee568 0ddc0c8* |
| UU | `features/bookings/ReservationWizardForm.tsx` | `src/features/bookings/ReservationWizardForm.tsx` | dfee568 d01d78d 33bf203 cca5946 0ddc0c8* |
| UA | `features/bookings/RoomAvailabilityMatrix.tsx` | `src/features/bookings/RoomAvailabilityMatrix.tsx` | ac24078 7825977 7493279 0c1f561 33e28d5 6755aba 4d69e5e d888f14 |
| M | `features/bookings/SlotEditor.tsx` | `src/features/bookings/SlotEditor.tsx` | dfee568 d01d78d 33bf203 |
| M | `features/bookings/StatusBadge.tsx` | `src/features/bookings/StatusBadge.tsx` | a0092a9 |
| UU | `features/bookings/calendarStatus.ts` | `src/features/bookings/calendarStatus.ts` | a0092a9 5300319 |
| UU | `features/bookings/calendarStatus.test.ts` | `src/features/bookings/calendarStatus.test.ts` | a0092a9 5300319 |
| M | `features/bookings/proposalForm.types.ts` | `src/features/bookings/proposalForm.types.ts` | 9e1a027* |
| M | `features/bookings/reservationForm.types.ts` | `src/features/bookings/reservationForm.types.ts` | 0ddc0c8* |
| UA | `features/bookings/roomAvailability.ts` | `src/features/bookings/roomAvailability.ts` | ac24078 7825977 4d69e5e |
| UA | `features/bookings/roomAvailability.test.ts` | `src/features/bookings/roomAvailability.test.ts` | ac24078 7825977 4d69e5e |
| M | `features/rooms/RoomEditWarnings.tsx` | `src/features/rooms/components/RoomEditWarnings.tsx` | c5dec68 |
| UU | `features/workflows/WorkflowTable.tsx` | `src/components/ui/workflows/WorkflowTable.tsx` | dfee568 |
| M | `lib/borrowerRoles.ts` | `src/lib/borrowerRoles.ts` | 0df8a60 |
| UD | `lib/completeness.ts` | `src/lib/completeness.ts` | 9129d78 |
| UD | `lib/completeness.test.ts` | `src/lib/completeness.test.ts` | 9129d78 |
| M | `lib/proposalForm.ts` | `src/lib/proposalForm.ts` | 9e1a027* |
| M | `lib/slotRules.test.ts` | `src/lib/slotRules.test.ts` | 990c94a* |
| UA | `pages/approval/CancelApprovedAction.tsx` | `src/features/approvals/CancelApprovedAction.tsx` | 52c0645 6864784 |
| UU | `pages/landing.tsx` | `src/routes/index.tsx` | dfee568 1cb1d04 |
| UU | `pages/peminjam/pinjam/index.tsx` | `src/routes/peminjam/pinjam/index.tsx` | dfee568 8c786c3 |
| UU | `pages/peminjam/pinjam/proposal.tsx` | `src/routes/peminjam/pinjam/$documentId/proposal.tsx` | dfee568 a38c5dc 96d6c68 bf4ff86 01af214 7825977 d6377f3 9129d78 990c94a 9e1a027* |
| UU | `pages/peminjam/pinjam/show.tsx` | `src/routes/peminjam/pinjam/$documentId/index.tsx` | dfee568 |
| M | `types/auth.ts` | `src/types/auth.ts` | 0df8a60 |
| M | `types/calendar.ts` | `src/types/calendar.ts` | 5300319 |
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
| `access-matrix.spec.ts` | `access-matrix.spec.ts` | 0df8a60 | belum: masih role lama (`wadek2`, `manajer-tata-usaha`, `spv-sumberdaya` sebagai approver) |
| `admin-manual-booking.spec.ts` | `admin-manual-booking.spec.ts` | 0ddc0c8 | sudah (8ba7569) |
| `admin-policy.spec.ts` | `admin-policy.spec.ts` | 16666f7 | belum (tanggal relatif) |
| `admin-rooms.spec.ts` | `admin-rooms.spec.ts` | 0df8a60 | belum: role pengelola ruang lama |
| `admin-write.spec.ts` | `admin-write.spec.ts` | 16666f7 | belum (form ruang admin, tanggal relatif) |
| `approval-branches.spec.ts` | `approval-branches.spec.ts` | 0df8a60 | belum: alur cabang masih SPV → TU → Wadek2 |
| `approval-flow.spec.ts` | `approval-flow.spec.ts` | 0df8a60 a38c5dc 96d6c68 a4d7bc2 9e1a027 0ddc0c8 | sebagian: role baru + nama organisasi (8ba7569); ringkasan di proposal (96d6c68) belum |
| `calendar.spec.ts` | `calendar.spec.ts` | 9e3adc7 | belum |
| `cancellation.spec.ts` | `cancellation.spec.ts` | a4d7bc2 0ddc0c8 | sebagian (nama organisasi) |
| `cursor.spec.ts` | `cursor.spec.ts` | 9e3adc7 | belum |
| `dosen.spec.ts` | `dosen.spec.ts` | a38c5dc 96d6c68 a4d7bc2 9e1a027 0ddc0c8 | sebagian (nama organisasi, sifat kegiatan) |
| `helpers/auth.ts` | `helpers/auth.ts` | 0df8a60 | sudah: role dev baru (8ba7569) |
| `helpers/reservation.ts` | `helpers/reservation.ts` | a4d7bc2 9e1a027 0ddc0c8 | sudah untuk kontrak form (8ba7569) |
| `motion.spec.ts` | `motion.spec.ts` | 9e3adc7 | belum |
| `peminjam.spec.ts` | `peminjam.spec.ts` | d006fac | sebagian: test `:5` sudah sesuai d006fac dan lulus; `:31` masih login `wadek2` (area A) |
| `profile.spec.ts` | `profile.spec.ts` | d006fac | sudah (a174fb2, e6256cb) |
| `proposal-flow.spec.ts` | `proposal-flow.spec.ts` | a38c5dc 96d6c68 a4d7bc2 9e1a027 0ddc0c8 | sebagian |
| `reservation-flow.spec.ts` | `reservation-flow.spec.ts` | a38c5dc 96d6c68 a4d7bc2 9e1a027 0ddc0c8 | sebagian (nama organisasi, tanggal relatif) |
| `roles.spec.ts` | `roles.spec.ts` | 0df8a60 d006fac | belum: role lama |

Juga `e2e/dev-switcher.spec.ts` (khusus Inertia) memilih akun `wadek2`, yang
sudah tidak di-seed.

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
