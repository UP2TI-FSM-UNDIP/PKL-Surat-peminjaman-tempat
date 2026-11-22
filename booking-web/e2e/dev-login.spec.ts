import { expect, test } from '@playwright/test';
import { trackPageErrors } from './helpers/page';

test('dev login otomatis masuk sebagai admin dari landing', async ({ page }) => {
  const assertNoPageErrors = trackPageErrors(page);

  await page.goto('./');

  await expect(page).toHaveURL(/\/peminjaman-ruang\/admin\/?$/);
  await expect(
    page.getByRole('heading', { name: 'Dashboard' }),
  ).toBeVisible();

  assertNoPageErrors();
});

test('opt-out mencegah auto-login dan menyediakan tombol admin', async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem('dev_login_opt_out', '1');
  });

  await page.goto('./');

  await expect(page).toHaveURL(/\/peminjaman-ruang\/$/);
  await expect(
    page.getByRole('button', { name: 'Masuk sebagai Admin' }),
  ).toBeVisible();
});
