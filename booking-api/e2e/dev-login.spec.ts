import { expect, test } from '@playwright/test';
import { trackPageErrors } from './helpers/page';

// Auto-login dev dihapus (desain §5.2). Padanannya tombol "Masuk sebagai Admin" di TopBar landing.
test('landing menampilkan tombol dev dan tidak login otomatis', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('button', { name: 'Masuk sebagai Admin' })).toBeVisible();
});

test('tombol dev masuk sebagai admin dan membuka dashboard', async ({ page }) => {
  const assertNoPageErrors = trackPageErrors(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Masuk sebagai Admin' }).click();
  // TopBar.devLogin memuat ulang halaman; landing (guest) lalu mengarahkan admin ke /admin.
  // Kalender dashboard lalu me-reload props dengan ?from=&to= rentang grid, jadi query boleh ada.
  await page.waitForURL(/\/admin(?:\?.*)?$/);
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  assertNoPageErrors();
});
