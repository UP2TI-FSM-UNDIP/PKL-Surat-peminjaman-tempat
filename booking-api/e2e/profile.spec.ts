import { expect, test } from '@playwright/test';
import { loginAsProfile } from './helpers/auth';

test('melengkapi profil hanya NIM/NIP dengan nama terkunci dari SSO', async ({ page }) => {
  await loginAsProfile(page);
  await page.goto('/peminjam');

  await expect(page.getByText('Lengkapi Profil Anda')).toBeVisible();

  const dialog = page.getByRole('dialog');
  // Nama berasal dari SSO dan ditampilkan sebagai identitas, bukan input yang bisa diubah.
  await expect(dialog.getByText('E2E Profil Belum Lengkap')).toBeVisible();
  await expect(dialog.getByLabel('Nama lengkap')).toHaveCount(0);
  await expect(dialog.getByPlaceholder('Nama lengkap')).toHaveCount(0);
  await expect(dialog.getByLabel('NIM/NIP')).toBeVisible();
  await expect(dialog.getByPlaceholder(/unit/i)).toHaveCount(0);
  await expect(dialog.getByLabel(/^unit$/i)).toHaveCount(0);

  await dialog.getByLabel('NIM/NIP').fill('21040120140099');
  await dialog.getByRole('button', { name: 'Simpan' }).click();

  // Kalender beranda menambah ?from=&to= rentang grid setelah mount.
  await expect(page).toHaveURL(/\/peminjam\/?(?:\?.*)?$/);
  await expect(page.getByText('Lengkapi Profil Anda')).toBeHidden();
  await expect(page.locator('input[placeholder="Unit"]')).toHaveCount(0);
});
