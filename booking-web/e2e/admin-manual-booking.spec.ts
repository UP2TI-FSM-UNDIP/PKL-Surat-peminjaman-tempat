import { expect, test } from '@playwright/test';
import { loginAs } from './helpers/auth';
import { bookingDates } from './helpers/date';
import { pickDate } from './helpers/date-picker';

test('admin membuat manual booking yang langsung disetujui', async ({ page, request }) => {
  const dates = bookingDates(test.info().retry);
  await loginAs(page, request, 'admin');
  await page.goto('./admin/peminjaman/baru');
  await page.getByRole('button', { name: '1 ruang, banyak tanggal' }).click();
  await page.getByLabel('Ruang').click();
  await page.getByRole('option', { name: /F104/ }).click();
  await page.getByPlaceholder('Nama kegiatan / tujuan').fill('Manual Admin');
  await page.getByLabel('Nama ketua pelaksana').fill('Admin');
  await page.getByLabel('NIM/NIP/NIDN').fill('21040120140001');
  await page.getByLabel('Nomor HP').fill('081234567890');
  // Satu slot default sudah cukup; isi tanggal langsung.
  await pickDate(page, 'Tanggal', dates.f);
  await page.getByRole('button', { name: 'Buat Manual Booking' }).click();
  await expect(page).toHaveURL(/\/admin\/peminjaman(?:\?.*)?$/);
  await expect(page.getByRole('heading', { name: 'Daftar Peminjaman Ruangan' })).toBeVisible();
});
