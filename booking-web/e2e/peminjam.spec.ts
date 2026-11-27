import { expect, test } from '@playwright/test';
import { loginAs } from './helpers/auth';
import { trackPageErrors } from './helpers/page';

test('peminjam melihat daftar pengajuan dan wizard reservasi', async ({
  page,
  request,
}) => {
  const assertNoPageErrors = trackPageErrors(page);

  await loginAs(page, request, 'peminjam');

  await page.goto('./peminjam/pinjam');

  await expect(
    page.getByRole('heading', { name: 'Daftar Pengajuan' }),
  ).toBeVisible();

  const statusFilter = page.getByRole('combobox', {
    name: 'Filter status pengajuan',
  });
  await expect(statusFilter).toBeVisible();
  await expect(statusFilter).toHaveText('Semua status');

  await statusFilter.click();
  for (const label of [
    'Semua status',
    'Draft',
    'Revisi',
    'Diajukan',
    'Disetujui',
    'Ditolak',
    'Kedaluwarsa',
    'Dibatalkan',
  ]) {
    await expect(
      page.getByRole('option', { name: label, exact: true }),
    ).toBeVisible();
  }

  await page.getByRole('option', { name: 'Draft', exact: true }).click();
  await expect(statusFilter).toHaveText('Draft');

  const createButton = page.getByRole('button', { name: 'Buat Reservasi' });
  await expect(createButton).toBeVisible();
  await createButton.click();

  await expect(page).toHaveURL(/\/peminjam\/pinjam\/baru(\?.*)?$/);
  await expect(
    page.getByRole('heading', { name: 'Reservasi Ruang' }),
  ).toBeVisible();
  const modeGroup = page.getByRole('group', { name: 'Mode reservasi' });
  await expect(modeGroup).toBeVisible();
  await expect(
    modeGroup.getByRole('button', { name: '1 ruang, banyak tanggal' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.getByRole('button', { name: '1 ruang, banyak tanggal' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: '1 tanggal, banyak ruang' }),
  ).toBeVisible();

  const formWidth = (await page.locator('form').boundingBox())?.width ?? 0;
  const groupWidth = (await modeGroup.boundingBox())?.width ?? 0;
  expect(groupWidth).toBeGreaterThan(formWidth * 0.9);
  const modeWidths = await modeGroup
    .getByRole('button')
    .evaluateAll((buttons) =>
      buttons.map((button) => button.getBoundingClientRect().width),
    );
  expect(modeWidths).toHaveLength(2);
  expect(modeWidths[0]).toBeCloseTo(modeWidths[1], 0);

  assertNoPageErrors();
});
