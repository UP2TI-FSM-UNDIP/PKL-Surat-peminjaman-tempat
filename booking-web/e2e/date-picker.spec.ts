import { expect, test } from '@playwright/test';
import { format } from 'date-fns';
import { loginAs } from './helpers/auth';
import { bookingDates } from './helpers/date';
import { openDatePickerAt } from './helpers/date-picker';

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

  const dates = bookingDates(test.info().retry);
  const sundayDate = new Date(`${dates.a}T00:00:00`);
  sundayDate.setDate(sundayDate.getDate() + 6);
  const sunday = format(sundayDate, 'yyyy-MM-dd');

  await page.keyboard.press('Escape');
  const sundayCell = await openDatePickerAt(page, 'Tanggal', sunday);
  await expect(sundayCell).toHaveAttribute('data-disabled', 'true');
});
