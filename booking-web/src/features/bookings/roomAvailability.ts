import { addDays, format, parseISO } from 'date-fns';
import type { CalendarDisplayStatus, CalendarEvent } from '@/types/calendar';

/** Status yang benar-benar menempati ruang. */
export const OCCUPYING_STATUSES = [
  'active',
  'process',
  'reservation',
  'completed',
] as const;

export type OccupyingStatus = (typeof OCCUPYING_STATUSES)[number];

/** Urutan prioritas tampilan sel: active > process > reservation > completed. */
const OCCUPYING_PRIORITY: Record<OccupyingStatus, number> = {
  active: 0,
  process: 1,
  reservation: 2,
  completed: 3,
};

export function isOccupyingStatus(
  status: CalendarDisplayStatus,
): status is OccupyingStatus {
  return (OCCUPYING_STATUSES as readonly string[]).includes(status);
}

export function getOccupyingEvents(events: CalendarEvent[]): CalendarEvent[] {
  return events.filter((event) => isOccupyingStatus(event.display_status));
}

export function highestOccupyingStatus(
  events: CalendarEvent[],
): OccupyingStatus | null {
  let best: OccupyingStatus | null = null;
  for (const event of events) {
    if (!isOccupyingStatus(event.display_status)) continue;
    if (
      best === null ||
      OCCUPYING_PRIORITY[event.display_status] < OCCUPYING_PRIORITY[best]
    ) {
      best = event.display_status;
    }
  }
  return best;
}

export function roomDateKey(roomId: number, date: string): string {
  return `${roomId}|${date}`;
}

export interface RoomDayOccupancy {
  status: OccupyingStatus;
  count: number;
  earliestStart: string;
  latestEnd: string;
  events: CalendarEvent[];
}

/** Ringkasan peminjaman yang menempati satu ruang pada satu tanggal. */
export function summarizeOccupancy(
  events: CalendarEvent[],
): RoomDayOccupancy | null {
  const occupying = getOccupyingEvents(events).sort(
    (a, b) =>
      a.start_time.localeCompare(b.start_time) ||
      a.end_time.localeCompare(b.end_time),
  );
  if (occupying.length === 0) return null;

  let earliestStart = occupying[0].start_time;
  let latestEnd = occupying[0].end_time;
  for (const event of occupying) {
    if (event.start_time < earliestStart) earliestStart = event.start_time;
    if (event.end_time > latestEnd) latestEnd = event.end_time;
  }

  return {
    status: highestOccupyingStatus(occupying) as OccupyingStatus,
    count: occupying.length,
    earliestStart: earliestStart.slice(0, 5),
    latestEnd: latestEnd.slice(0, 5),
    events: occupying,
  };
}

/** Kelompokkan peminjaman yang menempati ruang per kunci roomId|tanggal. */
export function groupOccupyingByRoomDate(
  events: CalendarEvent[],
): Map<string, CalendarEvent[]> {
  const grouped = new Map<string, CalendarEvent[]>();
  for (const event of getOccupyingEvents(events)) {
    const key = roomDateKey(event.room.id, event.booking_date);
    const list = grouped.get(key);
    if (list) list.push(event);
    else grouped.set(key, [event]);
  }
  return grouped;
}

/** Daftar tanggal lokal yyyy-MM-dd inklusif dari `from` sampai `to`. */
export function eachDate(from: string, to: string): string[] {
  if (!from || !to || from > to) return [];
  const end = parseISO(to);
  let cursor = parseISO(from);
  if (Number.isNaN(cursor.getTime()) || Number.isNaN(end.getTime())) return [];
  const dates: string[] = [];
  while (cursor <= end) {
    dates.push(format(cursor, 'yyyy-MM-dd'));
    cursor = addDays(cursor, 1);
  }
  return dates;
}

export interface RoomAvailabilityRow<
  T extends { id: number } = { id: number },
> {
  room: T;
  cells: Record<string, RoomDayOccupancy | null>;
  /** Jumlah hari dalam rentang yang sama sekali tidak terisi. */
  emptyDays: number;
  /** Total peminjaman yang menempati ruang pada seluruh rentang. */
  totalBookings: number;
}

export function buildRoomAvailability<T extends { id: number }>(
  rooms: T[],
  events: CalendarEvent[],
  dates: string[],
): { rows: RoomAvailabilityRow<T>[]; emptyRoomCount: number } {
  const grouped = groupOccupyingByRoomDate(events);
  const rows = rooms.map((room) => {
    const cells: Record<string, RoomDayOccupancy | null> = {};
    let emptyDays = 0;
    let totalBookings = 0;
    for (const date of dates) {
      const occupancy = summarizeOccupancy(
        grouped.get(roomDateKey(room.id, date)) ?? [],
      );
      cells[date] = occupancy;
      if (occupancy) totalBookings += occupancy.count;
      else emptyDays += 1;
    }
    return { room, cells, emptyDays, totalBookings };
  });

  return {
    rows,
    emptyRoomCount: rows.filter((row) => row.totalBookings === 0).length,
  };
}

export const TIMELINE_START_MINUTES = 7 * 60;
export const TIMELINE_END_MINUTES = 18 * 60;
export const TIMELINE_STEP_MINUTES = 30;
export const TIMELINE_TOTAL_MINUTES =
  TIMELINE_END_MINUTES - TIMELINE_START_MINUTES;

export function timeToMinutes(value: string): number {
  const [hours, minutes] = value.split(':').map(Number);
  if (!Number.isFinite(hours)) return 0;
  return hours * 60 + (Number.isFinite(minutes) ? minutes : 0);
}

export function minutesToTime(total: number): string {
  const clamped = Math.max(0, total);
  const hours = Math.floor(clamped / 60);
  const minutes = clamped % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export interface TimelineWindow {
  startMin: number;
  endMin: number;
}

/** Jendela linimasa: minimal 07:00–18:00, diperluas ke jam bulat terdekat bila ada booking di luar itu. */
export function getTimelineWindow(events: CalendarEvent[]): TimelineWindow {
  let startMin = TIMELINE_START_MINUTES;
  let endMin = TIMELINE_END_MINUTES;
  for (const event of getOccupyingEvents(events)) {
    const start = timeToMinutes(event.start_time);
    const end = timeToMinutes(event.end_time);
    const roundedStart = Math.floor(start / 60) * 60;
    const roundedEnd = Math.ceil(end / 60) * 60;
    if (roundedStart < startMin) startMin = roundedStart;
    if (roundedEnd > endMin) endMin = roundedEnd;
  }
  return { startMin, endMin };
}

export interface TimelineBlock {
  event: CalendarEvent;
  startMin: number;
  endMin: number;
  /** Posisi relatif dalam persen terhadap jendela linimasa. */
  leftPct: number;
  widthPct: number;
  lane: number;
}

/** Susun blok peminjaman pada linimasa harian, termasuk lajur untuk yang tumpang tindih. */
export function layoutTimelineBlocks(
  events: CalendarEvent[],
  window: TimelineWindow = getTimelineWindow(events),
): {
  blocks: TimelineBlock[];
  lanes: number;
} {
  const totalMinutes = Math.max(1, window.endMin - window.startMin);
  const candidates = getOccupyingEvents(events)
    .map((event) => {
      const startMin = Math.max(
        window.startMin,
        timeToMinutes(event.start_time),
      );
      const endMin = Math.min(window.endMin, timeToMinutes(event.end_time));
      return { event, startMin, endMin };
    })
    .filter((item) => item.endMin > item.startMin)
    .sort(
      (a, b) =>
        a.startMin - b.startMin ||
        a.endMin - b.endMin ||
        a.event.id.localeCompare(b.event.id),
    );

  const laneEnds: number[] = [];
  const blocks: TimelineBlock[] = candidates.map((item) => {
    let lane = laneEnds.findIndex((end) => end <= item.startMin);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(item.endMin);
    } else {
      laneEnds[lane] = item.endMin;
    }
    return {
      ...item,
      lane,
      leftPct:
        ((item.startMin - window.startMin) / totalMinutes) * 100,
      widthPct: ((item.endMin - item.startMin) / totalMinutes) * 100,
    };
  });

  return { blocks, lanes: laneEnds.length };
}
