import { expect, test } from '@playwright/test';
import { loginAs } from './helpers/auth';
import { trackPageErrors } from './helpers/page';

test('item sidebar aktif walau masuk lewat path berakhiran slash', async ({
  page,
  request,
}) => {
  const assertNoPageErrors = trackPageErrors(page);

  await loginAs(page, request, 'admin');

  await page.goto('admin/');

  await expect(
    page.getByRole('link', { name: 'Dashboard', exact: true }),
  ).toHaveAttribute('data-active', 'true');

  assertNoPageErrors();
});

test('user yang sudah login diarahkan dari landing ke dashboard', async ({
  page,
  request,
}) => {
  const assertNoPageErrors = trackPageErrors(page);

  await loginAs(page, request, 'admin');

  await page.goto('./');

  await expect(page).toHaveURL(/\/peminjaman-ruang\/admin\/?$/);
  await expect(
    page.getByRole('heading', { name: 'Dashboard' }),
  ).toBeVisible();

  assertNoPageErrors();
});

test('sidebar mobile menutup setelah menu dipilih', async ({
  page,
  request,
}) => {
  const assertNoPageErrors = trackPageErrors(page);

  await page.setViewportSize({ width: 390, height: 844 });
  await loginAs(page, request, 'peminjam');

  await page.goto('peminjam');
  await page.getByRole('button', { name: 'Toggle Sidebar' }).click();

  const sheet = page.getByRole('dialog');
  await expect(sheet).toBeVisible();

  await sheet
    .getByRole('link', { name: 'Daftar Pengajuan', exact: true })
    .click();

  await expect(page).toHaveURL(/\/peminjam\/pinjam(?:\?.*)?$/);
  await expect(sheet).toBeHidden();

  assertNoPageErrors();
});

test('highlight menu aktif bergeser saat pindah menu', async ({
  page,
  request,
}) => {
  const assertNoPageErrors = trackPageErrors(page);

  await loginAs(page, request, 'peminjam');

  await page.goto('peminjam');
  await page.getByRole('button', { name: 'Toggle Sidebar' }).click();
  await page.waitForTimeout(400);

  const highlight = page.locator('[data-sidebar-active]');
  await expect(highlight).toBeVisible();
  const before = await highlight.boundingBox();

  await page
    .getByRole('link', { name: 'Daftar Pengajuan', exact: true })
    .click();
  await expect(page).toHaveURL(/\/peminjam\/pinjam(?:\?.*)?$/);
  await page.waitForTimeout(600);

  const after = await highlight.boundingBox();
  expect(before).not.toBeNull();
  expect(after).not.toBeNull();
  expect(after?.y).not.toBe(before?.y);

  assertNoPageErrors();
});
