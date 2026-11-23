import { describe, expect, it } from 'vitest';
import type { Room } from '@/services/room.service';
import {
  groupRoomsByBuilding,
  roomBuildingLabel,
  roomNameLabel,
  roomSearchValue,
} from './roomDisplay';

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

describe('groupRoomsByBuilding', () => {
  it('mengurutkan gedung dan menaruh ruang tanpa gedung di akhir', () => {
    const groups = groupRoomsByBuilding([
      room({ id: 1, code: 'B101', name: 'Ruang B101', building: 'B' }),
      room({ id: 2, code: 'LE-01', name: 'Lab Elektronika', building: null }),
      room({ id: 3, code: 'A201', name: 'Ruang A201', building: 'A' }),
      room({ id: 4, code: 'A101', name: 'Ruang A101', building: 'A' }),
    ]);

    expect(groups.map((group) => group.label)).toEqual([
      'Gedung A',
      'Gedung B',
      'Lainnya',
    ]);
    expect(groups[0].rooms.map((item) => item.code)).toEqual(['A101', 'A201']);
  });
});

describe('roomBuildingLabel', () => {
  it('memberi label Lainnya untuk ruang tanpa gedung', () => {
    expect(roomBuildingLabel(null)).toBe('Lainnya');
    expect(roomBuildingLabel('A')).toBe('Gedung A');
  });
});

describe('roomSearchValue', () => {
  it('memuat kode, nama, dan gedung agar bisa dicari dari ketiganya', () => {
    const value = roomSearchValue(
      room({ id: 1, code: 'K203', name: 'Ruang K203 - Lab Geotermal 2', building: 'K' }),
    );

    expect(value).toContain('K203');
    expect(value).toContain('Lab Geotermal 2');
    expect(value).toContain('Gedung K');
  });
});
