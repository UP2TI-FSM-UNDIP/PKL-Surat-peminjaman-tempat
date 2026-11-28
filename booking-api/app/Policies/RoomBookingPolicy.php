<?php

namespace App\Policies;

use App\Models\RoomBooking;
use App\Models\User;

class RoomBookingPolicy
{
    /**
     * Detail, bukti, dan QR booking: peminjam, admin, spv-sumberdaya,
     * approver booking, atau pihak yang punya akses ke dokumennya.
     */
    public function view(User $user, RoomBooking $booking): bool
    {
        return $booking->booked_by === $user->id
            || in_array($user->role?->slug, ['admin', 'spv-sumberdaya'], true)
            || $booking->approved_by === $user->id
            || ($booking->document !== null && $user->can('view', $booking->document));
    }
}
