import { useEffect } from 'react';
import { Controller, useFieldArray, useWatch, type Control, type UseFormSetValue } from 'react-hook-form';
import { DatePicker } from '@/components/ui/date-picker';
import { TimePicker } from '@/components/ui/time-picker';
import { Button } from '@/components/ui/button/button';
import { Trash2 } from 'lucide-react';
import { isBookableRoomDate } from '@/lib/slotRules';
import { addMinutes } from '@/lib/time';
import type { Room } from '@/services/room.service';
import type { BookingRuleDate, ReservationMode, ReservationSlot } from '@/types/reservation';
import type { ReservationWizardValues } from './reservationForm.types';
import { RoomCombobox } from './RoomCombobox';

interface Props {
  control: Control<ReservationWizardValues>;
  setValue: UseFormSetValue<ReservationWizardValues>;
  mode: ReservationMode;
  rooms: Room[];
  rulesByDate: Record<string, BookingRuleDate | undefined>;
  maxRows: number;
  rowErrors: Record<number, string[]>;
  availability?: Record<number, boolean>;
  minBookingDate: string;
}

const EMPTY_SLOTS: ReservationSlot[] = [];

export function SlotEditor({ control, setValue, mode, rooms, rulesByDate, maxRows, rowErrors, availability, minBookingDate }: Props) {
  const { fields, append, remove } = useFieldArray({ control, name: 'slots' });
  const roomId = useWatch({ control, name: 'room_id' });
  const bookingDate = useWatch({ control, name: 'booking_date' });
  const slots = useWatch({ control, name: 'slots' }) ?? EMPTY_SLOTS;
  const selectedRoom = rooms.find((room) => room.id === roomId);
  const isDateDisabled = selectedRoom
    ? (date: Date) => !isBookableRoomDate(date, selectedRoom)
    : undefined;

  useEffect(() => {
    for (let index = 0; index < fields.length; index += 1) {
      if (mode === 'one_room_many_dates' && roomId) {
        setValue(`slots.${index}.room_id`, roomId, { shouldDirty: true });
      }
      if (mode === 'one_date_many_rooms' && bookingDate) {
        setValue(`slots.${index}.booking_date`, bookingDate, { shouldDirty: true });
      }
    }
  }, [bookingDate, fields.length, mode, roomId, setValue]);

  useEffect(() => {
    if (mode !== 'one_room_many_dates' || !selectedRoom) return;
    slots.forEach((slot, index) => {
      if (
        slot.booking_date
        && !isBookableRoomDate(new Date(`${slot.booking_date}T00:00:00`), selectedRoom)
      ) {
        setValue(`slots.${index}.booking_date`, '', { shouldDirty: true });
      }
    });
  }, [mode, selectedRoom, setValue, slots]);

  const addRow = () => {
    append({
      room_id: mode === 'one_room_many_dates' ? (roomId ?? 0) : 0,
      booking_date: mode === 'one_date_many_rooms' ? bookingDate : '',
      start_time: '09:00',
      end_time: mode === 'one_date_many_rooms' ? '16:30' : '16:30',
    });
  };
  const canAddRow = fields.length < maxRows
    && (mode === 'one_room_many_dates' ? Boolean(roomId) : Boolean(bookingDate));

  return (
    <div className="space-y-3">
      <div className="hidden gap-2 text-xs font-medium text-muted-foreground md:grid md:grid-cols-[1fr_1fr_128px_128px_44px]">
        <span>{mode === 'one_room_many_dates' ? 'Tanggal' : 'Ruang'}</span>
        <span>Keterangan</span>
        <span>Mulai</span>
        <span>Selesai</span>
        <span />
      </div>
      {fields.map((field, index) => {
        const row = slots[index];
        const rowDate = mode === 'one_room_many_dates'
          ? row?.booking_date
          : bookingDate;
        const rowRoomId = mode === 'one_room_many_dates'
          ? roomId
          : row?.room_id;
        const dayRule = rulesByDate[rowDate ?? ''];
        const dayTypeLabel = dayRule
          ? dayRule.day_type === 'saturday' ? 'Sabtu' : 'Hari kerja'
          : 'Belum dipilih';
        const roomRule = dayRule?.rooms.find((room) => room.id === rowRoomId);
        const openTime = dayRule?.open_time ?? undefined;
        const maxEnd = roomRule?.max_end_time;
        const startTime = row?.start_time ?? '';
        const canEditTime = Boolean(
          dayRule?.is_bookable && openTime && maxEnd && rowRoomId,
        );
        const maxStart = canEditTime && maxEnd
          ? addMinutes(maxEnd, -1)
          : undefined;
        const minEnd = canEditTime && startTime
          ? addMinutes(startTime, 1)
          : undefined;

        return (
          <div key={field.id} className="space-y-1 rounded-lg border p-3">
            <div className="grid gap-2 md:grid-cols-[1fr_1fr_128px_128px_44px] md:items-center">
              {mode === 'one_room_many_dates' ? (
                <Controller
                  control={control}
                  name={`slots.${index}.booking_date`}
                  render={({ field: dateField }) => (
                    <DatePicker
                      id={`slot-${index}-booking-date`}
                      min={minBookingDate}
                      value={dateField.value}
                      onChange={dateField.onChange}
                      onBlur={dateField.onBlur}
                      aria-label="Tanggal"
                      disabled={!roomId}
                      isDateDisabled={isDateDisabled}
                      placeholder={selectedRoom && !selectedRoom.is_bookable_weekday ? 'Pilih tanggal Sabtu' : undefined}
                    />
                  )}
                />
              ) : (
                <Controller
                  control={control}
                  name={`slots.${index}.room_id`}
                  render={({ field: roomField }) => (
                    <RoomCombobox
                      ariaLabel="Ruang"
                      rooms={rooms}
                      value={roomField.value || null}
                      onChange={roomField.onChange}
                      disabled={!bookingDate}
                    />
                  )}
                />
              )}
              <span className="text-sm text-muted-foreground">
                {mode === 'one_room_many_dates'
                  ? rooms.find((room) => room.id === roomId)?.code ?? 'Belum dipilih'
                  : dayTypeLabel}
              </span>
              <Controller
                control={control}
                name={`slots.${index}.start_time`}
                render={({ field: timeField }) => (
                  <TimePicker
                    aria-label="Jam mulai"
                    value={timeField.value}
                    onChange={timeField.onChange}
                    onBlur={timeField.onBlur}
                    disabled={!canEditTime}
                    minTime={canEditTime ? openTime : undefined}
                    maxTime={canEditTime ? maxStart : undefined}
                  />
                )}
              />
              <Controller
                control={control}
                name={`slots.${index}.end_time`}
                render={({ field: timeField }) => (
                  <TimePicker
                    aria-label="Jam selesai"
                    value={timeField.value}
                    onChange={timeField.onChange}
                    onBlur={timeField.onBlur}
                    disabled={!canEditTime}
                    minTime={canEditTime ? minEnd : undefined}
                    maxTime={canEditTime ? maxEnd : undefined}
                  />
                )}
              />
              <Button type="button" variant="ghost" size="icon" aria-label="Hapus slot" onClick={() => remove(index)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
            {rowErrors[index]?.map((error) => (
              <p key={error} className="text-xs text-destructive">{error}</p>
            ))}
            {availability?.[index] === false && (
              <p className="text-xs text-destructive">Slot ini bentrok dengan booking lain.</p>
            )}
          </div>
        );
      })}
      <Button type="button" variant="outline" onClick={addRow} disabled={!canAddRow}>
        {mode === 'one_room_many_dates' ? 'Tambah tanggal' : 'Tambah ruang'}
      </Button>
    </div>
  );
}
