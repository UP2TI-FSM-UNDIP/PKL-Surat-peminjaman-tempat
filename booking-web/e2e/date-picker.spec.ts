import { expect, test } from '@playwright/test';
import { format } from 'date-fns';
import { loginAs } from './helpers/auth';

test('date picker menonaktifkan tanggal lampau dan hari ini', async ({
  page,
  request,
}) => {
  await loginAs(page, request, 'peminjam');
  await page.goto('./peminjam/pinjam/baru');
  await page.getByRole('button', { name: '1 tanggal, banyak ruang' }).click();
  await page.getByLabel('Tanggal').click();
  await expect(page.locator('[data-day]').first()).toBeVisible();

  const today = format(new Date(), 'yyyy-MM-dd');
  await expect(page.locator(`[data-day="${today}"]`)).toHaveAttribute(
    'data-disabled',
    'true',
  );
});
