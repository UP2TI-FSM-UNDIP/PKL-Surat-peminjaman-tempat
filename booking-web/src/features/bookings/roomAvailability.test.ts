import { describe, expect, it } from 'vitest';
import {
  buildRoomAvailability,
  eachDate,
  getOccupyingEvents,
  getTimelineWindow,
  highestOccupyingStatus,
  isOccupyingStatus,
  layoutTimelineBlocks,
  summarizeOccupancy,
  TIMELINE_END_MINUTES,
  TIMELINE_START_MINUTES,
  timeToMinutes,
} from './roomAvailability';
import { CALENDAR_STATUS_META } from './calendarStatus';
import type { CalendarDisplayStatus, CalendarEvent } from '@/types/calendar';

function event(
  id: string,
  status: CalendarDisplayStatus,
  overrides: Partial<CalendarEvent> = {},
): CalendarEvent {
  return {
    id,
    document_id: Number(id),
    title: `Event ${id}`,
    room: { id: 1, code: 'F107', name: 'Ruang Sidang' },
    booking_date: '2026-12-15',
    start_time: '09:00',
    end_time: '12:00',
    display_status: status,
    status_label: CALENDAR_STATUS_META[status].label,
    status_reason: null,
    ...overrides,
  };
}

const rooms = [
  { id: 1, code: 'F107', name: 'Ruang Sidang' },
  { id: 2, code: 'A101', name: 'Ruang Kelas' },
];

describe('ketersediaan ruang', () => {
  it('hanya status aktif, diproses, reservasi, dan selesai yang menempati ruang', () => {
    expect(isOccupyingStatus('active')).toBe(true);
    expect(isOccupyingStatus('process')).toBe(true);
    expect(isOccupyingStatus('reservation')).toBe(true);
    expect(isOccupyingStatus('completed')).toBe(true);
    expect(isOccupyingStatus('cancelled')).toBe(false);
    expect(isOccupyingStatus('rejected')).toBe(false);
    expect(isOccupyingStatus('expired')).toBe(false);
  });

  it('membuang status terminal saat mengelompokkan', () => {
    const events = [
      event('1', 'active'),
      event('2', 'cancelled'),
      event('3', 'rejected'),
      event('4', 'expired'),
      event('5', 'reservation'),
    ];

    expect(getOccupyingEvents(events).map((item) => item.id)).toEqual(['1', '5']);
  });

  it('memilih status dengan prioritas tertinggi', () => {
    expect(
      highestOccupyingStatus([
        event('1', 'completed'),
        event('2', 'reservation'),
        event('3', 'process'),
        event('4', 'active'),
      ]),
    ).toBe('active');
    expect(
      highestOccupyingStatus([
        event('1', 'completed'),
        event('2', 'reservation'),
        event('3', 'process'),
      ]),
    ).toBe('process');
    expect(highestOccupyingStatus([event('1', 'cancelled')])).toBeNull();
  });

  it('merangkum jumlah dan jam paling awal–paling akhir', () => {
    const summary = summarizeOccupancy([
      event('1', 'reservation', { start_time: '13:00', end_time: '15:00' }),
      event('2', 'active', { start_time: '08:30', end_time: '10:00' }),
      event('3', 'cancelled', { start_time: '07:00', end_time: '07:30' }),
    ]);

    expect(summary).toMatchObject({
      status: 'active',
      count: 2,
      earliestStart: '08:30',
      latestEnd: '15:00',
    });
    expect(summarizeOccupancy([event('1', 'cancelled')])).toBeNull();
  });

  it('membuat daftar tanggal inklusif', () => {
    expect(eachDate('2026-12-30', '2027-01-02')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
    expect(eachDate('2026-12-15', '2026-12-15')).toEqual(['2026-12-15']);
    expect(eachDate('2026-12-16', '2026-12-15')).toEqual([]);
  });

  it('membangun matriks ruang × tanggal dan menghitung hari kosong', () => {
    const events = [
      event('1', 'active', { booking_date: '2026-12-15' }),
      event('2', 'completed', {
        booking_date: '2026-12-15',
        start_time: '14:00',
        end_time: '16:00',
      }),
      event('3', 'rejected', { booking_date: '2026-12-16' }),
      event('4', 'process', {
        room: { id: 2, code: 'A101', name: 'Ruang Kelas' },
        booking_date: '2026-12-16',
      }),
    ];
    const dates = eachDate('2026-12-15', '2026-12-17');
    const matrix = buildRoomAvailability(rooms, events, dates);

    expect(matrix.emptyRoomCount).toBe(0);
    expect(matrix.rows).toHaveLength(2);

    const first = matrix.rows[0];
    expect(first.cells['2026-12-15']).toMatchObject({
      status: 'active',
      count: 2,
      earliestStart: '09:00',
      latestEnd: '16:00',
    });
    expect(first.cells['2026-12-16']).toBeNull();
    expect(first.cells['2026-12-17']).toBeNull();
    expect(first.emptyDays).toBe(2);
    expect(first.totalBookings).toBe(2);

    const second = matrix.rows[1];
    expect(second.cells['2026-12-16']).toMatchObject({
      status: 'process',
      count: 1,
    });
    expect(second.emptyDays).toBe(2);
  });

  it('menghitung ruang yang kosong di seluruh rentang', () => {
    const events = [event('1', 'active', { booking_date: '2026-12-15' })];
    const matrix = buildRoomAvailability(
      rooms,
      events,
      eachDate('2026-12-15', '2026-12-17'),
    );

    expect(matrix.emptyRoomCount).toBe(1);
    expect(matrix.rows[1].totalBookings).toBe(0);
    expect(matrix.rows[1].emptyDays).toBe(3);
  });

  it('menyusun blok linimasa dan memberi lajur untuk yang tumpang tindih', () => {
    expect(timeToMinutes('07:30')).toBe(450);
    expect(TIMELINE_START_MINUTES).toBe(420);
    expect(TIMELINE_END_MINUTES).toBe(1080);

    const { blocks, lanes } = layoutTimelineBlocks([
      event('1', 'active', { start_time: '08:00', end_time: '10:00' }),
      event('2', 'process', { start_time: '09:00', end_time: '11:00' }),
      event('3', 'cancelled', { start_time: '07:00', end_time: '08:00' }),
      event('4', 'cancelled', { start_time: '06:00', end_time: '07:00' }),
      event('5', 'reservation', { start_time: '12:00', end_time: '13:00' }),
    ]);

    expect(blocks.map((block) => block.event.id)).toEqual(['1', '2', '5']);
    expect(lanes).toBe(2);
    expect(blocks[0]).toMatchObject({
      startMin: 480,
      endMin: 600,
      lane: 0,
      leftPct: (60 / 660) * 100,
      widthPct: (120 / 660) * 100,
    });
    expect(blocks[1]).toMatchObject({ lane: 1 });
    expect(blocks[2]).toMatchObject({ lane: 0, startMin: 720, endMin: 780 });

    const outside = layoutTimelineBlocks([
      event('6', 'active', { start_time: '06:00', end_time: '07:30' }),
      event('7', 'active', { start_time: '17:30', end_time: '19:00' }),
    ]).blocks;
    expect(outside[0]).toMatchObject({
      startMin: 360,
      endMin: 450,
      leftPct: 0,
      widthPct: (90 / 780) * 100,
    });
    expect(outside[1]).toMatchObject({
      startMin: 1050,
      endMin: 1140,
      leftPct: (690 / 780) * 100,
      widthPct: (90 / 780) * 100,
    });
  });

  it('memperluas jendela linimasa untuk peminjaman 18:00–20:00', () => {
    const dayEvents = [
      event('1', 'active', { start_time: '18:00', end_time: '20:00' }),
    ];
    expect(getTimelineWindow(dayEvents)).toEqual({
      startMin: 420,
      endMin: 1200,
    });

    const { blocks, lanes } = layoutTimelineBlocks(dayEvents);
    expect(lanes).toBe(1);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toMatchObject({
      startMin: 1080,
      endMin: 1200,
      leftPct: (660 / 780) * 100,
      widthPct: (120 / 780) * 100,
    });
  });

  it('membulatkan jendela linimasa ke jam terdekat', () => {
    expect(
      getTimelineWindow([
        event('1', 'active', { start_time: '06:20', end_time: '07:10' }),
      ]),
    ).toEqual({ startMin: 360, endMin: 1080 });
  });
});
