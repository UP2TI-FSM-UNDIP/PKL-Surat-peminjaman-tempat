import { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { addDays, format } from 'date-fns';
import { Button } from '@/components/ui/button/button';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { toast } from 'sonner';
import { roomService } from '@/services/room.service';
import { reservationService } from '@/services/reservation.service';
import { useBookingRules } from '@/hooks/useBookingRules';
import { useDebounce } from '@/hooks/useDebounce';
import { canBukaSekat, validateSlots, type RoomAdjacency } from '@/lib/slotRules';
import { getErrorMessage } from '@/lib/errors';
import type { ReservationPayload, AvailabilityConflict } from '@/types/reservation';
import type { Document } from '@/types/document';
import type { ReservationContent } from '@/types/reservation';
import { SlotEditor } from './SlotEditor';
import { BukaSekatField } from './BukaSekatField';
import { DayRuleAlert } from './DayRuleAlert';
import { RoomCombobox } from './RoomCombobox';
import type { ReservationWizardValues } from './reservationForm.types';

interface Props {
  intent: 'reservation' | 'submit';
  submitLabel?: string;
  onSuccess: (document: Document<ReservationContent>) => void;
}

const defaults: ReservationWizardValues = {
  mode: 'one_room_many_dates',
  room_id: null,
  booking_date: '',
  slots: [{ room_id: 0, booking_date: '', start_time: '09:00', end_time: '16:30' }],
  purpose: '',
  ketua_pelaksana_nama: '',
  ketua_pelaksana_identitas: '',
  ketua_pelaksana_hp: '',
  expected_participants: '',
  buka_sekat: false,
};

const MODE_OPTIONS = [
  { value: 'one_room_many_dates', label: '1 ruang, banyak tanggal' },
  { value: 'one_date_many_rooms', label: '1 tanggal, banyak ruang' },
] as const;

function RequiredMark() {
  return <span aria-hidden="true" className="ml-0.5 text-destructive">*</span>;
}

export function ReservationWizardForm({ intent, submitLabel = 'Simpan Reservasi', onSuccess }: Props) {
  const { register, control, handleSubmit, setValue, formState: { errors } } = useForm<ReservationWizardValues>({ defaultValues: defaults });
  const mode = useWatch({ control, name: 'mode' });
  const roomId = useWatch({ control, name: 'room_id' });
  const bookingDate = useWatch({ control, name: 'booking_date' });
  const slots = useWatch({ control, name: 'slots' }) ?? [];
  const expectedParticipants = useWatch({ control, name: 'expected_participants' });
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [rowErrors, setRowErrors] = useState<Record<number, string[]>>({});
  const [conflicts, setConflicts] = useState<AvailabilityConflict[]>([]);
  const queryClient = useQueryClient();

  const roomsQuery = useQuery({ queryKey: ['rooms', 'ACTIVE'], queryFn: () => roomService.getRooms({ status: 'ACTIVE' }) });
  const rooms = useMemo(() => roomsQuery.data ?? [], [roomsQuery.data]);
  const selectedRoom = rooms.find((room) => room.id === roomId);
  const today = new Date();
  const todayIso = format(today, 'yyyy-MM-dd');
  const dates = [...slots.map((slot) => slot.booking_date), todayIso];
  const { rulesByDate, isLoading: rulesLoading } = useBookingRules(dates);
  const minBookingDays = rulesByDate[todayIso]?.min_booking_days ?? 1;
  const minBookingDate = format(addDays(today, minBookingDays), 'yyyy-MM-dd');
  const roomsById = useMemo<Record<number, RoomAdjacency | undefined>>(
    () => Object.fromEntries(rooms.map((room) => [room.id, { id: room.id, adjacent_group: room.adjacent_group ?? null, adjacent_position: room.adjacent_position ?? null }])),
    [rooms],
  );
  const primaryDate = mode === 'one_date_many_rooms' ? bookingDate : slots[0]?.booking_date ?? '';
  const activeRule = rulesByDate[primaryDate];
  const allowedRoomIds = activeRule?.rooms.map((room) => room.id);
  const selectableRooms = useMemo(() => {
    if (!allowedRoomIds) return rooms;
    return rooms.filter((room) => allowedRoomIds.includes(room.id) || room.id === roomId);
  }, [allowedRoomIds, roomId, rooms]);
  const maxRows = mode === 'one_room_many_dates'
    ? activeRule?.limits.max_dates_per_room ?? 10
    : activeRule?.limits.max_rooms_per_date ?? 5;

  const debouncedSlots = useDebounce(slots, 700);
  const availabilityQuery = useQuery({
    queryKey: ['availability-batch', debouncedSlots],
    queryFn: () => reservationService.checkAvailabilityBatch(debouncedSlots),
    enabled: debouncedSlots.length > 0 && debouncedSlots.every((slot) => slot.room_id > 0 && slot.booking_date && slot.start_time && slot.end_time),
    staleTime: 15_000,
  });
  const availability = Object.fromEntries((availabilityQuery.data?.slots ?? []).map((slot) => [Number(slot.slot_index), slot.available]));

  function handleApiError(error: unknown) {
    const axiosError = error as AxiosError<{ errors?: { conflicts?: AvailabilityConflict[] } }>;
    const apiConflicts = axiosError.response?.data?.errors?.conflicts ?? [];
    setConflicts(apiConflicts);
    if (apiConflicts.length > 0) {
      const next: Record<number, string[]> = {};
      apiConflicts.forEach((conflict) => {
        slots.forEach((slot, index) => {
          const overlaps = slot.room_id === conflict.room_id
            && slot.booking_date === conflict.booking_date
            && slot.start_time < conflict.end_time
            && slot.end_time > conflict.start_time;
          if (overlaps) next[index] = [...(next[index] ?? []), 'Bentrok dengan booking lain.'];
        });
      });
      setRowErrors(next);
    }
    toast.error(getErrorMessage(error, 'Gagal membuat reservasi.'));
  }

  const mutation = useMutation({
    mutationFn: (payload: ReservationPayload) => reservationService.create(payload),
    onSuccess: async (document) => {
      await queryClient.invalidateQueries({ queryKey: ['documents'] });
      await queryClient.invalidateQueries({ queryKey: ['room-bookings'] });
      onSuccess(document);
    },
    onError: (error) => handleApiError(error),
  });

  const switchMode = (nextMode: ReservationWizardValues['mode']) => {
    if (nextMode === mode) return;
    setValue('mode', nextMode);
    setValue('room_id', null);
    setValue('booking_date', '');
    setValue('buka_sekat', false);
    setValue('slots', [{ room_id: 0, booking_date: '', start_time: '09:00', end_time: '16:30' }]);
    setFormErrors([]);
    setRowErrors({});
  };

  const submit = handleSubmit((values) => {
    setConflicts([]);
    if (values.slots.some((slot) => slot.room_id < 1 || !slot.booking_date)) {
      setFormErrors(['Lengkapi ruang dan tanggal pada setiap baris.']);
      return;
    }
    const validation = validateSlots({
      mode: values.mode,
      slots: values.slots,
      rulesByDate,
      limits: activeRule?.limits,
      expectedParticipants: values.expected_participants ? Number(values.expected_participants) : null,
    });
    setFormErrors(validation.formErrors);
    setRowErrors(validation.rowErrors);
    if (validation.formErrors.length > 0 || Object.keys(validation.rowErrors).length > 0) return;

    mutation.mutate({
      mode: values.mode,
      slots: values.slots,
      purpose: values.purpose.trim(),
      ketua_pelaksana_nama: values.ketua_pelaksana_nama.trim(),
      ketua_pelaksana_identitas: values.ketua_pelaksana_identitas.trim(),
      ketua_pelaksana_hp: values.ketua_pelaksana_hp.trim(),
      expected_participants: values.expected_participants ? Number(values.expected_participants) : null,
      buka_sekat: values.mode === 'one_date_many_rooms' && values.buka_sekat && canBukaSekat(values.mode, values.slots, roomsById),
      intent,
    });
  }, () => {
    setFormErrors(['Periksa kembali isian.']);
  });

  return (
    <form className="space-y-6" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <SegmentedControl
        fullWidth
        ariaLabel='Mode reservasi'
        value={mode}
        onChange={switchMode}
        options={MODE_OPTIONS}
      />

      {mode === 'one_room_many_dates' ? (
        <div className="space-y-2">
          <Label htmlFor="room">Ruang<RequiredMark /></Label>
          <RoomCombobox
            id="room"
            ariaLabel="Ruang"
            rooms={selectableRooms}
            value={roomId}
            onChange={(roomId) => setValue('room_id', roomId)}
          />
          {selectedRoom && !selectedRoom.is_bookable_weekday && (
            <p className="text-xs text-muted-foreground">Ruang ini hanya tersedia pada hari Sabtu.</p>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <Label htmlFor="booking_date">Tanggal<RequiredMark /></Label>
          <Controller
            control={control}
            name="booking_date"
            render={({ field }) => (
              <DatePicker
                id="booking_date"
                min={minBookingDate}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                aria-label="Tanggal"
                isDateDisabled={(date) => date.getDay() === 0}
              />
            )}
          />
        </div>
      )}

      <SlotEditor
        control={control}
        setValue={setValue}
        mode={mode}
        rooms={selectableRooms}
        rulesByDate={rulesByDate}
        maxRows={maxRows}
        rowErrors={rowErrors}
        availability={availability}
        minBookingDate={minBookingDate}
      />

      <BukaSekatField control={control} roomsById={roomsById} />

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="purpose">Tujuan / nama kegiatan<RequiredMark /></Label>
          <Input id="purpose" aria-required="true" placeholder="Nama kegiatan / tujuan" {...register('purpose', { required: 'Wajib diisi' })} />
          {errors.purpose && <p className="text-xs text-destructive">{errors.purpose.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="ketua_pelaksana_nama">Nama ketua pelaksana<RequiredMark /></Label>
          <Input id="ketua_pelaksana_nama" aria-required="true" {...register('ketua_pelaksana_nama', { required: 'Wajib diisi' })} />
          {errors.ketua_pelaksana_nama && <p className="text-xs text-destructive">{errors.ketua_pelaksana_nama.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="ketua_pelaksana_identitas">NIM/NIP/NIDN<RequiredMark /></Label>
          <Input id="ketua_pelaksana_identitas" aria-required="true" {...register('ketua_pelaksana_identitas', { required: 'Wajib diisi', pattern: { value: /^(?:\d{10}|\d{14}|\d{18})$/, message: '10, 14, atau 18 digit' } })} />
          {errors.ketua_pelaksana_identitas && <p className="text-xs text-destructive">{errors.ketua_pelaksana_identitas.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="ketua_pelaksana_hp">Nomor HP<RequiredMark /></Label>
          <Input id="ketua_pelaksana_hp" aria-required="true" {...register('ketua_pelaksana_hp', { required: 'Wajib diisi', pattern: { value: /^\d{12,13}$/, message: '12–13 digit' } })} />
          {errors.ketua_pelaksana_hp && <p className="text-xs text-destructive">{errors.ketua_pelaksana_hp.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="expected_participants">Perkiraan peserta (opsional)</Label>
          <Input id="expected_participants" type="number" min={1} {...register('expected_participants')} />
        </div>
      </div>

      {slots[0]?.booking_date && (
        <DayRuleAlert slot={slots[0]} dayRule={rulesByDate[slots[0].booking_date]} expectedParticipants={expectedParticipants ? Number(expectedParticipants) : null} />
      )}

      {formErrors.map((error) => <p key={error} className="text-sm text-destructive">{error}</p>)}
      {conflicts.length > 0 && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
          Beberapa slot bentrok. Periksa baris yang ditandai.
        </div>
      )}

      <Button type="submit" disabled={mutation.isPending || rulesLoading || roomsQuery.isLoading}>
        {mutation.isPending ? 'Menyimpan…' : submitLabel}
      </Button>
    </form>
  );
}
