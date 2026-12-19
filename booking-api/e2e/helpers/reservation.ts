import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { inertiaProps, redirectPath, webSubmit } from './web';

interface DraftOptions {
  purpose: string;
  date: string;
  roomCode?: string;
  identity?: string;
}

interface TwoSlotOptions extends DraftOptions {
  secondDate: string;
}

async function findRoomId(request: APIRequestContext, code: string): Promise<number> {
  const { rooms } = await inertiaProps<{ rooms: Array<{ id: number; code: string }> }>(request, 'peminjam/pinjam/baru');
  const room = rooms.find((item) => item.code === code);
  if (!room) throw new Error(`Ruangan ${code} tidak ditemukan`);
  return room.id;
}

async function storeDraft(
  request: APIRequestContext,
  options: DraftOptions,
  dates: string[],
): Promise<{ key: string }> {
  const roomId = await findRoomId(request, options.roomCode ?? 'F104');
  const response = await webSubmit(request, 'POST', 'peminjam/pinjam', {
    data: {
      mode: 'one_room_many_dates',
      slots: dates.map((date) => ({ room_id: roomId, booking_date: date, start_time: '09:00', end_time: '11:00' })),
      purpose: options.purpose,
      nama_organisasi: 'BEM FSM',
      ketua_pelaksana_nama: 'Budi',
      ketua_pelaksana_identitas: options.identity ?? '21040120140001',
      ketua_pelaksana_hp: '081234567890',
      expected_participants: null,
      buka_sekat: false,
      intent: 'reservation',
    },
  });
  const path = redirectPath(response);
  if (path !== '/peminjam/pinjam') throw new Error(`Draft gagal dibuat; redirect ke ${path}`);
  // Key reservasi baru dibawa flash `created` ke halaman daftar pengajuan.
  const { flash } = await inertiaProps<{ flash: { created: string | null } }>(request, 'peminjam/pinjam');
  if (!flash.created) throw new Error('Flash created tidak ada setelah menyimpan draft');
  return { key: flash.created };
}

export function createDraftReservation(request: APIRequestContext, options: DraftOptions) {
  return storeDraft(request, options, [options.date]);
}

export function createTwoSlotDraft(request: APIRequestContext, options: TwoSlotOptions) {
  return storeDraft(request, options, [options.date, options.secondDate]);
}

export async function completeProposal(request: APIRequestContext, key: string, purpose: string): Promise<void> {
  const proposal = await webSubmit(request, 'PUT', `peminjam/pinjam/${key}/proposal`, {
    multipart: {
      'content[event_name]': purpose,
      'content[event_form]': 'Offline',
      'content[objectives]': 'Belajar',
      'content[benefits]': 'Ilmu',
      'content[target_audience]': 'Mahasiswa',
      proposal: { name: 'proposal.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 test') },
    },
  });
  // Validasi gagal juga 302 (back()), jadi pastikan proposal benar-benar lengkap.
  expect(proposal.status()).toBe(302);
  const { summary } = await inertiaProps<{ summary: { completeness: { is_complete: boolean } } }>(
    request,
    `peminjam/pinjam/${key}/proposal`,
  );
  expect(summary.completeness.is_complete, 'proposal belum lengkap setelah PUT').toBeTruthy();
}

export async function submitReservation(request: APIRequestContext, key: string, purpose: string): Promise<void> {
  await completeProposal(request, key, purpose);

  const submit = await webSubmit(request, 'POST', `peminjam/pinjam/${key}/submit`);
  expect(redirectPath(submit)).toMatch(new RegExp(`/peminjam/pinjam/${key}$`));
}

/** Setelah Simpan Reservasi: daftar pengajuan + toast, lalu buka proposal lewat aksi toast. */
export async function openProposalFromToast(page: Page): Promise<void> {
  await expect(page).toHaveURL(/\/peminjam\/pinjam(?:\?.*)?$/);
  await expect(page.getByText('Reservasi berhasil disimpan.')).toBeVisible();
  await page.getByRole('button', { name: 'Lengkapi proposal' }).click();
  await expect(page).toHaveURL(/\/peminjam\/pinjam\/[^/]+\/proposal$/);
  await expect(page.getByRole('heading', { name: 'Proposal Kegiatan' })).toBeVisible();
}
