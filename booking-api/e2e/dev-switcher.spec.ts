import { expect, test } from '@playwright/test';
import { loginAs } from './helpers/auth';
import { trackPageErrors } from './helpers/page';

test('pengalih akun dev berpindah dari admin ke wadek1', async ({ page }) => {
  const assertNoPageErrors = trackPageErrors(page);
  await loginAs(page, 'admin');
  await page.goto('/admin');

  await page.getByRole('button', { name: 'Ganti akun' }).click();
  const dialog = page.getByRole('dialog', { name: 'Ganti akun (dev)' });
  await expect(dialog.getByRole('button', { name: /admin@fsm\.undip\.ac\.id/ })).toBeDisabled();

  await dialog.getByRole('button', { name: /wadek1@fsm\.undip\.ac\.id/ }).click();
  // Approver mendarat di beranda peminjam (RoleHome), sama seperti SPA;
  // kalender lalu menambahkan ?from=&to= ke URL.
  await expect(page).toHaveURL(/\/peminjam(\?|$)/);
  // Nama dan role akun seed sama-sama "Wakil Dekan 1".
  await expect(page.getByText('Wakil Dekan 1', { exact: true })).toHaveCount(2);
  assertNoPageErrors();
});
