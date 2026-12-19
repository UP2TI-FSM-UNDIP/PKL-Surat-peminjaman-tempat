import { describe, expect, it } from 'vitest';
import type { Room } from '@/types/room';
import { roomNameLabel } from './roomDisplay';

const room = (partial: Partial<Room> & Pick<Room, 'id' | 'code' | 'name'>) =>
  ({
    capacity: null,
    status: 'ACTIVE',
    created_at: '2026-01-01',
    updated_at: '2026-01-01',
    ...partial,
  }) as Room;

describe('roomNameLabel', () => {
  it('membuang prefix "Ruang {kode}" yang sudah diwakili chip kode', () => {
    expect(
      roomNameLabel(room({ id: 1, code: 'K203', name: 'Ruang K203 - Lab Geotermal 2' })),
    ).toBe('Lab Geotermal 2');
  });

  it('mempertahankan nama lengkap bila setelah prefix tidak ada sisa teks', () => {
    expect(roomNameLabel(room({ id: 1, code: 'A101', name: 'Ruang A101' }))).toBe(
      'Ruang A101',
    );
  });

  it('mempertahankan nama yang memang tidak memakai prefix kode', () => {
    expect(roomNameLabel(room({ id: 1, code: 'AU-01', name: 'Aula Utama FSM' }))).toBe(
      'Aula Utama FSM',
    );
  });
});
