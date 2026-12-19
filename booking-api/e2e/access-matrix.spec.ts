import { expect, test, type Page } from '@playwright/test';
import { loginAs, loginWithoutRole, type DevRole } from './helpers/auth';

const APPROVERS = ['staff-akademik', 'spv-akademik', 'wadek1'] as const;

const ADMIN_ONLY = [
  '/admin',
  '/admin/peminjaman',
  '/admin/peminjaman/baru',
  '/admin/users',
  '/admin/units',
  '/admin/workflows',
  '/admin/kebijakan-peminjaman',
];

/** Role salah dialihkan ke beranda role-nya (EnsureHasRole), sama dengan guard SPA di main. */
async function expectRedirected(page: Page, path: string, home: '/peminjam' | '/admin' | '/menunggu-role') {
  await page.goto(path);
  // Beranda peminjam menambah ?from=&to= rentang kalender setelah mount.
  await expect(page, path).toHaveURL(new RegExp(`^[^?]*${home}/?(?:\\?.*)?$`));
}

for (const role of ['peminjam', 'dosen'] as DevRole[]) {
  test(`${role} ditolak dari halaman admin dan approval`, async ({ page }) => {
    await loginAs(page, role);
    for (const path of [...ADMIN_ONLY, '/admin/rooms', ...APPROVERS.map((slug) => `/${slug}`), '/spv-sumberdaya']) {
      await expectRedirected(page, path, '/peminjam');
    }
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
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
      await expectRedirected(page, `/${other}`, '/peminjam');
    }
    await expectRedirected(page, '/spv-sumberdaya', '/peminjam');
    // Approver boleh manajemen ruang, tetapi tidak halaman admin lain.
    await page.goto('/admin/rooms');
    await expect(page.getByRole('heading', { name: 'Manajemen Ruang' })).toBeVisible();
    for (const path of ADMIN_ONLY) {
      await expectRedirected(page, path, '/peminjam');
    }
  });
}

test('spv-sumberdaya hanya boleh pembatalan dan manajemen ruang', async ({ page }) => {
  await loginAs(page, 'spv-sumberdaya');
  await page.goto('/spv-sumberdaya');
  await expect(page.getByRole('heading', { name: 'Batalkan Peminjaman' })).toBeVisible();
  await page.goto('/admin/rooms');
  await expect(page.getByRole('heading', { name: 'Manajemen Ruang' })).toBeVisible();
  for (const path of [...ADMIN_ONLY, ...APPROVERS.map((slug) => `/${slug}`)]) {
    await expectRedirected(page, path, '/peminjam');
  }
});

test('admin boleh kebijakan dan ruang', async ({ page }) => {
  await loginAs(page, 'admin');
  await page.goto('/admin/kebijakan-peminjaman');
  await expect(page.getByRole('heading', { name: 'Kebijakan Peminjaman' })).toBeVisible();
  await page.goto('/admin/rooms');
  await expect(page.getByRole('heading', { name: 'Manajemen Ruang' })).toBeVisible();
});

test('admin tidak masuk halaman approval dan spv-sumberdaya', async ({ page }) => {
  await loginAs(page, 'admin');
  for (const slug of [...APPROVERS, 'spv-sumberdaya']) {
    await expectRedirected(page, `/${slug}`, '/admin');
  }
});

test('user tanpa role diarahkan ke menunggu-role', async ({ page }) => {
  await loginWithoutRole(page);
  await page.goto('/peminjam/');
  await expect(page).toHaveURL(/\/menunggu-role\/?$/);
  for (const path of ['/', '/peminjam/pinjam', '/admin', '/admin/rooms', '/wadek1', '/spv-sumberdaya']) {
    await expectRedirected(page, path, '/menunggu-role');
  }
  await expect(page.getByText('Menunggu penetapan role')).toBeVisible();
});
