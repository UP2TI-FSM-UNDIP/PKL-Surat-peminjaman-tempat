import { expect, test } from '@playwright/test';
import { loginAs } from './helpers/auth';
import { inertiaProps, webSubmit } from './helpers/web';

type PolicySnapshot = {
  name: string;
  min_booking_days: number;
  max_dates_per_room: number;
  max_rooms_per_date: number;
  max_total_room_hours: number;
  tiers: Array<{ min_days_before: number; deadline_offset: number; label: string | null }>;
};

test('admin menyimpan policy, melihat audit, dan menghitung ulang', async ({ page }) => {
  await loginAs(page, 'admin');
  const { policy: original } = await inertiaProps<{ policy: PolicySnapshot }>(page.request, 'admin/kebijakan-peminjaman');

  try {
    await page.goto('/admin/kebijakan-peminjaman');
    await page.getByLabel('Label tier 1').fill('E2E Audit');
    await page.getByRole('button', { name: 'Simpan', exact: true }).click();
    await expect(page.getByText('Kebijakan berlaku untuk reservasi baru.')).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Diperbarui' }).first()).toBeVisible();

    await page.getByRole('button', { name: 'Hitung ulang kebijakan' }).click();
    await expect(page.getByText(/dokumen DRAFT\/REVISION akan diperbarui/)).toBeVisible();
  } finally {
    const payload = {
      name: original.name,
      min_booking_days: original.min_booking_days,
      max_dates_per_room: original.max_dates_per_room,
      max_rooms_per_date: original.max_rooms_per_date,
      max_total_room_hours: original.max_total_room_hours,
      tiers: original.tiers.map((tier) => ({
        min_days_before: tier.min_days_before,
        deadline_offset: tier.deadline_offset,
        label: tier.label,
      })),
    };
    const restore = await webSubmit(page.request, 'PUT', 'admin/kebijakan-peminjaman', { data: payload });
    expect(restore.status()).toBe(302);
    // Validasi gagal juga 302 (back()); flash success membuktikan kebijakan benar-benar tersimpan.
    const { flash } = await inertiaProps<{ flash: { success: string | null } }>(page.request, 'admin/kebijakan-peminjaman');
    expect(flash.success).toBe('Kebijakan berlaku untuk reservasi baru.');
  }
});

test('admin menambah, mengubah, lalu menghapus ruang uji', async ({ page }) => {
  await loginAs(page, 'admin');
  const code = `E2E-01-${test.info().retry}`;

  const findRoom = async () => {
    const { rooms } = await inertiaProps<{ rooms: Array<{ id: number; code: string }> }>(page.request, 'admin/rooms');
    return rooms.find((item) => item.code === code);
  };

  const stale = await findRoom();
  if (stale) await webSubmit(page.request, 'DELETE', `admin/rooms/${stale.id}`);

  try {
    await page.goto('/admin/rooms');
    await page.getByRole('button', { name: 'Tambah Ruang' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Kode ruangan').fill(code);
    await dialog.getByLabel('Nama ruangan').fill('Ruang E2E');
    await dialog.getByLabel('Kapasitas', { exact: true }).fill('30');
    await dialog.getByLabel('Boleh dipinjam Senin–Jumat').check();
    await dialog.getByLabel('Grup sekat').click();
    await page.getByRole('option', { name: /Buat grup baru/ }).click();
    await dialog.getByLabel('Nama grup baru').fill('E2E');
    await dialog.getByRole('button', { name: 'Tambah', exact: true }).click();
    await expect(dialog).toBeHidden();

    const row = page.getByRole('row').filter({ has: page.getByRole('cell', { name: code, exact: true }) });
    await expect(row).toBeVisible();
    await expect(row.getByText('Weekday')).toBeVisible();

    await row.getByRole('button').nth(1).click();
    const edit = page.getByRole('dialog');
    await edit.getByLabel('Nama ruangan').fill('Ruang E2E Ganti');
    await edit.getByRole('button', { name: 'Simpan', exact: true }).click();
    await expect(edit).toBeHidden();
    await expect(row.getByRole('cell', { name: 'Ruang E2E Ganti' })).toBeVisible();

    await row.getByRole('button').nth(2).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Hapus' }).click();
    await expect(page.getByRole('cell', { name: code, exact: true })).toHaveCount(0);
  } finally {
    const created = await findRoom();
    if (created) await webSubmit(page.request, 'DELETE', `admin/rooms/${created.id}`);
  }
});

test('admin menambah dan menghapus unit uji', async ({ page }) => {
  const code = `E2E-UNIT-${test.info().retry}`;
  await loginAs(page, 'admin');
  await page.goto('/admin/units');
  await expect(page.getByRole('heading', { name: 'Manajemen Unit' })).toBeVisible();

  await page.getByRole('button', { name: 'Tambah Unit' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nama unit').fill('Unit E2E');
  await dialog.getByLabel('Kode unit').fill(code);
  await dialog.getByRole('button', { name: 'Tambah', exact: true }).click();
  await expect(dialog).toBeHidden();

  await page.getByPlaceholder('Cari unit...').fill(code);
  const row = page.getByRole('row').filter({ hasText: 'Unit E2E' });
  await expect(row).toBeVisible();

  await row.getByRole('button').nth(0).click();
  await expect(page.getByRole('dialog').getByText('Belum ada pengguna.')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Tutup' }).first().click();

  await row.getByRole('button').nth(2).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Hapus' }).click();
  await expect(page.getByRole('row').filter({ hasText: 'Unit E2E' })).toHaveCount(0);
});

test('admin membuka pengguna dan alur', async ({ page }) => {
  await loginAs(page, 'admin');
  await page.goto('/admin/users');
  await expect(page.getByRole('heading', { name: 'Manajemen Pengguna' })).toBeVisible();
  await page.getByPlaceholder('Cari user...').fill('admin@fsm.undip.ac.id');
  await expect(page).toHaveURL(/search=admin%40fsm\.undip\.ac\.id/);
  await expect(page.getByRole('cell', { name: 'admin@fsm.undip.ac.id' })).toBeVisible();
  await page.getByRole('button', { name: 'Lihat detail' }).first().click();
  await expect(page.getByText('Terdaftar')).toBeVisible();

  await page.goto('/admin/workflows');
  await expect(page.getByRole('heading', { name: 'Manajemen Alur' })).toBeVisible();
  await page.getByTitle('View').first().click();
  await expect(page.getByRole('dialog').getByText('Tahapan')).toBeVisible();
});
