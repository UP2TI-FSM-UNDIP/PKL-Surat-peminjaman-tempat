import { expect, test } from '@playwright/test';
import { format, subDays } from 'date-fns';
import { loginAs } from './helpers/auth';

test('date picker wizard menonaktifkan tanggal sebelum hari ini', async ({ page }) => {
  await loginAs(page, 'peminjam');
  await page.goto('/peminjam/pinjam/baru');
  await page.getByRole('button', { name: '1 tanggal, banyak ruang' }).click();
  await page.getByRole('button', { name: 'Buka kalender' }).click();
  await expect(page.locator('[data-day]').first()).toBeVisible();

  // DateInput memakai min={todayIso()}, sehingga hari ini tetap bisa dipilih.
  const today = new Date();
  const todayCell = page.locator(`[data-day="${format(today, 'yyyy-MM-dd')}"]`);
  await expect(todayCell).toBeVisible();
  await expect(todayCell).not.toHaveAttribute('data-disabled', 'true');

  // Kemarin bisa berada di bulan sebelumnya; kalender dipindah dulu bila perlu.
  const yesterday = subDays(today, 1);
  if (yesterday.getMonth() !== today.getMonth()) {
    await page.getByRole('button', { name: /Previous Month|Bulan sebelumnya/ }).click();
  }
  await expect(
    page.locator(`[data-day="${format(yesterday, 'yyyy-MM-dd')}"]`),
  ).toHaveAttribute('data-disabled', 'true');
});
