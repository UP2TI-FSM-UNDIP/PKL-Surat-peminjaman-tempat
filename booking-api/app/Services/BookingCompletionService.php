<?php

namespace App\Services;

use App\Models\RoomBooking;
use Carbon\CarbonImmutable;

class BookingCompletionService
{
    /** Booking disetujui menjadi selesai begitu jam selesainya lewat. */
    public function completePastBookings(): int
    {
        $now = CarbonImmutable::now('Asia/Jakarta');

        return RoomBooking::where('status', 'APPROVED')
            ->where(fn ($query) => $query
                ->whereDate('booking_date', '<', $now->toDateString())
                ->orWhere(fn ($today) => $today
                    ->whereDate('booking_date', $now->toDateString())
                    ->where('end_time', '<=', $now->format('H:i:s'))))
            ->update(['status' => 'COMPLETED']);
    }
}
