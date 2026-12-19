import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { router } from '@inertiajs/react';
import type { DatesSetArg, EventClickArg, EventContentArg, EventInput } from '@fullcalendar/core';
import type { DateClickArg } from '@fullcalendar/interaction';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import { addDays, differenceInCalendarDays, format, parseISO, subDays } from 'date-fns';
import type {
  CalendarDisplayStatus,
  CalendarDocument,
  CalendarEvent,
  CalendarResponse,
} from '@/types/calendar';
import { CalendarEventModal } from './CalendarEventModal';
import { DateSelectionModal } from './DateSelectionModal';
import { DayBookingsModal } from './DayBookingsModal';
import { RoomAvailabilityMatrix } from './RoomAvailabilityMatrix';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Callout } from '@/components/ui/callout';
import {
  CALENDAR_STATUS_META,
  CALENDAR_STATUS_ORDER,
  DEFAULT_VISIBLE_STATUSES,
  filterCalendarEvents,
} from './calendarStatus';

interface VisibleRange {
  from: string;
  to: string;
}

function EmptyBanner({ children }: { children: ReactNode }) {
  return (
    <p className='mb-4 text-[0.8125rem] text-muted-foreground'>{children}</p>
  );
}

const STATUS_HINT: Partial<Record<CalendarDisplayStatus, string>> = {
  active: 'Disetujui — klik event untuk rangkuman',
  process: 'Proposal lengkap, menunggu persetujuan',
  reservation: 'Proposal belum lengkap',
};

/** Warna latar solid (bukan transparan) agar event yang berdampingan tidak saling tembus. */
function tint(color: string, amount: number): string {
  if (color.startsWith('var(') || color.startsWith('color-mix(')) {
    return `color-mix(in srgb, ${color} ${Math.round(amount * 100)}%, white)`;
  }
  const value = color.replace('#', '');
  if (value.length !== 6) return color;
  const mix = (i: number) => Math.round(255 - (255 - parseInt(value.slice(i, i + 2), 16)) * amount).toString(16).padStart(2, '0');
  return `#${mix(0)}${mix(2)}${mix(4)}`;
}

/** Tanggal di tengah rentang, agar tampilan awal jatuh di bulan yang benar. */
function middleOf(from: string, to: string): string {
  const start = parseISO(from);
  return format(addDays(start, Math.floor(differenceInCalendarDays(parseISO(to), start) / 2)), 'yyyy-MM-dd');
}

/**
 * Data kalender datang dari prop halaman (`calendar`). Pergantian rentang
 * memicu partial reload Inertia; rentang tersimpan di query string.
 */
export default function BookingCalendar({ data }: { data: CalendarResponse }) {
  const [range, setRange] = useState<VisibleRange>({ from: data.from, to: data.to });
  const [isFetching, setIsFetching] = useState(false);
  const [isError, setIsError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [initialDate] = useState(() => middleOf(data.from, data.to));
  const [viewMode, setViewMode] = useState<'date' | 'room'>('date');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [visibleStatuses, setVisibleStatuses] =
    useState<CalendarDisplayStatus[]>(DEFAULT_VISIBLE_STATUSES);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [selectedDocument, setSelectedDocument] = useState<CalendarDocument | undefined>();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDateSelectionModalOpen, setIsDateSelectionModalOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [dayListDate, setDayListDate] = useState<string | null>(null);
  const [isDayListOpen, setIsDayListOpen] = useState(false);
  const [dayListMode, setDayListMode] = useState<'active' | 'all'>('active');
  // Sumber data modal bila event dibuka dari matriks ruang (rentang berbeda dari kalender).
  const [modalSource, setModalSource] = useState<{
    documents: Record<string, CalendarDocument>;
    events: CalendarEvent[];
  } | null>(null);

  const calendarRef = useRef<FullCalendar>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (range.from === data.from && range.to === data.to) return;
    let succeeded = false;
    router.reload({
      only: ['calendar'],
      data: { from: range.from, to: range.to },
      onStart: () => {
        setIsFetching(true);
        setIsError(false);
      },
      onSuccess: () => {
        succeeded = true;
      },
      // onFinish juga terpanggil untuk 422, 500, jaringan putus, dan request dibatalkan.
      onFinish: () => {
        setIsFetching(false);
        if (!succeeded) setIsError(true);
      },
    });
  }, [range.from, range.to, data.from, data.to, retry]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(() => {
      calendarRef.current?.getApi().updateSize();
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, [viewMode]);

  const visibleEvents = filterCalendarEvents(data.events, visibleStatuses);

  const events: EventInput[] = visibleEvents.map((event) => {
    const color = CALENDAR_STATUS_META[event.display_status].color;
    return {
      id: event.id,
      title: event.title,
      start: `${event.booking_date}T${event.start_time}:00`,
      end: `${event.booking_date}T${event.end_time}:00`,
      // Warna lembut: latar tipis + garis kiri berwarna; teks tetap gelap.
      backgroundColor: tint(color, 0.14),
      borderColor: color,
      textColor: '#1d1d1f',
      classNames: ['fsm-event'],
      extendedProps: { calendarEvent: event, color },
    };
  });

  const renderEvent = (arg: EventContentArg) => {
    const event = arg.event.extendedProps.calendarEvent as CalendarEvent | undefined;
    const color = arg.event.extendedProps.color as string;
    const time = event ? event.start_time.slice(0, 5) : arg.timeText;
    const room = event?.room.code ?? '';
    const title = arg.event.title || 'Tanpa judul';
    if (arg.view.type === 'dayGridWeek') {
      // Tampilan minggu: kartu bertumpuk per hari, urut jam — rapi walau banyak booking.
      return (
        <div className='fsm-event-card' title={`${time}–${event?.end_time.slice(0, 5) ?? ''} · ${title} · ${room}`}>
          <span className='fsm-event-title'>{title}</span>
          <span className='fsm-event-meta'>
            {time}–{event?.end_time.slice(0, 5) ?? ''}
            {room && <span className='fsm-event-chip'>{room}</span>}
          </span>
        </div>
      );
    }
    if (arg.view.type === 'dayGridMonth') {
      return (
        <div className='fsm-event-month' title={`${time} · ${title} · ${room}`}>
          <span className='fsm-event-dot' style={{ backgroundColor: color }} />
          <span className='fsm-event-time'>{time}</span>
          <span className='fsm-event-title'>{title}</span>
          <span className='fsm-event-room'>{room}</span>
        </div>
      );
    }
    return (
      <div className='fsm-event-block' title={`${time}–${event?.end_time.slice(0, 5) ?? ''} · ${title} · ${room}`}>
        <span className='fsm-event-title'>{title}</span>
        <span className='fsm-event-meta'>{time}–{event?.end_time.slice(0, 5) ?? ''} · {room}</span>
      </div>
    );
  };

  const handleDatesSet = (info: DatesSetArg) => {
    const from = format(info.start, 'yyyy-MM-dd');
    const to = format(subDays(info.end, 1), 'yyyy-MM-dd');

    setRange((previous) =>
      previous.from === from && previous.to === to ? previous : { from, to },
    );
  };

  // Peminjaman aktif (hijau) per tanggal, untuk tabel "semua hari ini".
  const modalEvents = modalSource?.events ?? data.events;
  const modalDocuments = modalSource?.documents ?? data.documents;

  const activeOn = (date: string | null) =>
    date ? modalEvents.filter((e) => e.display_status === 'active' && e.booking_date === date) : [];

  const openEvent = (
    event: CalendarEvent,
    source?: {
      documents: Record<string, CalendarDocument>;
      events: CalendarEvent[];
    },
  ) => {
    setSelectedEvent(event);
    setSelectedDocument((source?.documents ?? data.documents)[String(event.document_id)]);
    setModalSource(source ?? null);
    setIsModalOpen(true);
  };

  const handleEventClick = (clickInfo: EventClickArg) => {
    const event = clickInfo.event.extendedProps.calendarEvent as
      | CalendarEvent
      | undefined;

    if (!event) return;
    setModalSource(null);
    openEvent(event);
  };

  const handleSelectDate = (date: string) => {
    // Tanggal yang sudah lewat tidak bisa diajukan, jadi tidak membuka pilihan pengajuan.
    if (date.slice(0, 10) < format(new Date(), 'yyyy-MM-dd')) return;
    setSelectedDate(date.slice(0, 10));
    setIsDateSelectionModalOpen(true);
  };

  const handleDateClick = (dateInfo: DateClickArg) => {
    handleSelectDate(dateInfo.dateStr);
  };

  const toggleStatus = (status: CalendarDisplayStatus) => {
    setVisibleStatuses((previous) =>
      previous.includes(status)
        ? previous.filter((item) => item !== status)
        : [...previous, status],
    );
  };

  const hasNoEvents = data.events.length === 0;
  const hasFilteredOutEverything =
    data.events.length > 0 && visibleEvents.length === 0;

  return (
    <>
      <div className='bg-white rounded-2xl border border-black/[0.06] shadow-[0_1px_2px_rgb(0_0_0/0.04)] p-4 sm:p-6 fc-responsive'>
        <div className='mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
          <SegmentedControl
            ariaLabel='Tampilan kalender'
            value={viewMode}
            onChange={(mode) => {
              setViewMode(mode);
              setModalSource(null);
            }}
            options={[
              { value: 'date', label: 'Tanggal' },
              { value: 'room', label: 'Ruang' },
            ]}
          />
        </div>
        {viewMode === 'room' ? (
          <RoomAvailabilityMatrix
            onOpenEvent={openEvent}
            onSelectDate={handleSelectDate}
          />
        ) : (
        <>
        <div className='mb-4 sm:mb-5'>
          <button
            type='button'
            onClick={() => setFiltersOpen((open) => !open)}
            aria-expanded={filtersOpen}
            className='inline-flex h-7 items-center gap-1 rounded-full bg-secondary px-2.5 text-[0.6875rem] font-medium text-foreground sm:hidden'
          >
            Filter · {visibleStatuses.length}/{CALENDAR_STATUS_ORDER.length}
            <ChevronDown className={`size-3 transition-transform ${filtersOpen ? 'rotate-180' : ''}`} />
          </button>
          <div className={`${filtersOpen ? 'mt-2 flex' : 'hidden'} flex-wrap items-center gap-x-3 gap-y-2 sm:mt-0 sm:flex`}>
            <span className='hidden text-[0.8125rem] font-medium text-muted-foreground sm:inline'>Tampilkan</span>
            <div className='flex flex-wrap gap-1 sm:gap-1.5'>
              {CALENDAR_STATUS_ORDER.map((status) => {
                const meta = CALENDAR_STATUS_META[status];
                const isActive = visibleStatuses.includes(status);

                return (
                  <button
                    key={status}
                    type='button'
                    aria-pressed={isActive}
                    title={STATUS_HINT[status]}
                    onClick={() => toggleStatus(status)}
                    className={`inline-flex h-6 items-center gap-1 rounded-full px-2 font-medium transition-colors sm:h-7 sm:gap-1.5 sm:px-3 text-xs ${
                      isActive
                        ? 'bg-secondary text-foreground hover:bg-[#e3e3e8]'
                        : 'bg-transparent text-muted-foreground/70 line-through decoration-1 hover:bg-muted'
                    }`}
                  >
                    <span
                      className='size-1.5 rounded-full sm:size-2'
                      style={{ backgroundColor: meta.color, opacity: isActive ? 1 : 0.35 }}
                    />
                    {meta.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {isError && (
          <Callout tone='danger' className='mb-4'>
            Gagal memuat data kalender.
            <button type='button' className='ml-1 font-semibold underline underline-offset-2' onClick={() => setRetry((n) => n + 1)}>Coba lagi</button>
          </Callout>
        )}

        {!isFetching && hasNoEvents && (
          <EmptyBanner>Tidak ada reservasi pada rentang ini.</EmptyBanner>
        )}
        {!isFetching && hasFilteredOutEverything && (
          <EmptyBanner>Tidak ada event untuk filter yang dipilih.</EmptyBanner>
        )}

        <div ref={containerRef} className='relative'>
          {isFetching && (
            <div className='absolute right-2 top-2 z-10 rounded-full bg-white/90 px-2.5 py-1 text-xs text-muted-foreground shadow-sm backdrop-blur'>
              Memuat…
            </div>
          )}

          <FullCalendar
            ref={calendarRef}
            initialDate={initialDate}
            plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
            initialView='dayGridMonth'
            headerToolbar={{
              left: 'prev,next today',
              center: 'title',
              right: 'dayGridMonth,dayGridWeek,timeGridDay',
            }}
            buttonText={{
              today: 'Hari Ini',
              month: 'Bulan',
              week: 'Minggu',
              day: 'Hari',
            }}
            locale='id'
            events={events}
            datesSet={handleDatesSet}
            eventClick={handleEventClick}
            dateClick={handleDateClick}
            eventContent={renderEvent}
            eventDisplay='block'
            dayCellClassNames={(arg) => (arg.isPast && !arg.isToday ? ['fsm-day-past', 'cursor-not-allowed'] : ['cursor-pointer'])}
            height='auto'
            allDaySlot={false}
            slotMinTime='07:00:00'
            slotMaxTime='18:00:00'
            slotDuration='00:30:00'
            slotLabelFormat={{ hour: '2-digit', minute: '2-digit', hour12: false }}
            eventTimeFormat={{ hour: '2-digit', minute: '2-digit', hour12: false }}
            dayHeaderFormat={{ weekday: 'short' }}
            views={{
              dayGridWeek: {
                dayHeaderFormat: { weekday: 'short', day: 'numeric' },
                dayMaxEvents: false,
                eventOrder: 'start,title',
              },
              timeGridDay: {
                dayHeaderFormat: { weekday: 'long', day: 'numeric', month: 'long' },
                // Event bersamaan ditata berdampingan dalam kolom sendiri, tidak saling menimpa.
                slotEventOverlap: false,
                eventMaxStack: 6,
                slotMinTime: '08:00:00',
              },
            }}
            dayMaxEvents={3}
            eventMaxStack={2}
            moreLinkContent={(arg) => `+${arg.num} lainnya`}
            moreLinkClick={(arg) => {
              // Ganti popover bawaan (berantakan bila event banyak) dengan tabel semua peminjaman hari itu.
              setDayListMode('all');
              setModalSource(null);
              setDayListDate(format(arg.date, 'yyyy-MM-dd'));
              setIsDayListOpen(true);
              // Nilai truthy non-string: FullCalendar tidak membuka popover maupun pindah view.
              return {} as unknown as string;
            }}
            nowIndicator
            expandRows
          />
        </div>
        </>
        )}
      </div>

      <CalendarEventModal
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        event={selectedEvent}
        document={selectedDocument}
        dayActiveCount={activeOn(selectedEvent?.booking_date ?? null).length}
        onShowDay={() => {
          setDayListMode('active');
          setDayListDate(selectedEvent?.booking_date ?? null);
          setIsModalOpen(false);
          setIsDayListOpen(true);
        }}
      />

      <DayBookingsModal
        open={isDayListOpen}
        onOpenChange={setIsDayListOpen}
        date={dayListDate}
        mode={dayListMode}
        events={dayListMode === 'all' ? visibleEvents.filter((e) => e.booking_date === dayListDate) : activeOn(dayListDate)}
        documents={modalDocuments}
        onSelect={(event) => {
          setIsDayListOpen(false);
          openEvent(event, modalSource ?? undefined);
        }}
      />

      <DateSelectionModal
        open={isDateSelectionModalOpen}
        onOpenChange={setIsDateSelectionModalOpen}
        selectedDate={selectedDate}
      />
    </>
  );
}
