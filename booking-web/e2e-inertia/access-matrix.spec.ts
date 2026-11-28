import { expect, test } from '@playwright/test';
import { loginAs, loginWithoutRole, type DevRole } from './helpers/auth';

const APPROVERS = ['wadek2', 'manajer-tata-usaha', 'spv-sumberdaya'] as const;

// Halaman admin masih placeholder sampai fase 3; yang diuji di sini hanya
// penolakan strict (403) untuk role yang tidak berhak.
for (const role of ['peminjam', 'dosen'] as DevRole[]) {
  test(`${role} ditolak dari halaman admin dan approval`, async ({ page }) => {
    await loginAs(page, role);
    for (const path of ['/admin', '/admin/rooms', ...APPROVERS.map((slug) => `/${slug}`)]) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(403);
      await expect(page.getByRole('heading', { name: 'Akses Ditolak' })).toBeVisible();
    }
  });
}

for (const role of APPROVERS) {
  test(`${role} hanya boleh antrean miliknya`, async ({ page }) => {
    await loginAs(page, role);
    await page.goto(`/${role}`);
    await expect(page.getByRole('heading', { name: 'Antrean persetujuan' })).toBeVisible();
    await page.goto(`/${role}/riwayat`);
    await expect(page.getByRole('heading', { name: 'Riwayat persetujuan' })).toBeVisible();

    for (const other of APPROVERS.filter((slug) => slug !== role)) {
      const response = await page.goto(`/${other}`);
      expect(response?.status(), other).toBe(403);
    }
    const admin = await page.goto('/admin');
    expect(admin?.status()).toBe(403);
  });
}

test('admin tidak masuk halaman approval', async ({ page }) => {
  await loginAs(page, 'admin');
  for (const slug of APPROVERS) {
    const response = await page.goto(`/${slug}`);
    expect(response?.status(), slug).toBe(403);
  }
});

test('user tanpa role diarahkan ke menunggu-role', async ({ page }) => {
  await loginWithoutRole(page);
  // Inertia: home user tanpa role adalah /menunggu-role; halaman ber-role 403 (strict, fase 0a).
  await page.goto('/');
  await expect(page).toHaveURL(/\/menunggu-role$/);
  const response = await page.goto('/peminjam');
  expect(response?.status()).toBe(403);
});
