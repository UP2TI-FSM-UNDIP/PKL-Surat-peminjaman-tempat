import { todayIso } from '@/lib/date';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { router } from '@inertiajs/react';
import { Button } from '@/components/ui/button/button';
import { Input } from '@/components/ui/input';
import { DateInput } from '@/components/ui/date-input';
import { Label } from '@/components/ui/label';
import { RoomPicker } from './RoomPicker';
import type { Room } from '@/types/room';
import { appPath, fetchJson } from '@/lib/http';
import { useBookingRules } from '@/hooks/useBookingRules';
import { useDebounce } from '@/hooks/useDebounce';
import { canBukaSekat, validateSlotDay, validateSlots, type RoomAdjacency } from '@/lib/slotRules';
import type { AvailabilityBatch, ReservationPayload } from '@/types/reservation';
import { SlotEditor } from './SlotEditor';
import { BukaSekatField } from './BukaSekatField';
import { DayRuleAlert } from './DayRuleAlert';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Callout } from '@/components/ui/callout';

const sectionClass = 'space-y-5 rounded-2xl border border-black/[0.06] bg-white p-5 shadow-[0_1px_2px_rgb(0_0_0/0.04)] sm:p-6';
import type { ReservationWizardValues } from './reservationForm.types';

interface Props {
  intent: 'reservation' | 'submit';
  submitLabel?: string;
  /** Tanggal awal (YYYY-MM-DD), misalnya dari klik kalender. */
  initialDate?: string;
  /** Ruang ACTIVE dari prop halaman. */
  rooms: Room[];
  /** Route web penyimpan; server me-redirect ke langkah berikutnya. */
  submitPath: string;
  /** Dipanggil setelah server me-redirect; menerima halaman tujuan. */
  onSuccess?: (page: { props: Record<string, unknown> }) => void;
}

const defaults: ReservationWizardValues = {
  mode: 'one_room_many_dates',
  room_id: null,
  booking_date: '',
  slots: [{ room_id: 0, booking_date: '', start_time: '09:00', end_time: '16:30' }],
  purpose: '',
  nama_organisasi: '',
  ketua_pelaksana_nama: '',
  ketua_pelaksana_identitas: '',
  ketua_pelaksana_hp: '',
  expected_participants: '',
  buka_sekat: false,
};

export function ReservationWizardForm({ intent, submitLabel = 'Simpan Reservasi', initialDate, rooms, submitPath, onSuccess }: Props) {
  const { register, control, handleSubmit, setValue, formState: { errors } } = useForm<ReservationWizardValues>({
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues: initialDate
      ? { ...defaults, booking_date: initialDate, slots: [{ ...defaults.slots[0], booking_date: initialDate }] }
      : defaults,
  });
  // Ajukan Pinjam (intent submit) adalah alur langsung; hanya alur ini yang boleh H-0.
  const direct = intent === 'submit';
  const mode = useWatch({ control, name: 'mode' });
  const roomId = useWatch({ control, name: 'room_id' });
  const bookingDate = useWatch({ control, name: 'booking_date' });
  const slots = useWatch({ control, name: 'slots' }) ?? [];
  const expectedParticipants = useWatch({ control, name: 'expected_participants' });
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [serverRowErrors, setServerRowErrors] = useState<Record<number, string[]>>({});
  const [hasConflict, setHasConflict] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [touchedRows, setTouchedRows] = useState<Set<number>>(() => new Set());
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const dates = mode === 'one_date_many_rooms'
    ? [bookingDate]
    : slots.map((slot) => slot.booking_date);
  const { rulesByDate, isLoading: rulesLoading } = useBookingRules(dates);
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

  const expectedParticipantsNumber = expectedParticipants ? Number(expectedParticipants) : null;

  // Validasi baris dan form dihitung ulang setiap render; tanggal/ruang kosong baru dilaporkan setelah baris disentuh atau form dikirim.
  const liveValidation = (() => {
    const formErrorsLive: string[] = [];
    const rowErrorsLive: Record<number, string[]> = {};
    const rowsEnabled = mode === 'one_room_many_dates'
      ? (roomId ?? 0) > 0
      : !!bookingDate && !rulesLoading;
    if (!rowsEnabled) return { formErrors: formErrorsLive, rowErrors: rowErrorsLive };

    const normalizedSlots = slots.map((slot) => ({
      ...slot,
      room_id: mode === 'one_room_many_dates' ? roomId ?? 0 : slot.room_id,
      booking_date: mode === 'one_date_many_rooms' ? bookingDate : slot.booking_date,
    }));
    const allSlotsReady = normalizedSlots.length > 0
      && normalizedSlots.every((slot) => slot.booking_date && slot.room_id > 0);
    const fullValidation = !rulesLoading && allSlotsReady
      ? validateSlots({
          mode,
          slots: normalizedSlots,
          rulesByDate,
          limits: activeRule?.limits,
          expectedParticipants: expectedParticipantsNumber,
          direct,
        })
      : null;

    normalizedSlots.forEach((slot, index) => {
      const errors: string[] = [];
      const showMissing = submitAttempted || touchedRows.has(index);
      const hasDate = !!slot.booking_date;
      const hasRoom = slot.room_id > 0;
      if (!hasDate && showMissing) errors.push('Tanggal wajib dipilih.');
      if (!hasRoom && showMissing) errors.push('Ruang wajib dipilih.');
      if (hasDate && hasRoom && (!rulesLoading || rulesByDate[slot.booking_date])) {
        const slotErrors = fullValidation
          ? fullValidation.rowErrors[index] ?? []
          : validateSlotDay(slot, rulesByDate[slot.booking_date], expectedParticipantsNumber, undefined, direct);
        errors.push(...slotErrors.filter((error) => error !== 'Aturan tanggal belum dimuat.' || !rulesLoading));
      }
      if (errors.length > 0) rowErrorsLive[index] = Array.from(new Set(errors));
    });
    if (fullValidation) formErrorsLive.push(...fullValidation.formErrors);
    return { formErrors: formErrorsLive, rowErrors: rowErrorsLive };
  })();

  const rowErrors = (() => {
    const merged: Record<number, string[]> = {};
    const merge = (source: Record<number, string[]>) => {
      Object.entries(source).forEach(([index, errors]) => {
        const key = Number(index);
        merged[key] = Array.from(new Set([...(merged[key] ?? []), ...errors]));
      });
    };
    merge(liveValidation.rowErrors);
    merge(serverRowErrors);
    return merged;
  })();
  const shownFormErrors = Array.from(new Set([...formErrors, ...liveValidation.formErrors]));

  const debouncedSlots = useDebounce(slots, 700);
  const [availabilityData, setAvailabilityData] = useState<AvailabilityBatch | null>(null);
  const slotsKey = JSON.stringify(debouncedSlots);
  const slotsReady = debouncedSlots.length > 0
    && debouncedSlots.every((slot) => slot.room_id > 0 && slot.booking_date && slot.start_time && slot.end_time);

  async function checkAvailability(target = debouncedSlots, signal?: AbortSignal): Promise<AvailabilityBatch | null> {
    try {
      const response = await fetchJson<{ data: AvailabilityBatch }>('/rooms/check-availability-batch', {
        method: 'POST',
        body: { slots: target, exclude_document_id: null },
        signal,
      });
      return response.data;
    } catch {
      return null;
    }
  }

  useEffect(() => {
    if (!slotsReady) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reset hasil cek saat slot belum lengkap; menurunkannya dari state akan menampilkan hasil lama
      setAvailabilityData(null);
      return;
    }
    const controller = new AbortController();
    void checkAvailability(JSON.parse(slotsKey), controller.signal).then((result) => {
      if (!controller.signal.aborted) setAvailabilityData(result);
    });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotsKey, slotsReady]);
  const availability = Object.fromEntries((availabilityData?.slots ?? []).map((slot) => [Number(slot.slot_index), slot.available]));

  /** Bentrok dari server: tandai baris memakai hasil cek availability terbaru. */
  async function markConflicts(currentSlots: ReservationWizardValues['slots']) {
    const batch = await checkAvailability(currentSlots);
    if (!batch) return;
    setAvailabilityData(batch);
    const next: Record<number, string[]> = {};
    batch.slots.filter((slot) => !slot.available).forEach((slot) => {
      next[slot.slot_index] = ['Bentrok dengan booking lain.'];
    });
    setServerRowErrors(next);
  }

  function submitPayload(payload: ReservationPayload, currentSlots: ReservationWizardValues['slots']) {
    router.post(appPath(submitPath), payload as unknown as Record<string, never>, {
      preserveScroll: true,
      onStart: () => setProcessing(true),
      onFinish: () => setProcessing(false),
      onSuccess,
      onError: (errors) => {
        const messages = Object.entries(errors)
          .filter(([key]) => key !== 'conflicts')
          .map(([, message]) => message);
        setFormErrors(messages.length ? messages : ['Gagal membuat reservasi.']);
        if ('conflicts' in errors || errors.slots === 'Beberapa slot bentrok.') {
          setHasConflict(true);
          void markConflicts(currentSlots);
        }
      },
    });
  }

  const switchMode = (nextMode: ReservationWizardValues['mode']) => {
    setValue('mode', nextMode);
    setValue('room_id', null);
    setValue('booking_date', '');
    setValue('buka_sekat', false);
    setValue('slots', [{ room_id: 0, booking_date: '', start_time: '09:00', end_time: '16:30' }]);
    setFormErrors([]);
    setServerRowErrors({});
    setTouchedRows(new Set());
    setSubmitAttempted(false);
  };

  const touchRow = (index: number) => {
    setTouchedRows((previous) => {
      if (previous.has(index)) return previous;
      const next = new Set(previous);
      next.add(index);
      return next;
    });
  };

  const removeRowTouch = (index: number) => {
    setTouchedRows((previous) => {
      const next = new Set<number>();
      previous.forEach((item) => {
        if (item < index) next.add(item);
        else if (item > index) next.add(item - 1);
      });
      return next;
    });
  };

  const submit = handleSubmit((values) => {
    setHasConflict(false);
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
      direct,
    });
    setFormErrors(validation.formErrors);
    if (validation.formErrors.length > 0 || Object.keys(validation.rowErrors).length > 0) return;

    submitPayload({
      mode: values.mode,
      slots: values.slots,
      purpose: values.purpose.trim(),
      nama_organisasi: values.nama_organisasi.trim(),
      ketua_pelaksana_nama: values.ketua_pelaksana_nama.trim(),
      ketua_pelaksana_identitas: values.ketua_pelaksana_identitas.trim(),
      ketua_pelaksana_hp: values.ketua_pelaksana_hp.trim(),
      expected_participants: values.expected_participants ? Number(values.expected_participants) : null,
      buka_sekat: values.mode === 'one_date_many_rooms' && values.buka_sekat && canBukaSekat(values.mode, values.slots, roomsById),
      intent,
    }, values.slots);
  }, () => {
    setFormErrors(['Periksa kembali isian.']);
  });

  const selectedRoom = rooms.find((room) => room.id === roomId);
  const filledSlots = slots.filter((slot) => slot.room_id > 0 && slot.booking_date);
  const capacityHint = (() => {
    const ids = [...new Set(filledSlots.map((slot) => slot.room_id))];
    const caps = ids.map((id) => rooms.find((room) => room.id === id)?.capacity).filter((cap): cap is number => !!cap);
    return caps.length ? Math.min(...caps) : null;
  })();

  return (
    <form
      className="space-y-5"
      onChange={() => {
        if (formErrors.length > 0) setFormErrors([]);
        if (Object.keys(serverRowErrors).length > 0) setServerRowErrors({});
        if (hasConflict) setHasConflict(false);
      }}
      onSubmit={(event) => { event.preventDefault(); setSubmitAttempted(true); void submit(); }}
    >
      <section className={sectionClass}>
        <StepHeader step={1} title="Ruang & waktu" description="Pilih ruang, tanggal, dan jam." />

        <div className="space-y-2">
          <Label>Pola peminjaman</Label>
          <SegmentedControl
            ariaLabel="Mode reservasi"
            fullWidth
            value={mode}
            onChange={(next) => switchMode(next)}
            options={[
              { value: 'one_room_many_dates', label: '1 ruang, banyak tanggal' },
              { value: 'one_date_many_rooms', label: '1 tanggal, banyak ruang' },
            ]}
          />
          <p className="text-xs text-muted-foreground">
            {mode === 'one_room_many_dates'
              ? 'Satu ruang dipakai di beberapa tanggal, misalnya rapat rutin.'
              : 'Beberapa ruang dipakai di satu tanggal, misalnya acara besar.'}
          </p>
        </div>

        {mode === 'one_room_many_dates' ? (
          <div className="space-y-2">
            <Label>Ruang</Label>
            <RoomPicker rooms={selectableRooms} value={roomId} onChange={(id) => setValue('room_id', id)} />
            {selectedRoom && (
              <div className="flex flex-wrap gap-x-4 gap-y-1 rounded-xl bg-muted/60 px-3 py-2 text-[0.75rem] text-muted-foreground">
                <span><span className="font-medium text-foreground">{selectedRoom.code}</span> · {selectedRoom.name}</span>
                {selectedRoom.capacity ? <span>Kapasitas {selectedRoom.capacity} orang</span> : null}
                {selectedRoom.is_bookable_weekday === false && <span className="font-medium text-[#a05a00]">Hanya Sabtu–Minggu</span>}
                {selectedRoom.location || selectedRoom.building ? <span>{selectedRoom.location || selectedRoom.building}</span> : null}
                {selectedRoom.facilities?.length ? <span>Fasilitas: {selectedRoom.facilities.join(', ')}</span> : null}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <Label htmlFor="booking_date">Tanggal</Label>
            <Controller
              control={control}
              name="booking_date"
              render={({ field }) => (
                <DateInput id="booking_date" min={todayIso()} value={field.value} onChange={field.onChange} onBlur={field.onBlur} aria-label="Tanggal" />
              )}
            />
          </div>
        )}

        <div className="space-y-2">
          <Label className="md:hidden">{mode === 'one_room_many_dates' ? 'Tanggal & jam' : 'Ruang & jam'}</Label>
          <SlotEditor
            control={control}
            setValue={setValue}
            mode={mode}
            rooms={selectableRooms}
            rulesByDate={rulesByDate}
            maxRows={maxRows}
            rowErrors={rowErrors}
            onRowTouch={touchRow}
            onRowRemove={removeRowTouch}
            availability={availability}
            rulesLoading={rulesLoading}
          />
        </div>

        <BukaSekatField control={control} roomsById={roomsById} />
        {slots[0]?.booking_date && (mode === 'one_room_many_dates' ? (roomId ?? 0) > 0 : (slots[0]?.room_id ?? 0) > 0) && (
          <DayRuleAlert slot={slots[0]} dayRule={rulesByDate[slots[0].booking_date]} expectedParticipants={expectedParticipants ? Number(expectedParticipants) : null} direct={direct} />
        )}
      </section>

      <section className={sectionClass}>
        <StepHeader step={2} title="Data kegiatan" description="Kegiatan dan penanggung jawab." />
        <div className="grid gap-x-4 gap-y-5 md:grid-cols-2">
          <Field id="purpose" label="Nama kegiatan" error={errors.purpose?.message} className="md:col-span-2">
            <Input id="purpose" placeholder="Contoh: Seminar Nasional Matematika 2026" {...register('purpose', { required: 'Wajib diisi' })} />
          </Field>
          <Field id="nama_organisasi" label="Nama organisasi" error={errors.nama_organisasi?.message} className="md:col-span-2">
            <Input id="nama_organisasi" placeholder="Contoh: BEM FSM UNDIP" {...register('nama_organisasi', { validate: (value) => value.trim().length > 0 || 'Wajib diisi' })} />
          </Field>
          <Field id="ketua_pelaksana_nama" label="Nama ketua pelaksana" error={errors.ketua_pelaksana_nama?.message}>
            <Input id="ketua_pelaksana_nama" placeholder="Nama lengkap" autoComplete="name" {...register('ketua_pelaksana_nama', { required: 'Wajib diisi' })} />
          </Field>
          <Field id="ketua_pelaksana_identitas" label="NIM/NIP/NIDN" hint="10, 14, atau 18 digit angka" error={errors.ketua_pelaksana_identitas?.message}>
            <Input id="ketua_pelaksana_identitas" inputMode="numeric" placeholder="Contoh: 24060121120001" {...register('ketua_pelaksana_identitas', { required: 'Wajib diisi', pattern: { value: /^(?:\d{10}|\d{14}|\d{18})$/, message: '10, 14, atau 18 digit' } })} />
          </Field>
          <Field id="ketua_pelaksana_hp" label="Nomor HP" hint="12–13 digit, aktif WhatsApp" error={errors.ketua_pelaksana_hp?.message}>
            <Input id="ketua_pelaksana_hp" inputMode="tel" autoComplete="tel" placeholder="08xxxxxxxxxx" {...register('ketua_pelaksana_hp', { required: 'Wajib diisi', pattern: { value: /^\d{12,13}$/, message: '12–13 digit' } })} />
          </Field>
          <Field id="expected_participants" label="Perkiraan peserta (opsional)" hint={capacityHint ? `Kapasitas ruang terkecil: ${capacityHint} orang` : 'Jumlah orang yang hadir'}>
            <Input id="expected_participants" type="number" min={1} inputMode="numeric" placeholder="Contoh: 40" {...register('expected_participants')} />
          </Field>
        </div>
      </section>

      {shownFormErrors.length > 0 && (
        <Callout tone="danger">
          {shownFormErrors.length === 1 ? shownFormErrors[0] : (
            <ul className="list-disc space-y-0.5 pl-4">{shownFormErrors.map((error) => <li key={error}>{error}</li>)}</ul>
          )}
        </Callout>
      )}
      {hasConflict && (
        <Callout tone="danger">Beberapa slot bentrok. Periksa baris yang ditandai.</Callout>
      )}

      <section className={`${sectionClass} sm:flex sm:items-center sm:justify-between sm:gap-6 sm:space-y-0`}>
        <div className="space-y-1">
          <p className="text-[0.9375rem] font-semibold">
            {filledSlots.length > 0 ? `${filledSlots.length} slot dipilih` : `Belum ada ${mode === 'one_room_many_dates' ? 'waktu' : 'ruang'} dipilih`}
          </p>
          {direct && (
            <p className="text-[0.8125rem] text-muted-foreground">
              Langkah berikutnya: lengkapi proposal dan kebutuhan alat, lalu ajukan.
            </p>
          )}
        </div>
        <Button type="submit" size="lg" className="w-full shrink-0 sm:w-auto" disabled={processing || rulesLoading}>
          {processing ? 'Menyimpan…' : submitLabel}
        </Button>
      </section>
    </form>
  );
}

function StepHeader({ step, title, description }: { step: number; title: string; description: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-[0.8125rem] font-semibold text-white">{step}</span>
      <div>
        <h2 className="font-semibold tracking-tight text-[1.0625rem]">{title}</h2>
        <p className="text-muted-foreground text-[0.8125rem]">{description}</p>
      </div>
    </div>
  );
}

function Field({ id, label, hint, error, className, children }: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`space-y-2 ${className ?? ''}`}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? <p className="text-xs text-destructive">{error}</p> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
