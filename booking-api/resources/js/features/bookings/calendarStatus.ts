import type { CalendarDisplayStatus, CalendarEvent } from '@/types/calendar';

export const CALENDAR_STATUS_META: Record<
  CalendarDisplayStatus,
  { color: string; label: string }
> = {
  active: { color: 'var(--status-active)', label: 'Aktif' },
  reservation: { color: 'var(--status-reservation)', label: 'Reservasi' },
  cancelled: { color: 'var(--status-cancelled)', label: 'Dibatalkan' },
  expired: { color: 'var(--status-expired)', label: 'Kedaluwarsa' },
  rejected: { color: 'var(--status-rejected)', label: 'Ditolak' },
  completed: { color: 'var(--status-completed)', label: 'Selesai' },
};

export const CALENDAR_STATUS_ORDER: CalendarDisplayStatus[] = [
  'active',
  'reservation',
  'cancelled',
  'expired',
  'rejected',
  'completed',
];

export const TERMINAL_STATUSES: CalendarDisplayStatus[] = [
  'cancelled',
  'expired',
  'rejected',
];

export const DEFAULT_VISIBLE_STATUSES: CalendarDisplayStatus[] = [
  'active',
  'reservation',
  'completed',
];

export function filterCalendarEvents(
  events: CalendarEvent[],
  visible: CalendarDisplayStatus[],
): CalendarEvent[] {
  const allowed = new Set(visible);
  return events.filter((event) => allowed.has(event.display_status));
}
