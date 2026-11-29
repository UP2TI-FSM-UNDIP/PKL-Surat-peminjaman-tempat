import { expect, test } from '@playwright/test';
import { loginAs } from './helpers/auth';
import { bookingDates } from './helpers/date';
import { pickDate } from './helpers/date-picker';

test('jam selesai dibatasi jam tutup ruang', async ({ page }) => {
  const dates = bookingDates(test.info().retry);
  await loginAs(page, 'peminjam');
  await page.goto('/peminjam/pinjam/baru');
  await page.getByRole('button', { name: '1 ruang, banyak tanggal' }).click();
  await page.getByLabel('Ruang').click();
  // STUDIO-FSM tutup 18:00 pada hari kerja (database/seeders/SpecialRoomsSeeder.php),
  // berbeda dari nilai cadangan klien 16:30 (SlotEditor). 17.00 hanya aktif bila
  // aturan ruang dari server benar-benar dipakai.
  await page.getByRole('option', { name: /STUDIO-FSM/ }).click();
  // bookingDates().a selalu hari Senin, jadi batas hari kerja yang berlaku.
  await pickDate(page, 'Tanggal', dates.a);

  await page.getByLabel('Jam mulai').click();
  await page.getByRole('option', { name: '09.00' }).click();
  await page.getByLabel('Jam selesai').click();
  await expect(page.getByRole('option', { name: '17.00' })).toBeEnabled();
  await expect(page.getByRole('option', { name: '18.00' })).toBeEnabled();
  await expect(page.getByRole('option', { name: '18.30' })).toBeDisabled();
});
