<?php

namespace App\Http\Controllers\Web\Concerns;

use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

/**
 * Rentang kalender dari query `from`/`to`/`room_id` (partial reload
 * BookingCalendar). Query tidak valid jatuh ke bulan berjalan.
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

    /** @return array{0: string, 1: string, 2: null} */
    private function currentMonthRange(): array
    {
        $today = CarbonImmutable::today('Asia/Jakarta');

        return [$today->startOfMonth()->toDateString(), $today->endOfMonth()->toDateString(), null];
    }
}
