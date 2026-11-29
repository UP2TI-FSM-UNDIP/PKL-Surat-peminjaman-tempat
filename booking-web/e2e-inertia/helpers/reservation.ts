import { expect, type APIRequestContext } from '@playwright/test';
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
      ketua_pelaksana_nama: 'Budi',
      ketua_pelaksana_identitas: options.identity ?? '21040120140001',
      ketua_pelaksana_hp: '081234567890',
      expected_participants: null,
      buka_sekat: false,
      intent: 'reservation',
    },
  });
  const match = redirectPath(response).match(/\/peminjam\/pinjam\/([^/]+)\/proposal$/);
  if (!match) throw new Error(`Draft gagal dibuat; redirect ke ${redirectPath(response)}`);
  return { key: match[1] };
}

export function createDraftReservation(request: APIRequestContext, options: DraftOptions) {
  return storeDraft(request, options, [options.date]);
}

export function createTwoSlotDraft(request: APIRequestContext, options: TwoSlotOptions) {
  return storeDraft(request, options, [options.date, options.secondDate]);
}

export async function submitReservation(request: APIRequestContext, key: string, purpose: string): Promise<void> {
  const proposal = await webSubmit(request, 'PUT', `peminjam/pinjam/${key}/proposal`, {
    multipart: {
      'content[event_name]': purpose,
      'content[event_nature]': 'Seminar',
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
    `peminjam/pinjam/${key}/ringkasan`,
  );
  expect(summary.completeness.is_complete, 'proposal belum lengkap setelah PUT').toBeTruthy();

  const submit = await webSubmit(request, 'POST', `peminjam/pinjam/${key}/submit`);
  expect(redirectPath(submit)).toMatch(new RegExp(`/peminjam/pinjam/${key}$`));
}
