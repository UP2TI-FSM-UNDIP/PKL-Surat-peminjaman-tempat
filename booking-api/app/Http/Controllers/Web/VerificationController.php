<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Services\RoomBookingService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Halaman publik tujuan QR bukti peminjaman. Token HMAC divalidasi di server.
 */
class VerificationController extends Controller
{
    public function show(Request $request, RoomBookingService $bookings, string $bookingId): Response
    {
        $booking = ctype_digit($bookingId)
            ? $bookings->verifiedBooking($bookingId, $request->query('token'))
            : null;

        return Inertia::render('verifikasi', ['booking' => $booking]);
    }
}
