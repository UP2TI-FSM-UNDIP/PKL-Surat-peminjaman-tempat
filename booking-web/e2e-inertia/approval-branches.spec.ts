import { expect, test } from '@playwright/test';
import { loginAs } from './helpers/auth';
import { bookingDates } from './helpers/date';
import { createDraftReservation, submitReservation } from './helpers/reservation';
import { approveAs, documentStatus, openFromQueue, switchTo } from './helpers/approval';

function label(base: string) {
  const retry = test.info().retry;
  return retry ? `${base} #${retry}` : base;
}

async function submittedReservation(page: Parameters<typeof loginAs>[0], request: Parameters<typeof createDraftReservation>[0], purpose: string, date: string) {
  const auth = await loginAs(page, 'peminjam');
  const document = await createDraftReservation(request, auth.token, { purpose, date });
  await submitReservation(request, auth.token, document.id, purpose);
  return { token: auth.token, id: document.id };
}

test('SPV mengembalikan pengajuan untuk revisi', async ({ page, request }) => {
  const purpose = label('Revisi Test');
  const doc = await submittedReservation(page, request, purpose, bookingDates(test.info().retry).l);

  await switchTo(page, 'spv-sumberdaya');
  await openFromQueue(page, 'spv-sumberdaya', purpose);
  await page.getByRole('button', { name: 'Revisi' }).click();
  await page.getByLabel('Catatan').fill('Lengkapi susunan acara.');
  await page.getByRole('button', { name: 'Kirim revisi' }).click();
  await expect(page).toHaveURL(/\/spv-sumberdaya$/);

  expect(await documentStatus(request, doc.token, doc.id)).toBe('REVISION');
});

test('SPV menolak pengajuan dengan catatan minimal', async ({ page, request }) => {
  const purpose = label('Tolak Test');
  const doc = await submittedReservation(page, request, purpose, bookingDates(test.info().retry).m);

  await switchTo(page, 'spv-sumberdaya');
  await openFromQueue(page, 'spv-sumberdaya', purpose);
  await page.getByRole('button', { name: 'Tolak' }).click();
  await page.getByLabel('Catatan').fill('pendek');
  await expect(page.getByRole('button', { name: 'Ya, tolak' })).toBeDisabled();
  await page.getByLabel('Catatan').fill('Jadwal tidak sesuai.');
  await page.getByRole('button', { name: 'Ya, tolak' }).click();
  await expect(page).toHaveURL(/\/spv-sumberdaya$/);

  expect(await documentStatus(request, doc.token, doc.id)).toBe('REJECTED');
});

test('approver di luar giliran tidak melihat tombol Tinjau', async ({ page, request }) => {
  const purpose = label('Out Of Turn');
  await submittedReservation(page, request, purpose, bookingDates(test.info().retry).n);

  await switchTo(page, 'manajer-tata-usaha');
  await page.goto('/manajer-tata-usaha');
  await expect(page.getByRole('heading', { name: 'Antrean persetujuan' })).toBeVisible();
  const row = page.getByRole('row').filter({ hasText: purpose });
  await expect(row.getByRole('button', { name: 'Tinjau' })).toHaveCount(0);
});

test('TU mengembalikan pengajuan untuk revisi setelah SPV menyetujui', async ({ page, request }) => {
  const purpose = label('TU Revisi Test');
  const doc = await submittedReservation(page, request, purpose, bookingDates(test.info().retry).q);
  await approveAs(page, 'spv-sumberdaya', purpose);

  await switchTo(page, 'manajer-tata-usaha');
  await openFromQueue(page, 'manajer-tata-usaha', purpose);
  await page.getByRole('button', { name: 'Revisi' }).click();
  await page.getByLabel('Catatan').fill('Perbaiki berkas proposal.');
  await page.getByRole('button', { name: 'Kirim revisi' }).click();
  await expect(page).toHaveURL(/\/manajer-tata-usaha$/);

  expect(await documentStatus(request, doc.token, doc.id)).toBe('REVISION');
});

test('TU menolak pengajuan setelah SPV menyetujui', async ({ page, request }) => {
  const purpose = label('TU Tolak Test');
  const doc = await submittedReservation(page, request, purpose, bookingDates(test.info().retry).r);
  await approveAs(page, 'spv-sumberdaya', purpose);

  await switchTo(page, 'manajer-tata-usaha');
  await openFromQueue(page, 'manajer-tata-usaha', purpose);
  await page.getByRole('button', { name: 'Tolak' }).click();
  await page.getByLabel('Catatan').fill('Dokumen tidak lengkap.');
  await page.getByRole('button', { name: 'Ya, tolak' }).click();
  await expect(page).toHaveURL(/\/manajer-tata-usaha$/);

  expect(await documentStatus(request, doc.token, doc.id)).toBe('REJECTED');

  // Riwayat SPV tetap memuat pengajuan dan detailnya masih dapat dibuka.
  await switchTo(page, 'spv-sumberdaya');
  await page.goto('/spv-sumberdaya/riwayat');
  const row = page.getByRole('row').filter({ hasText: purpose });
  await row.getByRole('button', { name: 'Lihat' }).click();
  await expect(page.getByRole('heading', { name: purpose })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Setujui' })).toHaveCount(0);
});
