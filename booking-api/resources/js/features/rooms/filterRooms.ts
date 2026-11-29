import type { RoomFilterState } from '@/features/rooms/RoomFilters';
import type { Room } from '@/types/room';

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
