import { expect, test } from '@playwright/test';
import { loginAs } from './helpers/auth';
import { bookingDates } from './helpers/date';
import { createDraftReservation, openProposalFromToast } from './helpers/reservation';
import { inertiaProps } from './helpers/web';

test.describe('reservasi multi-slot', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, 'peminjam');
  });

  test('membuat satu ruang banyak tanggal lalu masuk step proposal', async ({ page }) => {
    const dates = bookingDates(test.info().retry);
    await page.goto('/peminjam/pinjam/baru');
    await page.getByRole('button', { name: '1 ruang, banyak tanggal' }).click();
    await page.getByLabel('Ruang').click();
    await page.getByRole('option', { name: /F104/ }).click();
    await page.locator('#purpose').fill('Rapat Panitia');
    await page.getByLabel('Nama organisasi').fill('BEM FSM');
    await page.getByLabel('Nama ketua pelaksana').fill('Budi');
    await page.getByLabel('NIM/NIP/NIDN').fill('21040120140001');
    await page.getByLabel('Nomor HP').fill('081234567890');
    await page.getByRole('button', { name: 'Tambah tanggal' }).click();
    const dateInputs = page.getByLabel('Tanggal');
    await dateInputs.nth(0).fill(dates.a);
    await dateInputs.nth(1).fill(dates.b);
    await page.getByRole('button', { name: 'Simpan Reservasi' }).click();
    await openProposalFromToast(page);
  });

  test('menampilkan Buka Sekat hanya untuk ruang bersebelahan', async ({ page }) => {
    const dates = bookingDates(test.info().retry);
    await page.goto('/peminjam/pinjam/baru');
    await page.getByRole('button', { name: '1 tanggal, banyak ruang' }).click();
    await page.getByLabel('Tanggal').fill(dates.a);
    await page.getByRole('button', { name: 'Tambah ruang' }).click();
    await page.getByLabel('Ruang').nth(0).click();
    await page.getByRole('option', { name: /F104/ }).click();
    // Tunggu popover pertama selesai menutup agar opsi tidak ganda.
    await expect(page.getByRole('listbox', { name: 'Daftar ruang' })).toHaveCount(0);
    await expect(page.getByLabel('Buka Sekat')).toHaveCount(0);
    await page.getByLabel('Ruang').nth(1).click();
    await page.getByRole('option', { name: /F107/ }).click();
    await expect(page.getByLabel('Buka Sekat')).toBeVisible();
  });

  test('peringatan aturan tanggal tampil selama aturan belum dimuat seperti main', async ({ page }) => {
    const dates = bookingDates(test.info().retry);
    let release!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(/\/booking-rules\?/, async (route) => {
      await held;
      await route.continue();
    });

    await page.goto('/peminjam/pinjam/baru');
    await page.getByRole('button', { name: '1 ruang, banyak tanggal' }).click();
    await page.getByLabel('Ruang').click();
    await page.getByRole('option', { name: /F104/ }).click();
    await page.getByLabel('Tanggal').fill(dates.a);
    await expect(page.getByText('Aturan tanggal belum dimuat.')).toBeVisible();

    release();
    await expect(page.getByText('Aturan tanggal belum dimuat.')).toHaveCount(0);
  });

  test('membuat satu tanggal banyak ruang sampai submit', async ({ page }) => {
    const dates = bookingDates(test.info().retry);
    const suffix = test.info().retry ? ` #${test.info().retry}` : '';
    const purpose = `Multi Ruang${suffix}`;
    await loginAs(page, 'peminjam');
    await page.goto('/peminjam/pinjam/baru');
    await expect(page.getByText('Undangan')).toHaveCount(0);
    await page.getByRole('button', { name: '1 tanggal, banyak ruang' }).click();
    await page.getByLabel('Tanggal').fill(dates.i);
    await page.getByRole('button', { name: 'Tambah ruang' }).click();
    await page.getByLabel('Ruang').nth(0).click();
    await page.getByRole('option', { name: /F104/ }).click();
    // Tunggu popover pertama selesai menutup agar opsi tidak ganda.
    await expect(page.getByRole('listbox', { name: 'Daftar ruang' })).toHaveCount(0);
    await page.getByLabel('Ruang').nth(1).click();
    await page.getByRole('option', { name: /F107/ }).click();
    await page.getByLabel('Buka Sekat').click();
    await page.locator('#purpose').fill(purpose);
    await page.getByLabel('Nama organisasi').fill('BEM FSM');
    await page.getByLabel('Nama ketua pelaksana').fill('Budi');
    await page.getByLabel('NIM/NIP/NIDN').fill('21040120140001');
    await page.getByLabel('Nomor HP').fill('081234567890');
    await page.getByRole('button', { name: 'Simpan Reservasi' }).click();
    await openProposalFromToast(page);

    await page.getByLabel('Nama kegiatan', { exact: true }).fill(purpose);
    await page.getByLabel('Bentuk kegiatan', { exact: true }).fill('Offline');
    await page.getByLabel('Tujuan kegiatan', { exact: true }).fill('Belajar');
    await page.getByLabel('Manfaat', { exact: true }).fill('Ilmu');
    await page.getByLabel('Sasaran peserta', { exact: true }).fill('Mahasiswa');
    await page.locator('#proposal').setInputFiles({
      name: 'proposal.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4 test'),
    });
    await page.getByRole('button', { name: 'Simpan draf' }).click();
    await expect(page.getByText('proposal.pdf')).toBeVisible();
    await page.getByRole('button', { name: 'Ajukan Peminjaman' }).click();
    await page.getByRole('button', { name: 'Ya, ajukan' }).click();
    await expect(page).toHaveURL(/\/peminjam\/pinjam\/[^/]+$/);
    await expect(page.getByText('Diproses', { exact: true })).toBeVisible();
  });

  test('step 1 read-only dan proposal menolak non-PDF', async ({ page }) => {
    const dates = bookingDates(test.info().retry);
    await loginAs(page, 'peminjam');
    await page.goto('/peminjam/pinjam/baru');
    await page.getByRole('button', { name: '1 ruang, banyak tanggal' }).click();
    await page.getByLabel('Ruang').click();
    await page.getByRole('option', { name: /F104/ }).click();
    await page.locator('#purpose').fill('Read Only Test');
    await page.getByLabel('Nama organisasi').fill('BEM FSM');
    await page.getByLabel('Nama ketua pelaksana').fill('Budi');
    await page.getByLabel('NIM/NIP/NIDN').fill('21040120140001');
    await page.getByLabel('Nomor HP').fill('081234567890');
    await page.getByLabel('Tanggal').nth(0).fill(dates.j);
    await page.getByRole('button', { name: 'Simpan Reservasi' }).click();
    await openProposalFromToast(page);

    await page.getByRole('link', { name: 'Lihat detail' }).click();
    await expect(page.locator('#purpose')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Simpan Reservasi' })).toHaveCount(0);
    const completeButton = page.getByRole('main').getByRole('button', { name: 'Lengkapi proposal' });
    await expect(completeButton).toBeVisible();
    await expect(page.getByText('Undangan')).toHaveCount(0);

    await completeButton.click();
    await page.locator('#proposal').setInputFiles({
      name: 'catatan.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('bukan pdf'),
    });
    await expect(page.getByText('Hanya file PDF yang diperbolehkan.')).toBeVisible();
  });

  test('slot yang sudah dipesan ditolak dan tidak membuat booking kedua', async ({ page }) => {
    const dates = bookingDates(test.info().retry);
    const suffix = test.info().retry ? ` #${test.info().retry}` : '';
    await loginAs(page, 'peminjam');

    await createDraftReservation(page.request, {
      purpose: `Konflik Pertama${suffix}`,
      date: dates.k,
    });

    await page.goto('/peminjam/pinjam/baru');
    await page.getByRole('button', { name: '1 ruang, banyak tanggal' }).click();
    await page.getByLabel('Ruang').click();
    await page.getByRole('option', { name: /F104/ }).click();
    await page.locator('#purpose').fill(`Konflik Kedua${suffix}`);
    await page.getByLabel('Nama organisasi').fill('BEM FSM');
    await page.getByLabel('Nama ketua pelaksana').fill('Budi');
    await page.getByLabel('NIM/NIP/NIDN').fill('21040120140001');
    await page.getByLabel('Nomor HP').fill('081234567890');
    await page.getByLabel('Tanggal').nth(0).fill(dates.k);
    await expect(page.getByText(/bentrok/i).first()).toBeVisible();

    // Purpose disimpan di documents.title (ReservationService.php:61). Prop dipaginasi
    // 10 per halaman dengan latest(); dokumen tes ini dibuat barusan sehingga ada di halaman 1.
    // Booking dan dokumen dibuat dalam satu transaksi (ReservationService.php:37), jadi
    // dokumen berjudul "Konflik Kedua" tidak ada berarti booking kedua juga tidak ada.
    const { documents } = await inertiaProps<{ documents: Array<{ title: string | null }> }>(page.request, 'peminjam/pinjam');
    expect(documents.filter((item) => item.title === `Konflik Pertama${suffix}`)).toHaveLength(1);
    expect(documents.filter((item) => item.title === `Konflik Kedua${suffix}`)).toHaveLength(0);

    // Setara cek /api/room-bookings di main: tepat satu booking aktif pada tanggal itu.
    const { calendar } = await inertiaProps<{ calendar: { events: Array<{ booking_date: string; display_status: string }> } }>(
      page.request,
      `peminjam?from=${dates.k}&to=${dates.k}`,
    );
    expect(calendar.events.filter((event) => event.booking_date === dates.k && event.display_status !== 'cancelled')).toHaveLength(1);
  });
});
