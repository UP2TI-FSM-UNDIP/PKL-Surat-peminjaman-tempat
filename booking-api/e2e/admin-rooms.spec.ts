import { expect, test } from '@playwright/test';
import { loginAs } from './helpers/auth';
import { trackPageErrors } from './helpers/page';

test('admin dapat mencari ruangan seed', async ({ page }) => {
  const assertNoPageErrors = trackPageErrors(page);
  await loginAs(page, 'admin');

  await page.goto('/admin/rooms');

  await expect(page.getByRole('heading', { name: 'Manajemen Ruang' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Semua Status' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Aktif', exact: true })).toBeVisible();

  const search = page.getByPlaceholder('Cari ruangan...');
  await search.fill('A101');
  await expect(page.getByRole('cell', { name: 'A101', exact: true })).toBeVisible();

  assertNoPageErrors();
});

test('detail dan edit ruang menampilkan data ruang', async ({ page }) => {
  await loginAs(page, 'admin');
  await page.goto('/admin/rooms');
  await page.getByPlaceholder('Cari ruangan...').fill('F104');
  const row = page.getByRole('row').filter({ has: page.getByRole('cell', { name: 'F104', exact: true }) });

  await row.getByRole('button').nth(0).click();
  const detail = page.getByRole('dialog');
  await expect(detail.getByText('Kapasitas')).toBeVisible();
  await detail.getByRole('button', { name: 'Tutup' }).first().click();
  await expect(detail).toBeHidden();

  await row.getByRole('button').nth(1).click();
  const edit = page.getByRole('dialog');
  await expect(edit.getByText('Edit ruangan')).toBeVisible();
  await expect(edit.getByLabel('Kode ruangan')).toHaveValue('F104');
});

for (const role of ['staff-akademik', 'spv-akademik', 'wadek1', 'spv-sumberdaya'] as const) {
  test(`${role} dapat membuka manajemen ruang`, async ({ page }) => {
    await loginAs(page, role);
    await page.goto('/admin/rooms');
    await expect(page.getByRole('heading', { name: 'Manajemen Ruang' })).toBeVisible();
  });
}

test('peminjam ditolak dari manajemen ruang admin', async ({ page }) => {
  await loginAs(page, 'peminjam');
  const response = await page.goto('/admin/rooms');
  expect(response?.status()).toBe(403);
  await expect(page.getByRole('heading', { name: 'Akses Ditolak' })).toBeVisible();
});
