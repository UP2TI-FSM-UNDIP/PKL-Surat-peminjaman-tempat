import { useCallback, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import { Search } from 'lucide-react';
import { bookingService } from '@/services/booking.service';
import {
  ROOM_TYPES,
  roomService,
  type Room,
  type RoomType,
} from '@/services/room.service';
import type { CalendarDocument, CalendarEvent } from '@/types/calendar';
import { DateInput } from '@/components/ui/date-input';
import { Input } from '@/components/ui/input';
import { Callout } from '@/components/ui/callout';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { CALENDAR_STATUS_META } from './calendarStatus';
import { DayBookingsModal } from './DayBookingsModal';
import {
  buildRoomAvailability,
  eachDate,
  getTimelineWindow,
  layoutTimelineBlocks,
  minutesToTime,
  OCCUPYING_STATUSES,
  TIMELINE_STEP_MINUTES,
  type OccupyingStatus,
  type RoomAvailabilityRow,
} from './roomAvailability';

const MAX_RANGE_DAYS = 31;

const ROOM_TYPE_LABEL: Record<RoomType, string> = {
  KELAS: 'Kelas',
  SIDANG: 'Sidang',
  PENDOPO: 'Pendopo',
  STUDIO: 'Studio',
  LAB: 'Lab',
  AULA: 'Aula',
  LAPANGAN: 'Lapangan',
  LAINNYA: 'Lainnya',
};

const EMPTY_CELL_STYLE = {
  backgroundColor: 'color-mix(in srgb, var(--status-approved) 10%, white)',
  color: 'var(--status-approved-text)',
};

const thBase =
  'border-b border-r border-border bg-[#f5f5f7] px-3 py-2 text-left font-medium text-muted-foreground';
const tdBase = 'border-b border-r border-border p-1 align-top';

function occupancyStyle(status: OccupyingStatus) {
  const color = CALENDAR_STATUS_META[status].color;
  return {
    backgroundColor: `color-mix(in srgb, ${color} 15%, white)`,
    borderLeft: `3px solid ${color}`,
  };
}

function RoomLabel({ room }: { room: Room }) {
  return (
    <span className='flex min-w-0 flex-col items-start gap-0.5'>
      <span className='rounded-md bg-secondary px-1.5 py-0.5 text-[0.6875rem] font-semibold'>
        {room.code}
      </span>
      <span className='break-words text-[0.75rem] leading-4 font-medium [overflow-wrap:anywhere]'>
        {room.name}
      </span>
    </span>
  );
}

interface RoomAvailabilityMatrixProps {
  onOpenEvent: (
    event: CalendarEvent,
    source: { documents: Record<string, CalendarDocument>; events: CalendarEvent[] },
  ) => void;
  onSelectDate: (date: string) => void;
}

export function RoomAvailabilityMatrix({
  onOpenEvent,
  onSelectDate,
}: RoomAvailabilityMatrixProps) {
  const [today] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | RoomType>('ALL');
  const [onlyEmpty, setOnlyEmpty] = useState(false);
  const [dayList, setDayList] = useState<{ date: string; roomId: number } | null>(
    null,
  );

  const rangeError = useMemo(() => {
    if (!from || !to) return 'Pilih tanggal Dari dan Sampai.';
    const start = parseISO(from);
    const end = parseISO(to);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return 'Format tanggal tidak valid.';
    }
    if (from > to) return 'Tanggal Sampai harus sama atau setelah tanggal Dari.';
    if (differenceInCalendarDays(end, start) + 1 > MAX_RANGE_DAYS) {
      return `Rentang maksimal ${MAX_RANGE_DAYS} hari. Perkecil rentang tanggal.`;
    }
    return null;
  }, [from, to]);

  const maxTo = useMemo(() => {
    if (!from) return undefined;
    const start = parseISO(from);
    if (Number.isNaN(start.getTime())) return undefined;
    return format(addDays(start, MAX_RANGE_DAYS - 1), 'yyyy-MM-dd');
  }, [from]);

  const dates = useMemo(
    () => (rangeError ? [] : eachDate(from, to)),
    [from, to, rangeError],
  );
  const isSingleDay = dates.length === 1;

  const roomsQuery = useQuery({
    queryKey: ['rooms', 'ACTIVE'],
    queryFn: () => roomService.getRooms({ status: 'ACTIVE' }),
  });
  const calendarQuery = useQuery({
    queryKey: ['calendar', 'availability', from, to],
    queryFn: () => bookingService.getCalendar({ from, to }),
    enabled: !rangeError,
    placeholderData: keepPreviousData,
  });

  const rooms = useMemo(() => roomsQuery.data ?? [], [roomsQuery.data]);
  const events = useMemo(
    () => calendarQuery.data?.events ?? [],
    [calendarQuery.data],
  );
  const documents = calendarQuery.data?.documents ?? {};

  const matrix = useMemo(
    () => buildRoomAvailability(rooms, events, dates),
    [rooms, events, dates],
  );

  const q = query.trim().toLowerCase();
  const filteredRows = matrix.rows.filter(({ room }) => {
    if (
      q &&
      !room.code.toLowerCase().includes(q) &&
      !room.name.toLowerCase().includes(q)
    ) {
      return false;
    }
    if (typeFilter !== 'ALL' && room.type !== typeFilter) return false;
    return true;
  });
  const emptyRoomCount = filteredRows.filter(
    (row) => row.totalBookings === 0,
  ).length;
  const visibleRows = onlyEmpty
    ? filteredRows.filter((row) => row.totalBookings === 0)
    : filteredRows;

  const isLoading = roomsQuery.isLoading || calendarQuery.isLoading;
  const isError = roomsQuery.isError || calendarQuery.isError;
  const dayListEvents = dayList
    ? events.filter(
        (event) =>
          event.room.id === dayList.roomId &&
          event.booking_date === dayList.date,
      )
    : [];

  const openDate = (date: string) => {
    if (date < today) return;
    onSelectDate(date);
  };

  const handleFromChange = (next: string) => {
    setFrom(next);
    if (!next) return;
    const start = parseISO(next);
    if (Number.isNaN(start.getTime())) return;
    const limit = format(addDays(start, MAX_RANGE_DAYS - 1), 'yyyy-MM-dd');
    if (to && (to < next || to > limit)) setTo(next);
  };

  const openDayList = (roomId: number, date: string) => {
    setDayList({ roomId, date });
  };

  return (
    <div>
      <div className='mb-4 space-y-3'>
        <div className='flex flex-wrap items-end gap-3'>
          <div className='w-[10.5rem]'>
            <label
              htmlFor='availability-from'
              className='mb-1 block text-[0.75rem] font-medium text-muted-foreground'
            >
              Dari
            </label>
            <DateInput
              id='availability-from'
              value={from}
              onChange={handleFromChange}
              aria-label='Tanggal Dari'
            />
          </div>
          <div className='w-[10.5rem]'>
            <label
              htmlFor='availability-to'
              className='mb-1 block text-[0.75rem] font-medium text-muted-foreground'
            >
              Sampai
            </label>
            <DateInput
              id='availability-to'
              value={to}
              onChange={setTo}
              min={from || undefined}
              max={maxTo}
              aria-label='Tanggal Sampai'
            />
          </div>
          <div className='flex items-center gap-1.5 pb-0.5'>
            <button
              type='button'
              onClick={() => {
                setFrom(today);
                setTo(today);
              }}
              className='inline-flex h-9 items-center rounded-full bg-secondary px-3 text-[0.75rem] font-medium text-foreground transition-colors hover:bg-[#e3e3e8]'
            >
              Hari ini
            </button>
            <button
              type='button'
              onClick={() => {
                setFrom(today);
                setTo(
                  format(addDays(parseISO(today), 6), 'yyyy-MM-dd'),
                );
              }}
              className='inline-flex h-9 items-center rounded-full bg-secondary px-3 text-[0.75rem] font-medium text-foreground transition-colors hover:bg-[#e3e3e8]'
            >
              7 hari
            </button>
          </div>
        </div>

        <div className='flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between'>
          <div className='flex flex-wrap items-center gap-2'>
            <div className='relative w-full sm:w-56'>
              <Search className='pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground' />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder='Cari kode atau nama ruang…'
                aria-label='Cari ruang'
                className='h-9 pl-8 text-[0.8125rem]'
              />
            </div>
            <Select
              value={typeFilter}
              onValueChange={(value) =>
                setTypeFilter(value as 'ALL' | RoomType)
              }
            >
              <SelectTrigger
                aria-label='Filter tipe ruang'
                className='h-9 w-[9.5rem] min-w-0 text-[0.8125rem] data-[size=default]:h-9'
              >
                <SelectValue placeholder='Semua tipe' />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='ALL'>Semua tipe</SelectItem>
                {ROOM_TYPES.map((type) => (
                  <SelectItem key={type} value={type}>
                    {ROOM_TYPE_LABEL[type]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <button
              type='button'
              aria-pressed={onlyEmpty}
              onClick={() => setOnlyEmpty((value) => !value)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[0.8125rem] font-medium transition-colors ${
                onlyEmpty
                  ? 'border-[var(--status-approved)] bg-[color-mix(in_srgb,var(--status-approved)_12%,white)] text-[var(--status-approved-text)]'
                  : 'border-border bg-white text-muted-foreground hover:bg-muted'
              }`}
            >
              <span
                aria-hidden='true'
                className={`size-2 rounded-full ${
                  onlyEmpty
                    ? 'bg-[var(--status-approved)]'
                    : 'border border-muted-foreground/50'
                }`}
              />
              Hanya ruang kosong
            </button>
          </div>

          {!rangeError && !isError && (
            <p className='text-[0.8125rem] font-medium text-[var(--status-approved-text)]'>
              {emptyRoomCount} ruang kosong di seluruh rentang
            </p>
          )}
        </div>

        {rangeError && rangeError !== 'Pilih tanggal Dari dan Sampai.' && (
          <Callout tone='warning'>{rangeError}</Callout>
        )}
      </div>

      {isError && (
        <Callout tone='danger' className='mb-4'>
          Gagal memuat data ketersediaan ruang. Silakan coba lagi.
        </Callout>
      )}

      {!isError && isLoading && (
        <div className='flex min-h-[220px] items-center justify-center rounded-xl border border-dashed border-border text-sm text-muted-foreground'>
          Memuat ketersediaan ruang…
        </div>
      )}

      {!isError && !isLoading && !rangeError && rooms.length === 0 && (
        <div className='flex min-h-[220px] items-center justify-center rounded-xl border border-dashed border-border text-sm text-muted-foreground'>
          Belum ada ruang aktif untuk ditampilkan.
        </div>
      )}

      {!isError && !isLoading && !rangeError && rooms.length > 0 && (
        <>
          <div className='mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.6875rem] text-muted-foreground'>
            {OCCUPYING_STATUSES.map((status) => (
              <span key={status} className='inline-flex items-center gap-1.5'>
                <span
                  className='size-2 rounded-full'
                  style={{
                    backgroundColor: CALENDAR_STATUS_META[status].color,
                  }}
                />
                {CALENDAR_STATUS_META[status].label}
              </span>
            ))}
            {calendarQuery.isFetching && (
              <span className='ml-auto rounded-full bg-white/90 px-2 py-0.5 text-[0.6875rem] shadow-sm'>
                Memuat…
              </span>
            )}
          </div>

          {visibleRows.length === 0 ? (
            <div className='flex min-h-[180px] items-center justify-center rounded-xl border border-dashed border-border text-sm text-muted-foreground'>
              {onlyEmpty
                ? 'Tidak ada ruang kosong pada rentang ini.'
                : 'Tidak ada ruang yang cocok dengan filter.'}
            </div>
          ) : isSingleDay ? (
            <SingleDayTimeline
              rows={visibleRows}
              date={dates[0]}
              today={today}
              events={events}
              onOpenDayList={openDayList}
              onSelectDate={openDate}
            />
          ) : (
            <RangeMatrixTable
              rows={visibleRows}
              dates={dates}
              today={today}
              onOpenDayList={openDayList}
              onSelectDate={openDate}
            />
          )}
        </>
      )}

      <DayBookingsModal
        open={!!dayList}
        onOpenChange={(open) => {
          if (!open) setDayList(null);
        }}
        date={dayList?.date ?? null}
        mode='all'
        events={dayListEvents}
        documents={documents}
        onSelect={(event) => {
          setDayList(null);
          onOpenEvent(event, { documents, events });
        }}
      />
    </div>
  );
}

const ROOM_COL_WIDTH = 120;
const DAY_COL_WIDTH = 104;
const SUMMARY_COL_WIDTH = 88;
const MIN_COL_WIDTH = 64;

/** Pegangan di tepi kanan header untuk menggeser lebar kolom (mouse, sentuh, keyboard). */
function ColumnResizer({
  label,
  width,
  onResize,
}: {
  label: string;
  width: number;
  onResize: (width: number) => void;
}) {
  const roundedWidth = Math.round(width);
  const startDrag = (event: PointerEvent<HTMLSpanElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const handle = event.currentTarget;
    const startX = event.clientX;
    handle.setPointerCapture(event.pointerId);
    const move = (e: globalThis.PointerEvent) =>
      onResize(Math.max(MIN_COL_WIDTH, Math.round(roundedWidth + e.clientX - startX)));
    const stop = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', stop);
      handle.removeEventListener('pointercancel', stop);
      handle.removeEventListener('lostpointercapture', stop);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', stop);
    handle.addEventListener('pointercancel', stop);
    handle.addEventListener('lostpointercapture', stop);
  };
  return (
    <span
      role='separator'
      aria-orientation='vertical'
      aria-label={`Ubah lebar kolom ${label}`}
      aria-valuenow={roundedWidth}
      aria-valuemin={MIN_COL_WIDTH}
      tabIndex={0}
      onPointerDown={startDrag}
      onKeyDown={(event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        onResize(event.key === 'ArrowLeft' ? Math.max(MIN_COL_WIDTH, roundedWidth - 16) : roundedWidth + 16);
      }}
      className='absolute inset-y-0 -right-1.5 z-30 w-3 cursor-col-resize touch-none after:absolute after:inset-y-1.5 after:left-1/2 after:w-0.5 after:-translate-x-1/2 after:rounded-full after:bg-transparent hover:after:bg-[#0071e3]/50 focus-visible:outline-none focus-visible:after:bg-[#0071e3]'
    />
  );
}

function RangeMatrixTable({
  rows,
  dates,
  today,
  onOpenDayList,
  onSelectDate,
}: {
  rows: RoomAvailabilityRow<Room>[];
  dates: string[];
  today: string;
  onOpenDayList: (roomId: number, date: string) => void;
  onSelectDate: (date: string) => void;
}) {
  const [widths, setWidths] = useState<Record<string, number>>({});
  const observerRef = useRef<ResizeObserver | null>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const containerRef = useCallback((node: HTMLDivElement | null) => {
    observerRef.current?.disconnect();
    observerRef.current = null;
    if (!node) return;
    const update = () =>
      setContainerWidth((previous) =>
        previous === node.clientWidth ? previous : node.clientWidth,
      );
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    observerRef.current = observer;
  }, []);

  const roomWidth = widths.room ?? ROOM_COL_WIDTH;
  const summaryWidth = widths.summary ?? SUMMARY_COL_WIDTH;
  const naturalDateWidth = (date: string) => widths[date] ?? DAY_COL_WIDTH;
  const naturalWidth =
    roomWidth +
    summaryWidth +
    dates.reduce((sum, date) => sum + naturalDateWidth(date), 0);
  const extraWidth = Math.max(0, containerWidth - naturalWidth);
  const unsetDates = dates.filter((date) => widths[date] === undefined);
  const dateWidths = new Map<string, number>();
  if (extraWidth > 0 && dates.length > 0) {
    if (unsetDates.length > 0) {
      const share = extraWidth / unsetDates.length;
      dates.forEach((date) => {
        dateWidths.set(
          date,
          widths[date] === undefined
            ? DAY_COL_WIDTH + share
            : naturalDateWidth(date),
        );
      });
    } else {
      const totalDateWidth = dates.reduce(
        (sum, date) => sum + naturalDateWidth(date),
        0,
      );
      dates.forEach((date) => {
        const base = naturalDateWidth(date);
        dateWidths.set(
          date,
          totalDateWidth > 0
            ? base + (extraWidth * base) / totalDateWidth
            : base + extraWidth / dates.length,
        );
      });
    }
  } else {
    dates.forEach((date) => dateWidths.set(date, naturalDateWidth(date)));
  }
  const dateWidthOf = (date: string) => dateWidths.get(date) ?? DAY_COL_WIDTH;
  const tableWidth = naturalWidth + extraWidth;
  const resizer = (key: string, width: number, label: string) => (
    <ColumnResizer
      label={label}
      width={width}
      onResize={(nextWidth) => setWidths((prev) => ({ ...prev, [key]: nextWidth }))}
    />
  );

  return (
    <div ref={containerRef} className='max-w-full overflow-x-auto rounded-xl border border-border'>
      <table
        className='table-fixed border-separate border-spacing-0 text-[0.8125rem]'
        style={{ width: `${tableWidth}px`, minWidth: '100%' }}
      >
        <colgroup>
          <col style={{ width: `${roomWidth}px` }} />
          {dates.map((date) => (
            <col key={date} style={{ width: `${dateWidthOf(date)}px` }} />
          ))}
          <col style={{ width: `${summaryWidth}px` }} />
        </colgroup>
        <thead>
          <tr>
            <th
              scope='col'
              className={`${thBase} sticky left-0 z-20`}
            >
              Ruang
              {resizer('room', roomWidth, 'Ruang')}
            </th>
            {dates.map((date) => (
              <th
                key={date}
                scope='col'
                className={`${thBase} relative z-0 text-center ${
                  date === today ? 'text-foreground' : ''
                }`}
              >
                {format(parseISO(date), 'EEE d', { locale: localeId })}
                {resizer(date, dateWidthOf(date), format(parseISO(date), 'EEEE d MMMM', { locale: localeId }))}
              </th>
            ))}
            <th
              scope='col'
              className='relative z-0 border-b border-border bg-[#f5f5f7] px-3 py-2 text-center font-medium text-muted-foreground'
            >
              Hari kosong
              {resizer('summary', summaryWidth, 'Hari kosong')}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={row.room.id}>
              <th
                scope='row'
                className={`sticky left-0 z-10 border-b border-r border-border px-2 py-2 text-left font-normal ${
                  rowIndex % 2 ? 'bg-[#fafafb]' : 'bg-white'
                }`}
              >
                <RoomLabel room={row.room} />
              </th>
              {dates.map((date) => {
                const occupancy = row.cells[date];
                const isPast = date < today;
                if (!occupancy) {
                  return (
                    <td key={date} className={tdBase}>
                      <button
                        type='button'
                        disabled={isPast}
                        onClick={() => onSelectDate(date)}
                        title={
                          isPast
                            ? 'Tanggal sudah lewat'
                            : 'Ajukan peminjaman pada tanggal ini'
                        }
                        className={`flex min-h-10 w-full items-center justify-center rounded-lg px-2 py-1.5 text-[0.75rem] font-medium transition-shadow ${
                          isPast
                            ? 'cursor-not-allowed opacity-60'
                            : 'hover:ring-2 hover:ring-[color-mix(in_srgb,var(--status-approved)_35%,white)]'
                        }`}
                        style={EMPTY_CELL_STYLE}
                      >
                        Kosong
                      </button>
                    </td>
                  );
                }
                const meta = CALENDAR_STATUS_META[occupancy.status];
                return (
                  <td key={date} className={tdBase}>
                    <button
                      type='button'
                      onClick={() => onOpenDayList(row.room.id, date)}
                      title={`${occupancy.events
                        .map((event) => event.title || 'Tanpa judul')
                        .join(', ')} · ${meta.label}`}
                      className='flex min-h-10 w-full flex-col justify-center rounded-lg px-2 py-1.5 text-left text-[0.75rem] leading-4 transition-shadow hover:ring-2 hover:ring-black/10'
                      style={occupancyStyle(occupancy.status)}
                    >
                      <span className='block font-semibold text-foreground'>
                        {occupancy.count} jadwal
                      </span>
                      <span className='block tabular-nums text-muted-foreground'>
                        {occupancy.earliestStart}–{occupancy.latestEnd}
                      </span>
                    </button>
                  </td>
                );
              })}
              <td className='border-b border-border px-3 py-2 text-center'>
                <span
                  className='inline-flex items-center justify-center rounded-full px-2 py-0.5 text-[0.75rem] font-medium tabular-nums'
                  style={
                    row.emptyDays === dates.length
                      ? EMPTY_CELL_STYLE
                      : { backgroundColor: '#f5f5f7', color: 'var(--muted-foreground)' }
                  }
                >
                  {row.emptyDays}/{dates.length} hari
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SingleDayTimeline({
  rows,
  date,
  today,
  events,
  onOpenDayList,
  onSelectDate,
}: {
  rows: RoomAvailabilityRow<Room>[];
  date: string;
  today: string;
  events: CalendarEvent[];
  onOpenDayList: (roomId: number, date: string) => void;
  onSelectDate: (date: string) => void;
}) {
  const dayEvents = events.filter((event) => event.booking_date === date);
  const window = getTimelineWindow(dayEvents);
  const totalMinutes = Math.max(1, window.endMin - window.startMin);
  const slotCount = Math.max(
    1,
    Math.ceil(totalMinutes / TIMELINE_STEP_MINUTES),
  );
  const timelineMinWidth = Math.max(660, slotCount * 30);
  const hours: number[] = [];
  for (let minute = window.startMin; minute < window.endMin; minute += 60) {
    hours.push(minute);
  }
  const dateSelectable = date >= today;

  const handleTrackClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!dateSelectable) return;
    if ((event.target as HTMLElement).closest('button')) return;
    onSelectDate(date);
  };

  return (
    <div className='max-w-full overflow-x-auto rounded-xl border border-border'>
      <div className='min-w-max'>
        <div className='flex border-b border-border bg-[#f5f5f7]'>
          <div
            className={`${thBase} sticky left-0 z-20 w-28 min-w-28 border-b-0 sm:w-40 sm:min-w-40 bg-[#f5f5f7]`}
          >
            Ruang
          </div>
          <div
            className='relative h-9 flex-1'
            style={{ minWidth: `${timelineMinWidth}px` }}
          >
            {hours.map((minute) => (
              <span
                key={minute}
                className='absolute top-1/2 -translate-y-1/2 pl-1 text-[0.6875rem] tabular-nums text-muted-foreground'
                style={{
                  left: `${((minute - window.startMin) / totalMinutes) * 100}%`,
                }}
              >
                {minutesToTime(minute)}
              </span>
            ))}
          </div>
        </div>

        {rows.map((row) => {
          const roomEvents = dayEvents.filter(
            (event) => event.room.id === row.room.id,
          );
          const { blocks, lanes } = layoutTimelineBlocks(roomEvents, window);
          const trackHeight = Math.max(52, lanes * 28 + 12);
          return (
            <div
              key={row.room.id}
              className='flex border-b border-border last:border-b-0'
            >
              <div className='sticky left-0 z-10 flex w-28 min-w-28 items-start sm:w-40 sm:min-w-40 border-r border-border bg-white px-3 py-2'>
                <RoomLabel room={row.room} />
              </div>
              <div
                className={`relative flex-1 self-stretch ${dateSelectable ? 'cursor-pointer' : ''}`}
                style={{
                  minWidth: `${timelineMinWidth}px`,
                  minHeight: `${trackHeight}px`,
                  backgroundColor:
                    'color-mix(in srgb, var(--status-approved) 6%, white)',
                }}
                onClick={handleTrackClick}
                title={
                  dateSelectable
                    ? 'Klik area kosong untuk mengajukan peminjaman'
                    : undefined
                }
              >
                <div
                  aria-hidden='true'
                  className='pointer-events-none absolute inset-0 flex'
                >
                  {Array.from({ length: slotCount }, (_, index) => (
                    <div
                      key={index}
                      className='flex-1 border-r border-black/[0.05] last:border-r-0'
                    />
                  ))}
                </div>
                {blocks.map((block) => {
                  const meta =
                    CALENDAR_STATUS_META[block.event.display_status];
                  const startLabel = block.event.start_time.slice(0, 5);
                  const endLabel = block.event.end_time.slice(0, 5);
                  const label =
                    block.event.title || `${startLabel}–${endLabel}`;
                  return (
                    <button
                      key={block.event.id}
                      type='button'
                      onClick={() => onOpenDayList(row.room.id, date)}
                      title={`${startLabel}–${endLabel} · ${label} · ${meta.label}`}
                      className='absolute overflow-hidden rounded-md px-1.5 text-left text-[0.6875rem] font-medium leading-none text-foreground shadow-sm transition-shadow hover:ring-2 hover:ring-black/10'
                      style={{
                        left: `${block.leftPct}%`,
                        width: `${block.widthPct}%`,
                        top: `${block.lane * 28 + 6}px`,
                        height: '22px',
                        backgroundColor: `color-mix(in srgb, ${meta.color} 20%, white)`,
                        borderLeft: `3px solid ${meta.color}`,
                      }}
                    >
                      <span className='block truncate leading-[19px]'>
                        {label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
