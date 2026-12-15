import { expect, test } from '@playwright/test';
import { loginAs, loginWithoutRole } from './helpers/auth';

const cases = [
  ['admin', '/admin/'],
  // Penyetuju mendarat di beranda kalender; antrean ada di menu terpisah.
  ['staff-akademik', '/peminjam/'],
  ['spv-akademik', '/peminjam/'],
  ['wadek1', '/peminjam/'],
  ['spv-sumberdaya', '/peminjam/'],
  ['peminjam', '/peminjam/'],
  ['dosen', '/peminjam/'],
] as const;

for (const [role, path] of cases) {
  test(`role ${role} mendarat di ${path}`, async ({ page, request }) => {
    await loginAs(page, request, role);
    await page.goto('./');
    await expect(page).toHaveURL(new RegExp(`${path.replace(/\//g, '\\/')}$`));
  });
}

test('user tanpa role diarahkan ke menunggu-role', async ({ page, request }) => {
  await loginWithoutRole(page, request);
  await page.goto('./');
  await expect(page).toHaveURL(/\/menunggu-role$/);
  await expect(page.getByText('Menunggu penetapan role')).toBeVisible();
});
