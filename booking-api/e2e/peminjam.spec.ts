import { expect, test } from '@playwright/test';
import { loginAs } from './helpers/auth';
import { trackPageErrors } from './helpers/page';

test('peminjam melihat daftar pengajuan dan wizard reservasi', async ({ page }) => {
  const assertNoPageErrors = trackPageErrors(page);

  await loginAs(page, 'peminjam');
  await page.goto('/peminjam/pinjam');

  await expect(page.getByRole('heading', { name: 'Daftar pengajuan' })).toBeVisible();

  const filter = page.getByRole('group', { name: 'Filter status pengajuan' });
  for (const label of ['Semua', 'Perlu dilengkapi', 'Diproses', 'Disetujui', 'Tidak aktif']) {
    await expect(filter.getByRole('button', { name: label, exact: true })).toBeVisible();
  }

  await filter.getByRole('button', { name: 'Perlu dilengkapi', exact: true }).click();
  await expect(page).toHaveURL(/\/peminjam\/pinjam\?status=DRAFT%2CREVISION$/);
  await expect(filter.getByRole('button', { name: 'Perlu dilengkapi', exact: true })).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Buat reservasi' }).click();
  await expect(page).toHaveURL(/\/peminjam\/pinjam\/baru\?jenis=reservasi$/);
  await expect(page.getByRole('heading', { name: 'Reservasi ruang' })).toBeVisible();
  await expect(page.getByRole('button', { name: '1 ruang, banyak tanggal' })).toBeVisible();
  await expect(page.getByRole('button', { name: '1 tanggal, banyak ruang' })).toBeVisible();

  assertNoPageErrors();
});

test('beranda approver menampilkan ringkasan antrean dan menu peminjaman', async ({ page }) => {
  const assertNoPageErrors = trackPageErrors(page);

  await loginAs(page, 'wadek1');
  await page.goto('/');
  await expect(page).toHaveURL(/\/peminjam$/);
  await expect(page.getByRole('heading', { name: 'Beranda' })).toBeVisible();
  await expect(page.getByText('Perlu tindakan')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Pengajuan Saya' })).toBeVisible();

  assertNoPageErrors();
});

for (const { role, path } of [
  { role: 'peminjam', path: '/peminjam/pinjam/baru' },
  { role: 'admin', path: '/admin/peminjaman/baru' },
] as const) {
  test(`${role}: pemilih ruang mengelompokkan per gedung dari kode seperti main`, async ({ page }) => {
    await loginAs(page, role);
    await page.goto(path);
    await page.getByRole('button', { name: '1 ruang, banyak tanggal' }).click();
    await page.getByLabel('Ruang').click();

    const listbox = page.getByRole('listbox', { name: 'Daftar ruang' });
    for (const group of ['Gedung A', 'Gedung F', 'Ruang khusus']) {
      await expect(listbox.getByText(group, { exact: true })).toBeVisible();
    }
    await expect(listbox.getByText('A', { exact: true })).toHaveCount(0);

    await listbox.getByRole('option', { name: /^A101/ }).click();
    const card = page.locator('div.bg-muted\\/60').filter({ hasText: 'A101' });
    await expect(card).toContainText('Hanya Sabtu–Minggu');
    // main tidak menampilkan gedung/lokasi di kartu ruang terpilih.
    await expect(card.getByText('A', { exact: true })).toHaveCount(0);
  });
}
