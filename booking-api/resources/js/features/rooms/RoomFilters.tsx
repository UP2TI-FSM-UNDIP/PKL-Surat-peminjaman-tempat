import { Users } from 'lucide-react';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Room } from '@/types/room';

export type RoomStatusFilter = Room['status'] | 'all';
export type WeekdayFilter = 'all' | 'yes' | 'no';

export interface RoomFilterState {
  search: string;
  status: RoomStatusFilter;
  capacity: string;
  weekday: WeekdayFilter;
}

export function filterRooms(rooms: Room[], filters: RoomFilterState): Room[] {
  const term = filters.search.toLowerCase();
  return rooms.filter((room) => {
    const matchesSearch =
      room.name.toLowerCase().includes(term) ||
      room.code.toLowerCase().includes(term) ||
      (room.description && room.description.toLowerCase().includes(term));
    const matchesStatus = filters.status === 'all' || room.status === filters.status;
    const capacity = room.capacity || 0;
    const matchesCapacity =
      filters.capacity === 'all' ||
      (filters.capacity === '<20' && capacity < 20) ||
      (filters.capacity === '20-50' && capacity >= 20 && capacity <= 50) ||
      (filters.capacity === '50-100' && capacity > 50 && capacity <= 100) ||
      (filters.capacity === '>100' && capacity > 100);
    const matchesWeekday =
      filters.weekday === 'all' ||
      (filters.weekday === 'yes' && room.is_bookable_weekday) ||
      (filters.weekday === 'no' && !room.is_bookable_weekday);
    return matchesSearch && matchesStatus && matchesCapacity && matchesWeekday;
  });
}

interface Props {
  filters: RoomFilterState;
  onChange: (patch: Partial<RoomFilterState>) => void;
}

const triggerClass = 'h-[38px]! rounded-lg border-gray-200 bg-white text-xs shadow-sm sm:text-sm';

export function RoomFilters({ filters, onChange }: Props) {
  return (
    <div className="flex flex-col items-start gap-4 pt-1 md:flex-row md:items-center">
      <SegmentedControl
        ariaLabel="Filter status ruangan"
        value={filters.status}
        onChange={(status) => onChange({ status: status as RoomStatusFilter })}
        options={[
          { value: 'all', label: 'Semua Status' },
          { value: 'ACTIVE', label: 'Aktif' },
          { value: 'MAINTENANCE', label: 'Maintenance' },
          { value: 'INACTIVE', label: 'Nonaktif' },
        ]}
      />

      <div className="w-full md:w-[200px]">
        <Select value={filters.capacity} onValueChange={(capacity) => onChange({ capacity })}>
          <SelectTrigger className={triggerClass}>
            <div className="flex items-center gap-2">
              <Users className="h-3.5 w-3.5 text-gray-400" />
              <SelectValue placeholder="Kapasitas" />
            </div>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Kapasitas</SelectItem>
            <SelectItem value="<20">Kecil (&lt; 20)</SelectItem>
            <SelectItem value="20-50">Sedang (20 - 50)</SelectItem>
            <SelectItem value="50-100">Besar (50 - 100)</SelectItem>
            <SelectItem value=">100">Sangat Besar (&gt; 100)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="w-full md:w-[200px]">
        <Select value={filters.weekday} onValueChange={(weekday) => onChange({ weekday: weekday as WeekdayFilter })}>
          <SelectTrigger className={triggerClass}>
            <SelectValue placeholder="Flag weekday" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Hari</SelectItem>
            <SelectItem value="yes">Weekday: Ya</SelectItem>
            <SelectItem value="no">Weekday: Tidak</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
