<?php

namespace App\Policies;

use App\Models\RoomBooking;
use App\Models\User;

class RoomBookingPolicy
{
    /**
     * Detail, bukti, dan QR booking: peminjam, admin, approver booking, atau
     * pihak yang punya akses ke dokumennya (spv-sumberdaya hanya dokumen APPROVED).
     */
    public function view(User $user, RoomBooking $booking): bool
    {
        return $booking->booked_by === $user->id
            || $user->role?->slug === 'admin'
            || $booking->approved_by === $user->id
            || ($booking->document !== null && $user->can('view', $booking->document));
    }
}
