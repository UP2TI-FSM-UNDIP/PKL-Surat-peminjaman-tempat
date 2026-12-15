import type { CalendarDisplayStatus, CalendarEvent } from '@/types/calendar';

export const CALENDAR_STATUS_META: Record<
  CalendarDisplayStatus,
  { color: string; label: string }
> = {
  active: { color: 'var(--status-approved)', label: 'Disetujui' },
  process: { color: 'var(--status-process)', label: 'Diproses' },
  reservation: { color: '#ec4899', label: 'Reservasi' },
  cancelled: { color: 'var(--status-cancelled)', label: 'Dibatalkan' },
  expired: { color: 'var(--status-expired)', label: 'Kedaluwarsa' },
  rejected: { color: 'var(--status-rejected)', label: 'Ditolak' },
  completed: { color: '#0071e3', label: 'Selesai' },
};

export const CALENDAR_STATUS_ORDER: CalendarDisplayStatus[] = [
  'active',
  'process',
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
  'process',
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
