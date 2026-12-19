import type { Room } from '@/types/room';

export type RoomLabelSource = Pick<Room, 'code' | 'name'>;

const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Label nama ruang untuk ditampilkan di samping chip kode. Prefix
 * "Ruang {kode}" dibuang hanya bila masih ada sisa teks, sehingga
 * "Ruang K203 - Lab Geotermal 2" menjadi "Lab Geotermal 2" sementara
 * "Ruang A101" tetap "Ruang A101" dan tidak pernah kosong.
 */
export function roomNameLabel(room: RoomLabelSource): string | null {
  const name = room.name.trim();
  if (!name || name.toLowerCase() === room.code.toLowerCase()) {
    return name || null;
  }

  const prefix = new RegExp(
    `^Ruang\\s+${escapeRegExp(room.code)}\\b\\s*(?:[-–—:·]\\s*)?`,
    'i',
  );
  const stripped = name.replace(prefix, '').trim();

  return stripped && stripped.toLowerCase() !== room.code.toLowerCase()
    ? stripped
    : name;
}
