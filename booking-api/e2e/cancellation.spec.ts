import { expect, test } from '@playwright/test';
import { loginAs } from './helpers/auth';
import { openProposalFromToast } from './helpers/reservation';
import { bookingDates } from './helpers/date';
import { approveAs, documentStatus, switchTo } from './helpers/approval';
import { createDraftReservation, submitReservation } from './helpers/reservation';

test('pembatalan reservasi mengubah status dan membatalkan booking', async ({ page }) => {
  const dates = bookingDates(test.info().retry);
  await loginAs(page, 'peminjam');
  await page.goto('/peminjam/pinjam/baru');
  await page.getByRole('button', { name: '1 ruang, banyak tanggal' }).click();
  await page.getByLabel('Ruang').click();
  await page.getByRole('option', { name: /F104/ }).click();
  await page.locator('#purpose').fill('Batal Test');
  await page.getByLabel('Nama organisasi').fill('BEM FSM');
  await page.getByLabel('Nama ketua pelaksana').fill('Budi');
  await page.getByLabel('NIM/NIP/NIDN').fill('21040120140001');
  await page.getByLabel('Nomor HP').fill('081234567890');
  // Satu slot default sudah cukup; isi tanggal langsung.
  await page.getByLabel('Tanggal').nth(0).fill(dates.d);
  await page.getByRole('button', { name: 'Simpan Reservasi' }).click();

  await openProposalFromToast(page);

  await page.getByRole('link', { name: 'Lihat detail' }).click();
  await expect(page).toHaveURL(/\/peminjam\/pinjam\/[^/]+\/?$/);
  await expect(page.getByRole('heading', { name: 'Batal Test' })).toBeVisible();
  await expect(page.getByText('Draft', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Batalkan' }).click();
  await page.getByLabel('Alasan (opsional)').fill('Jadwal berubah');
  await page.getByRole('button', { name: 'Ya, batalkan' }).click();
  await expect(page.locator('h1').locator('..').getByText('Dibatalkan', { exact: true })).toBeVisible();
});

test('SPV Sumber Daya membatalkan peminjaman yang sudah disetujui', async ({ page, request }) => {
  const suffix = test.info().retry ? ` #${test.info().retry}` : '';
  const purpose = `SPV Batal Test${suffix}`;
  await loginAs(request, 'peminjam');
  const doc = await createDraftReservation(request, { purpose, date: bookingDates(test.info().retry).p });
  await submitReservation(request, doc.key, purpose);
  for (const role of ['staff-akademik', 'spv-akademik', 'wadek1'] as const) {
    await approveAs(page, role, purpose);
  }
  expect(await documentStatus(request, doc.key)).toBe('APPROVED');

  await switchTo(page, 'spv-sumberdaya');
  await page.goto('/spv-sumberdaya');
  await expect(page.getByRole('heading', { name: 'Batalkan Peminjaman' })).toBeVisible();
  await page.getByRole('row').filter({ hasText: purpose }).getByRole('button', { name: 'Tinjau' }).click();
  await expect(page.getByRole('heading', { name: purpose })).toBeVisible();

  await page.getByRole('button', { name: 'Batalkan' }).click();
  const dialog = page.getByRole('dialog', { name: 'Batalkan peminjaman?' });
  await expect(dialog.getByRole('button', { name: 'Ya, batalkan' })).toBeDisabled();
  // Menutup dialog mengosongkan alasan.
  await dialog.getByLabel('Alasan pembatalan').fill('Sementara');
  await dialog.getByRole('button', { name: 'Batal', exact: true }).click();
  await page.getByRole('button', { name: 'Batalkan' }).click();
  await expect(dialog.getByLabel('Alasan pembatalan')).toHaveValue('');

  await dialog.getByLabel('Alasan pembatalan').fill('Ruang dipakai acara fakultas');
  await dialog.getByRole('button', { name: 'Ya, batalkan' }).click();
  await expect(page).toHaveURL(/\/spv-sumberdaya$/);
  await expect(page.getByRole('row').filter({ hasText: purpose })).toHaveCount(0);
  expect(await documentStatus(request, doc.key)).toBe('CANCELLED');
});

test('pembatalan yang ditolak server menampilkan toast error dan menutup dialog', async ({ page }) => {
  const dates = bookingDates(test.info().retry);
  const purpose = `Batal Gagal${test.info().retry ? ` #${test.info().retry}` : ''}`;
  await loginAs(page, 'peminjam');
  const { key } = await createDraftReservation(page.request, { purpose, date: dates.v });

  await page.goto(`/peminjam/pinjam/${key}`);
  await page.getByRole('button', { name: 'Batalkan' }).click();
  // Alasan > 500 karakter ditolak validasi server (422 Inertia).
  await page.getByLabel('Alasan (opsional)').fill('x'.repeat(501));
  await page.getByRole('button', { name: 'Ya, batalkan' }).click();
  await expect(page.getByText(/reason|alasan/i).filter({ hasText: '500' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText('Draft', { exact: true })).toBeVisible();
});
