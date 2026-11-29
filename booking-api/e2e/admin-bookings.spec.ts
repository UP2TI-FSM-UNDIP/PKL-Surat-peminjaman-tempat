import { expect, test } from '@playwright/test';
import { loginAs } from './helpers/auth';
import { trackPageErrors } from './helpers/page';

test('admin melihat halaman peminjaman tanpa aksi hapus', async ({ page }) => {
  const assertNoPageErrors = trackPageErrors(page);
  await loginAs(page, 'admin');

  await page.goto('/admin/peminjaman');

  await expect(page.getByRole('heading', { name: 'Daftar Peminjaman Ruangan' })).toBeVisible();
  await expect(page.getByPlaceholder('Cari peminjaman...')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Semua Status' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pending' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Approved' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Hapus Peminjaman/i })).toHaveCount(0);
  await expect(page.getByText('Hapus Peminjaman')).toHaveCount(0);

  assertNoPageErrors();
});

test('filter status dan pencarian tersimpan di URL', async ({ page }) => {
  await loginAs(page, 'admin');
  await page.goto('/admin');

  await page.getByText('Pending Approval', { exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/peminjaman\?status=PENDING/);
  await expect(page.getByRole('button', { name: 'Pending' })).toHaveAttribute('aria-pressed', 'true');

  await page.getByPlaceholder('Cari peminjaman...').fill('tidak-ada-yang-cocok');
  await expect(page).toHaveURL(/search=tidak-ada-yang-cocok/);
  await expect(page.getByText('Tidak ada peminjaman yang sesuai dengan filter')).toBeVisible();
});
