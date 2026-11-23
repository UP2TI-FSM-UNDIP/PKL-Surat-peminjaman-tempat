import type { Room } from '@/services/room.service';

export const OTHER_BUILDING_LABEL = 'Lainnya';

export type RoomLabelSource = Pick<Room, 'code' | 'name'> & {
  building?: string | null;
};

export interface RoomGroup {
  building: string;
  label: string;
  rooms: Room[];
}

export function roomBuildingLabel(building?: string | null): string {
  return building ? `Gedung ${building}` : OTHER_BUILDING_LABEL;
}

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

/** Nilai pencarian cmdk: kode, nama, dan gedung sekaligus. */
export function roomSearchValue(room: RoomLabelSource): string {
  return [
    room.code,
    room.name,
    roomNameLabel(room),
    roomBuildingLabel(room.building),
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * Kelompokkan ruang per gedung. Gedung diurutkan alfabetis dan "Lainnya"
 * selalu di akhir; ruang di dalam grup diurutkan menurut kode.
 */
export function groupRoomsByBuilding(rooms: Room[]): RoomGroup[] {
  const groups = new Map<string, Room[]>();

  for (const room of rooms) {
    const key = room.building ?? '';
    const list = groups.get(key) ?? [];
    list.push(room);
    groups.set(key, list);
  }

  return [...groups.entries()]
    .sort(([left], [right]) => {
      if (left === right) return 0;
      if (!left) return 1;
      if (!right) return -1;
      return left.localeCompare(right);
    })
    .map(([building, list]) => ({
      building,
      label: roomBuildingLabel(building),
      rooms: [...list].sort((left, right) =>
        left.code.localeCompare(right.code, undefined, { numeric: true }),
      ),
    }));
}
