import { expect, test } from '@playwright/test';
import { loginAs } from './helpers/auth';
import { trackPageErrors } from './helpers/page';

test('item sidebar aktif walau masuk lewat path berakhiran slash', async ({ page }) => {
  const assertNoPageErrors = trackPageErrors(page);
  await loginAs(page, 'admin');

  await page.goto('/admin/');

  await expect(page.getByRole('link', { name: 'Dashboard', exact: true })).toHaveAttribute('data-active', 'true');

  assertNoPageErrors();
});

test('user yang sudah login diarahkan dari landing ke dashboard', async ({ page }) => {
  const assertNoPageErrors = trackPageErrors(page);
  await loginAs(page, 'admin');

  await page.goto('/');

  await expect(page).toHaveURL(/\/admin\/?$/);
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

  assertNoPageErrors();
});

test('sidebar mobile menutup setelah menu dipilih', async ({ page }) => {
  const assertNoPageErrors = trackPageErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await loginAs(page, 'peminjam');

  await page.goto('/peminjam');
  await page.getByRole('button', { name: 'Toggle Sidebar' }).click();

  const sheet = page.getByRole('dialog');
  await expect(sheet).toBeVisible();
  await sheet.getByRole('link', { name: 'Daftar Pengajuan', exact: true }).click();

  await expect(page).toHaveURL(/\/peminjam\/pinjam(?:\?.*)?$/);
  await expect(sheet).toBeHidden();

  assertNoPageErrors();
});

test('menu aktif berpindah saat pindah menu', async ({ page }) => {
  const assertNoPageErrors = trackPageErrors(page);
  await loginAs(page, 'peminjam');

  await page.goto('/peminjam');

  const highlight = page.locator('[data-sidebar="menu-button"][data-active="true"]');
  await expect(highlight).toBeVisible();
  const before = await highlight.boundingBox();
  if (!before) throw new Error('Highlight menu aktif belum tampil');

  await page.getByRole('link', { name: 'Daftar Pengajuan', exact: true }).click();
  await expect(page).toHaveURL(/\/peminjam\/pinjam(?:\?.*)?$/);

  // Tunggu highlight pindah ke menu tujuan, bukan jeda tetap. Selama highlight
  // belum tampil, posisi lama dipakai agar polling tetap menunggu.
  await expect.poll(async () => (await highlight.boundingBox())?.y ?? before.y).not.toBe(before.y);

  assertNoPageErrors();
});

test('menu admin membuka seluruh halaman admin', async ({ page }) => {
  const assertNoPageErrors = trackPageErrors(page);
  await loginAs(page, 'admin');
  await page.goto('/admin');

  const pages = [
    ['Daftar Peminjaman', 'Daftar Peminjaman Ruangan'],
    ['Manajemen Ruang', 'Manajemen Ruang'],
    ['Kebijakan Peminjaman', 'Kebijakan Peminjaman'],
    ['Manajemen Pengguna', 'Manajemen Pengguna'],
    ['Manajemen Unit', 'Manajemen Unit'],
    ['Manajemen Alur', 'Manajemen Alur'],
  ] as const;

  for (const [menu, heading] of pages) {
    await page.getByRole('link', { name: menu, exact: true }).click();
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
  }

  assertNoPageErrors();
});
