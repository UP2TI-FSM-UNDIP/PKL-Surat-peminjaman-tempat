import { expect, test } from '@playwright/test';
import { loginAs, loginWithoutRole, type DevRole } from './helpers/auth';

const APPROVERS = ['wadek2', 'manajer-tata-usaha', 'spv-sumberdaya'] as const;

const ADMIN_ONLY = [
  '/admin',
  '/admin/peminjaman',
  '/admin/peminjaman/baru',
  '/admin/users',
  '/admin/units',
  '/admin/workflows',
  '/admin/kebijakan-peminjaman',
];

// Role salah → 403 strict (EnsureHasRole), bukan redirect seperti SPA.
for (const role of ['peminjam', 'dosen'] as DevRole[]) {
  test(`${role} ditolak dari halaman admin dan approval`, async ({ page }) => {
    await loginAs(page, role);
    for (const path of [...ADMIN_ONLY, '/admin/rooms', ...APPROVERS.map((slug) => `/${slug}`)]) {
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
    // Approver boleh manajemen ruang, tetapi tidak halaman admin lain.
    await page.goto('/admin/rooms');
    await expect(page.getByRole('heading', { name: 'Manajemen Ruang' })).toBeVisible();
    for (const path of ADMIN_ONLY) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(403);
    }
  });
}

test('admin boleh kebijakan dan ruang', async ({ page }) => {
  await loginAs(page, 'admin');
  await page.goto('/admin/kebijakan-peminjaman');
  await expect(page.getByRole('heading', { name: 'Kebijakan Peminjaman' })).toBeVisible();
  await page.goto('/admin/rooms');
  await expect(page.getByRole('heading', { name: 'Manajemen Ruang' })).toBeVisible();
});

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
