<?php

namespace App\Http\Controllers\Web\Concerns;

use App\Models\Room;
use App\Services\CalendarService;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Inertia\Inertia;
use Inertia\OptionalProp;

/**
 * Rentang kalender dari query `from`/`to`/`room_id` (partial reload
 * BookingCalendar). Query tidak valid jatuh ke grid bulan berjalan.
 */
trait ResolvesCalendarRange
{
    /** @return array{0: string, 1: string, 2: int|null} */
    protected function calendarRange(Request $request): array
    {
        $validator = Validator::make($request->query(), [
            'from' => ['required', 'date_format:Y-m-d'],
            'to' => ['required', 'date_format:Y-m-d', 'after_or_equal:from'],
            'room_id' => ['nullable', 'integer', 'exists:rooms,id'],
        ]);

        if ($validator->fails()) {
            return $this->currentMonthRange();
        }

        $valid = $validator->validated();

        // Batas yang sama dengan API kalender lama (GET /api/calendar, sudah dihapus):
        // selisih maksimal 365 hari, agar satu request tidak memuat event
        // bertahun-tahun.
        $from = CarbonImmutable::parse($valid['from'], 'Asia/Jakarta');
        $to = CarbonImmutable::parse($valid['to'], 'Asia/Jakarta');
        if ($from->diffInDays($to) > 365) {
            return $this->currentMonthRange();
        }

        return [$valid['from'], $valid['to'], isset($valid['room_id']) ? (int) $valid['room_id'] : null];
    }

    /**
     * Prop `availability` untuk matriks ketersediaan ruang: ruang aktif plus
     * kalender rentang `availability_from`/`availability_to` (maks. 31 hari).
     * Hanya dimuat lewat partial reload; query tidak valid jatuh ke hari ini.
     */
    protected function availabilityProp(Request $request, CalendarService $calendar): OptionalProp
    {
        return Inertia::optional(function () use ($request, $calendar) {
            [$from, $to] = $this->availabilityRange($request);

            return [
                ...$calendar->forRange($from, $to),
                'rooms' => Room::where('status', 'ACTIVE')->orderBy('code')->toBase()->get(['id', 'code', 'name', 'type']),
            ];
        });
    }

    /** @return array{0: string, 1: string} */
    private function availabilityRange(Request $request): array
    {
        $validator = Validator::make($request->query(), [
            'availability_from' => ['required', 'date_format:Y-m-d'],
            'availability_to' => ['required', 'date_format:Y-m-d', 'after_or_equal:availability_from'],
        ]);

        if (! $validator->fails()) {
            $valid = $validator->validated();
            $from = CarbonImmutable::parse($valid['availability_from'], 'Asia/Jakarta');
            $to = CarbonImmutable::parse($valid['availability_to'], 'Asia/Jakarta');
            // Sama dengan MAX_RANGE_DAYS di RoomAvailabilityMatrix.
            if ($from->diffInDays($to) < 31) {
                return [$valid['availability_from'], $valid['availability_to']];
            }
        }

        $today = CarbonImmutable::today('Asia/Jakarta')->toDateString();

        return [$today, $today];
    }

    /**
     * Grid enam minggu (mulai Minggu) yang ditampilkan FullCalendar untuk bulan
     * berjalan, agar BookingCalendar tidak meminta ulang rentangnya saat dibuka.
     *
     * @return array{0: string, 1: string, 2: null}
     */
    private function currentMonthRange(): array
    {
        $from = CarbonImmutable::today('Asia/Jakarta')->startOfMonth()->startOfWeek(CarbonInterface::SUNDAY);

        return [$from->toDateString(), $from->addDays(41)->toDateString(), null];
    }
}
