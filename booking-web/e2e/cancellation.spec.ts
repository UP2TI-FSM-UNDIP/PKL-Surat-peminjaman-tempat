import { expect, test } from '@playwright/test';
import { loginAs } from './helpers/auth';
import { bookingDates } from './helpers/date';
import { openProposalFromToast } from './helpers/reservation';

test('pembatalan reservasi mengubah status dan membatalkan booking', async ({ page, request }) => {
  const dates = bookingDates(test.info().retry);
  await loginAs(page, request, 'peminjam');
  await page.goto('./peminjam/pinjam/baru');
  await page.getByRole('button', { name: '1 ruang, banyak tanggal' }).click();
  await page.getByLabel('Ruang').click();
  await page.getByRole('option', { name: /F104/ }).click();
  await page.locator('#purpose').fill('Batal Test');
  await page.getByLabel('Nama ketua pelaksana').fill('Budi');
  await page.getByLabel('Nama organisasi').fill('BEM FSM');
  await page.getByLabel('NIM/NIP/NIDN').fill('21040120140001');
  await page.getByLabel('Nomor HP').fill('081234567890');
  // Satu slot default sudah cukup; isi tanggal langsung.
  await page.getByLabel('Tanggal').nth(0).fill(dates.d);
  await page.getByRole('button', { name: 'Simpan Reservasi' }).click();

  await openProposalFromToast(page);

  await page.getByRole('link', { name: 'Lihat detail' }).click();
  await expect(page).toHaveURL(/\/peminjam\/pinjam\/[a-z0-9]+\/?$/);
  await expect(page.getByRole('heading', { name: 'Batal Test' })).toBeVisible();
  await expect(page.getByText('Draft', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Batalkan pengajuan' }).click();
  await page.getByLabel('Alasan (opsional)').fill('Jadwal berubah');
  await page.getByRole('button', { name: 'Ya, batalkan' }).click();
  await expect(
    page.locator('h1').locator('..').getByText('Dibatalkan', { exact: true }),
  ).toBeVisible();
});
