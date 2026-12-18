import { expect, test } from '@playwright/test';
import { loginAs } from './helpers/auth';

test('logo FSM menjadi link beranda', async ({ page }) => {
  await loginAs(page, 'peminjam');
  await page.goto('/peminjam/pinjam/baru');

  const logo = page.getByRole('link', { name: 'Beranda' });
  await expect(logo).toHaveAttribute('href', '/');

  await logo.click();
  await expect(page).toHaveURL(/\/peminjam\/?$/);
});

test('segmented control menggeser indikator dan mengubah filter', async ({ page }) => {
  await loginAs(page, 'admin');
  await page.goto('/admin/rooms');

  const group = page.getByRole('group', { name: 'Filter status ruangan' });
  const indicator = group.locator('span[aria-hidden="true"]');
  const before = await indicator.evaluate((element) => getComputedStyle(element).transform);

  const activeButton = group.getByRole('button', { name: 'Aktif', exact: true });
  await activeButton.click();

  await expect(activeButton).toHaveAttribute('aria-pressed', 'true');

  // Indikator bergeser lewat transisi CSS; tunggu transform-nya berubah, bukan jeda tetap.
  await expect
    .poll(() => indicator.evaluate((element) => getComputedStyle(element).transform))
    .not.toBe(before);
});

test('checkbox menampilkan animasi check-pop', async ({ page }) => {
  await loginAs(page, 'admin');
  await page.goto('/admin/rooms');
  await page.getByRole('button', { name: 'Tambah Ruang' }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  const checkbox = dialog.locator('#is-bookable-weekday');
  await checkbox.click();

  await expect(checkbox).toHaveAttribute('data-state', 'checked');
  await expect(checkbox.locator('[data-slot="checkbox-indicator"]')).toHaveCSS('animation-name', 'check-pop');
});

test('landing menampilkan judul dan roll link', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1, name: 'Peminjaman Ruang' })).toBeVisible();
  const rollLink = page.locator('.roll-link');
  await expect(rollLink).toHaveCount(1);
  await expect(rollLink).toContainText('Masuk dengan SSO UNDIP');
});
