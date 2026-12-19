import { expect, test } from '@playwright/test';
import { loginAs } from './helpers/auth';
import { bookingDates } from './helpers/date';

test('admin membuat manual booking yang langsung disetujui', async ({ page }) => {
  const dates = bookingDates(test.info().retry);
  const purpose = `Manual Admin${test.info().retry ? ` #${test.info().retry}` : ''}`;
  await loginAs(page, 'admin');

  await page.goto('/admin/peminjaman/baru');
  await expect(page.getByRole('heading', { name: 'Buat Manual Booking' })).toBeVisible();
  await page.getByRole('button', { name: '1 ruang, banyak tanggal' }).click();
  await page.getByLabel('Ruang').click();
  await page.getByRole('option', { name: /F104/ }).click();
  await page.locator('#purpose').fill(purpose);
  await page.getByLabel('Nama organisasi').fill('BEM FSM');
  await page.getByLabel('Nama ketua pelaksana').fill('Admin');
  await page.getByLabel('NIM/NIP/NIDN').fill('21040120140001');
  await page.getByLabel('Nomor HP').fill('081234567890');
  await page.getByLabel('Tanggal').fill(dates.f);
  await page.getByRole('button', { name: 'Buat Manual Booking' }).click();

  await expect(page).toHaveURL(/\/admin\/peminjaman(?:\?.*)?$/);
  await expect(page.getByRole('heading', { name: 'Daftar Peminjaman Ruangan' })).toBeVisible();

  await page.getByRole('button', { name: 'Approved' }).click();
  await page.getByPlaceholder('Cari peminjaman...').fill(purpose);
  await expect(page.getByRole('row').filter({ hasText: 'F104' }).first()).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: 'F104' }).first().getByText('Approved')).toBeVisible();
});
