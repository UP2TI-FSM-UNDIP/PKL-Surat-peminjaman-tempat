// Tipe ruang yang dikirim controller web sebagai props.

export type RoomType = 'KELAS' | 'SIDANG' | 'PENDOPO' | 'STUDIO' | 'LAB' | 'AULA' | 'LAPANGAN' | 'LAINNYA';

export const ROOM_TYPES: RoomType[] = [
  'KELAS',
  'SIDANG',
  'PENDOPO',
  'STUDIO',
  'LAB',
  'AULA',
  'LAPANGAN',
  'LAINNYA',
];

export interface Room {
  id: number;
  name: string;
  code: string;
  capacity: number | null;
  facilities?: string[];
  status: 'ACTIVE' | 'MAINTENANCE' | 'INACTIVE';
  description?: string;
  building?: string | null;
  floor?: string;
  location?: string;
  images?: string[];
  image_url?: string;
  type?: RoomType | null;
  is_bookable_weekday?: boolean;
  weekday_max_end_time?: string | null;
  adjacent_group?: string | null;
  adjacent_position?: number | null;
  created_at: string;
  updated_at: string;
  is_available?: boolean;
}
