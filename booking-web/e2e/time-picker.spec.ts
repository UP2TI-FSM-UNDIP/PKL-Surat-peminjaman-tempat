import { expect, test } from '@playwright/test';
import { loginAs } from './helpers/auth';
import { bookingDates } from './helpers/date';
import { pickDate } from './helpers/date-picker';

test('wheel time picker mengubah jam lewat keyboard', async ({ page, request }) => {
  const dates = bookingDates(test.info().retry);
  await loginAs(page, request, 'peminjam');
  await page.goto('./peminjam/pinjam/baru');
  await page.getByRole('button', { name: '1 ruang, banyak tanggal' }).click();
  await page.getByLabel('Ruang').click();
  await page.getByRole('option', { name: /F104/ }).click();
  await pickDate(page, 'Tanggal', dates.a);

  await page.getByLabel('Jam mulai').click();
  const hour = page.getByRole('spinbutton', { name: 'Jam' });
  await hour.focus();
  await hour.press('ArrowUp');
  await page.getByRole('button', { name: 'Selesai', exact: true }).click();

  await expect(page.getByLabel('Jam mulai')).toContainText('10:00');
});

test('wheel time picker membatasi jam sesuai ruang', async ({ page, request }) => {
  const dates = bookingDates(test.info().retry);
  await loginAs(page, request, 'peminjam');
  await page.goto('./peminjam/pinjam/baru');
  await page.getByRole('button', { name: '1 ruang, banyak tanggal' }).click();
  await page.getByLabel('Ruang').click();
  await page.getByRole('option', { name: /F104/ }).click();
  await pickDate(page, 'Tanggal', dates.a);

  await page.getByLabel('Jam mulai').click();
  const hour = page.getByRole('spinbutton', { name: 'Jam' });
  await hour.focus();
  await hour.press('End');
  await page.getByRole('button', { name: 'Selesai', exact: true }).click();
  await expect(page.getByLabel('Jam mulai')).toContainText('16:00');

  await page.getByLabel('Jam mulai').click();
  const minute = page.getByRole('spinbutton', { name: 'Menit' });
  await minute.focus();
  await minute.press('End');
  await page.getByRole('button', { name: 'Selesai', exact: true }).click();
  await expect(page.getByLabel('Jam mulai')).toContainText('16:29');
});
