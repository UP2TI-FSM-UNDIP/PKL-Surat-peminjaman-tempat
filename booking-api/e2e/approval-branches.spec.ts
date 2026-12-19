import { expect, test, type APIRequestContext } from '@playwright/test';
import { loginAs } from './helpers/auth';
import { bookingDates } from './helpers/date';
import { createDraftReservation, submitReservation } from './helpers/reservation';
import { approveAs, documentStatus, openFromQueue, switchTo } from './helpers/approval';

function label(base: string) {
  const retry = test.info().retry;
  return retry ? `${base} #${retry}` : base;
}

/** Setup sebagai peminjam lewat context `request`, sehingga `page` bebas berganti user. */
async function submittedReservation(request: APIRequestContext, purpose: string, date: string) {
  await loginAs(request, 'peminjam');
  const document = await createDraftReservation(request, { purpose, date });
  await submitReservation(request, document.key, purpose);
  return document;
}

test('Staff Akademik mengembalikan pengajuan untuk revisi', async ({ page, request }) => {
  const purpose = label('Revisi Test');
  const doc = await submittedReservation(request, purpose, bookingDates(test.info().retry).l);

  await switchTo(page, 'staff-akademik');
  await openFromQueue(page, 'staff-akademik', purpose);
  await page.getByRole('button', { name: 'Revisi' }).click();
  await page.getByLabel('Catatan').fill('Lengkapi susunan acara.');
  await page.getByRole('button', { name: 'Kirim revisi' }).click();
  await expect(page).toHaveURL(/\/staff-akademik$/);

  expect(await documentStatus(request, doc.key)).toBe('REVISION');
});

test('Staff Akademik menolak pengajuan dengan catatan minimal', async ({ page, request }) => {
  const purpose = label('Tolak Test');
  const doc = await submittedReservation(request, purpose, bookingDates(test.info().retry).m);

  await switchTo(page, 'staff-akademik');
  await openFromQueue(page, 'staff-akademik', purpose);
  await page.getByRole('button', { name: 'Tolak' }).click();
  await page.getByLabel('Catatan').fill('pendek');
  await expect(page.getByRole('button', { name: 'Ya, tolak' })).toBeDisabled();
  await page.getByLabel('Catatan').fill('Jadwal tidak sesuai.');
  await page.getByRole('button', { name: 'Ya, tolak' }).click();
  await expect(page).toHaveURL(/\/staff-akademik$/);

  expect(await documentStatus(request, doc.key)).toBe('REJECTED');
});

test('approver di luar giliran tidak melihat tombol Tinjau', async ({ page, request }) => {
  const purpose = label('Out Of Turn');
  await submittedReservation(request, purpose, bookingDates(test.info().retry).n);

  await switchTo(page, 'spv-akademik');
  await page.goto('/spv-akademik');
  await expect(page.getByRole('heading', { name: 'Antrean persetujuan' })).toBeVisible();
  const row = page.getByRole('row').filter({ hasText: purpose });
  await expect(row.getByRole('button', { name: 'Tinjau' })).toHaveCount(0);
});

test('Supervisor Akademik mengembalikan pengajuan untuk revisi setelah Staff Akademik menyetujui', async ({ page, request }) => {
  const purpose = label('TU Revisi Test');
  const doc = await submittedReservation(request, purpose, bookingDates(test.info().retry).q);
  await approveAs(page, 'staff-akademik', purpose);

  await switchTo(page, 'spv-akademik');
  await openFromQueue(page, 'spv-akademik', purpose);
  await page.getByRole('button', { name: 'Revisi' }).click();
  await page.getByLabel('Catatan').fill('Perbaiki berkas proposal.');
  await page.getByRole('button', { name: 'Kirim revisi' }).click();
  await expect(page).toHaveURL(/\/spv-akademik$/);

  expect(await documentStatus(request, doc.key)).toBe('REVISION');
});

test('Supervisor Akademik menolak pengajuan setelah Staff Akademik menyetujui', async ({ page, request }) => {
  const purpose = label('TU Tolak Test');
  const doc = await submittedReservation(request, purpose, bookingDates(test.info().retry).r);
  await approveAs(page, 'staff-akademik', purpose);

  await switchTo(page, 'spv-akademik');
  await openFromQueue(page, 'spv-akademik', purpose);
  await page.getByRole('button', { name: 'Tolak' }).click();
  await page.getByLabel('Catatan').fill('Dokumen tidak lengkap.');
  await page.getByRole('button', { name: 'Ya, tolak' }).click();
  await expect(page).toHaveURL(/\/spv-akademik$/);

  expect(await documentStatus(request, doc.key)).toBe('REJECTED');

  // Riwayat Staff Akademik tetap memuat pengajuan dan detailnya masih dapat dibuka.
  await switchTo(page, 'staff-akademik');
  await page.goto('/staff-akademik/riwayat');
  const row = page.getByRole('row').filter({ hasText: purpose });
  await row.getByRole('button', { name: 'Lihat' }).click();
  await expect(page.getByRole('heading', { name: purpose })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Setujui' })).toHaveCount(0);
});
