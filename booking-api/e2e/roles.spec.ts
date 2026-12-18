import { expect, test } from '@playwright/test';
import { loginAs, loginWithoutRole } from './helpers/auth';

// Approver dan admin juga meminjam; approver mendarat di beranda peminjam (RoleHome).
const cases = [
  ['admin', '/admin'],
  ['staff-akademik', '/peminjam'],
  ['spv-akademik', '/peminjam'],
  ['wadek1', '/peminjam'],
  ['spv-sumberdaya', '/peminjam'],
  ['peminjam', '/peminjam'],
  ['dosen', '/peminjam'],
] as const;

for (const [role, path] of cases) {
  test(`role ${role} mendarat di ${path}`, async ({ page }) => {
    await loginAs(page, role);
    await page.goto('/');
    await expect(page).toHaveURL(new RegExp(`${path.replace(/\//g, '\\/')}\\/?(?:\\?.*)?$`));
  });
}

test('user tanpa role diarahkan ke menunggu-role', async ({ page }) => {
  await loginWithoutRole(page);
  await page.goto('/');
  await expect(page).toHaveURL(/\/menunggu-role$/);
  await expect(page.getByText('Menunggu penetapan role')).toBeVisible();
});
