import { expect, test } from '@playwright/test';
import { loginAs } from './helpers/auth';
import { completeProposal, createDraftReservation, openProposalFromToast } from './helpers/reservation';
import { bookingDates } from './helpers/date';

test('mengisi proposal, validasi inline, lalu submit', async ({ page }) => {
  const dates = bookingDates(test.info().retry);
  await loginAs(page, 'peminjam');
  await page.goto('/peminjam/pinjam/baru');
  await page.getByRole('button', { name: '1 ruang, banyak tanggal' }).click();
  await page.getByLabel('Ruang').click();
  await page.getByRole('option', { name: /F104/ }).click();
  await page.locator('#purpose').fill('Seminar Fase 2');
  await page.getByLabel('Nama organisasi').fill('BEM FSM');
  await page.getByLabel('Nama ketua pelaksana').fill('Budi');
  await page.getByLabel('NIM/NIP/NIDN').fill('21040120140001');
  await page.getByLabel('Nomor HP').fill('081234567890');
  // Satu slot default sudah cukup; isi tanggal langsung.
  await page.getByLabel('Tanggal').nth(0).fill(dates.c);
  await page.getByRole('button', { name: 'Simpan Reservasi' }).click();

  await openProposalFromToast(page);

  // Validasi proposal sekarang inline: field wajib menampilkan pesan saat diajukan.
  await page.getByLabel('Nama kegiatan', { exact: true }).fill('');
  await page.getByRole('button', { name: 'Ajukan Peminjaman' }).click();
  await expect(page.getByText('Wajib diisi').first()).toBeVisible();
  await expect(page.getByText('Proposal PDF wajib diunggah.')).toBeVisible();

  await page.getByLabel('Nama kegiatan', { exact: true }).fill('Seminar Fase 2');
  await page.getByLabel('Bentuk kegiatan', { exact: true }).fill('Offline');
  await page.getByLabel('Tujuan kegiatan', { exact: true }).fill('Belajar');
  await page.getByLabel('Manfaat', { exact: true }).fill('Ilmu');
  await page.getByLabel('Sasaran peserta', { exact: true }).fill('Mahasiswa');
  await page.locator('#proposal').setInputFiles({
    name: 'proposal.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 test'),
  });
  await page.getByRole('button', { name: 'Tambah alat' }).click();
  await page.getByLabel('Nama alat').fill('Proyektor');
  await page.getByLabel('Jumlah alat').fill('2');
  await page.getByRole('button', { name: 'Simpan draf' }).click();
  await expect(page.getByText('proposal.pdf')).toBeVisible();
  await page.getByRole('button', { name: 'Ajukan Peminjaman' }).click();
  await page.getByRole('button', { name: 'Ya, ajukan' }).click();
  await expect(page).toHaveURL(/\/peminjam\/pinjam\/[^/]+$/);
});

for (const { name, errors, message, date } of [
  { name: 'workflow gagal', errors: { submit: 'Approver tidak ditemukan.' }, message: 'Approver tidak ditemukan.', date: 'u' },
  { name: 'tidak berhak mengajukan', errors: { authorization: 'Anda tidak berhak mengajukan dokumen ini.' }, message: 'Anda tidak berhak mengajukan dokumen ini.', date: 'l' },
] as const) {
  test(`submit ${name}: dialog tertutup dan pesan tampil inline seperti main`, async ({ page }) => {
    const dates = bookingDates(test.info().retry);
    const purpose = `Submit Inline ${name}${test.info().retry ? ` #${test.info().retry}` : ''}`;
    await loginAs(page, 'peminjam');
    const { key } = await createDraftReservation(page.request, { purpose, date: dates[date] });
    await completeProposal(page.request, key, purpose);

    // Tiru `back()->withErrors(...)`: respons Inertia halaman proposal yang sama dengan error.
    await page.route(`**/peminjam/pinjam/${key}/submit`, async (route) => {
      const response = await route.fetch({ method: 'GET', url: route.request().url().replace(/\/submit$/, '/proposal') });
      const json = await response.json();
      json.props.errors = errors;
      await route.fulfill({ response, json });
    });

    await page.goto(`/peminjam/pinjam/${key}/proposal`);
    await page.getByRole('button', { name: 'Ajukan Peminjaman' }).click();
    await page.getByRole('button', { name: 'Ya, ajukan' }).click();
    await expect(page.locator('p.text-destructive', { hasText: message })).toBeVisible();
    await expect(page.locator('[data-sonner-toast]', { hasText: message })).toHaveCount(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`/peminjam/pinjam/${key}/proposal$`));
  });
}

test('flash identik berturut-turut tetap tampil sebagai toast', async ({ page }) => {
  const dates = bookingDates(test.info().retry);
  const purpose = `Flash Berulang${test.info().retry ? ` #${test.info().retry}` : ''}`;
  await loginAs(page, 'peminjam');
  const { key } = await createDraftReservation(page.request, { purpose, date: dates.w });

  await page.goto(`/peminjam/pinjam/${key}/proposal`);
  const toasts = page.locator('[data-sonner-toast]').filter({ hasText: 'Proposal disimpan.' });
  await page.getByRole('button', { name: 'Simpan draf' }).click();
  await expect(toasts).toHaveCount(1);
  await page.getByRole('button', { name: 'Simpan draf' }).click();
  await expect(toasts).toHaveCount(2);
});
