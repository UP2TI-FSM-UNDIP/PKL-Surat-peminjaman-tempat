import { expect, test } from '@playwright/test';
import { loginAs } from './helpers/auth';
import { bookingDates } from './helpers/date';
import { approveAs, switchTo } from './helpers/approval';
import { trackPageErrors } from './helpers/page';

test('rantai Staff Akademik → Supervisor Akademik → Wakil Dekan 1 menyetujui pengajuan', async ({ page }) => {
  const assertNoPageErrors = trackPageErrors(page);
  const dates = bookingDates(test.info().retry);
  const suffix = test.info().retry ? ` #${test.info().retry}` : '';
  const purpose = `Approval Test${suffix}`;

  await loginAs(page, 'peminjam');
  await page.goto('/peminjam/pinjam/baru');
  await page.getByRole('button', { name: '1 ruang, banyak tanggal' }).click();
  await page.getByLabel('Ruang').click();
  await page.getByRole('option', { name: /F104/ }).click();
  await page.locator('#purpose').fill(purpose);
  await page.getByLabel('Nama organisasi').fill('BEM FSM');
  await page.getByLabel('Nama ketua pelaksana').fill('Budi');
  await page.getByLabel('NIM/NIP/NIDN').fill('21040120140001');
  await page.getByLabel('Nomor HP').fill('081234567890');
  // Satu slot default sudah cukup; isi tanggal langsung.
  await page.getByLabel('Tanggal').nth(0).fill(dates.e);
  await page.getByRole('button', { name: 'Simpan Reservasi' }).click();

  await expect(page).toHaveURL(/\/peminjam\/pinjam\/[^/]+\/proposal$/);
  await expect(page.getByRole('heading', { name: 'Proposal Kegiatan' })).toBeVisible();
  await page.getByLabel('Nama kegiatan', { exact: true }).fill(purpose);
  await page.getByLabel('Bentuk kegiatan', { exact: true }).fill('Offline');
  await page.getByLabel('Tujuan kegiatan', { exact: true }).fill('Belajar');
  await page.getByLabel('Manfaat', { exact: true }).fill('Ilmu');
  await page.getByLabel('Sasaran peserta', { exact: true }).fill('Mahasiswa');
  await page.locator('#proposal').setInputFiles({
    name: 'proposal.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 test'),
  });
  await page.getByRole('button', { name: 'Simpan draf' }).click();
  await expect(page.getByText('Proposal PDF tersimpan')).toBeVisible();
  await page.getByRole('button', { name: 'Lanjut ke ringkasan' }).click();
  await expect(page).toHaveURL(/\/ringkasan$/);
  await page.getByRole('button', { name: 'Ajukan Peminjaman' }).click();
  await page.getByRole('button', { name: 'Ya, ajukan' }).click();
  await expect(page).toHaveURL(/\/peminjam\/pinjam\/[^/]+$/);

  for (const role of ['staff-akademik', 'spv-akademik', 'wadek1'] as const) {
    await approveAs(page, role, purpose);
    await expect(page.getByText('Keputusan tersimpan.')).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: purpose })).toHaveCount(0);
  }

  // Riwayat approver terakhir memuat keputusan.
  await page.goto('/wadek1/riwayat');
  const decided = page.getByRole('row').filter({ hasText: purpose });
  await expect(decided.getByText('Disetujui')).toBeVisible();

  await switchTo(page, 'peminjam');
  await page.goto('/peminjam/pinjam');
  await page
    .getByRole('row')
    .filter({ hasText: purpose })
    .getByRole('button', { name: 'Lihat' })
    .click();
  await expect(page.getByText('Disetujui', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Bukti peminjaman', { exact: false }).first()).toBeVisible();
  await expect(page.getByRole('img', { name: /^QR / })).toBeVisible();
  await expect(page.getByText('Surat Peminjaman')).toHaveCount(0);
  await expect(page.getByText('Tanda Tangan')).toHaveCount(0);

  assertNoPageErrors();
});
