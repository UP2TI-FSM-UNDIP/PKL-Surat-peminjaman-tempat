import { expect, test } from '@playwright/test';
import { loginAs } from './helpers/auth';
import { bookingDates } from './helpers/date';

test('admin mengubah tier dan melihat simulasi', async ({ page }) => {
  const dates = bookingDates(test.info().retry);
  const applicationDate = dates.a;
  const bookingDate = dates.f;
  const deadline = new Date(`${dates.b}T00:00:00`).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  await loginAs(page, 'admin');
  await page.goto('/admin/kebijakan-peminjaman');
  await expect(page.getByRole('heading', { name: 'Kebijakan Peminjaman' })).toBeVisible();
  await page.locator('#min_booking_days').fill('1');
  await page.getByLabel('Minimal hari tier 1').fill('7');
  await page.getByLabel('Offset tier 1').fill('6');

  // DateInput bisa diketik seperti main.
  await page.getByLabel('Tanggal pengajuan').fill(applicationDate);
  await page.getByLabel('Tanggal peminjaman (H)').fill(bookingDate);

  await expect(page.getByText(/minimal H-7/)).toBeVisible();
  await expect(page.getByText(deadline)).toBeVisible();
});
