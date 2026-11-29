<?php

namespace App\Http\Controllers;

use App\Services\RoomBookingService;
use Illuminate\Http\Request;

class RoomBookingController extends Controller
{
    protected RoomBookingService $bookingService;

    public function __construct(RoomBookingService $bookingService)
    {
        $this->bookingService = $bookingService;
    }

    /**
     * Halaman verifikasi publik (tujuan QR code). Tidak butuh login, tetapi
     * wajib membawa token HMAC yang hanya ada di QR code. Hanya mengembalikan
     * data yang diperlukan untuk memverifikasi peminjaman (tanpa data pribadi).
     */
    public function verify(Request $request, $id)
    {
        $booking = $this->bookingService->verifiedBooking($id, $request->query('token'));

        if ($booking === null) {
            return response()->json([
                'success' => false,
                'message' => 'Bukti peminjaman tidak valid atau tidak ditemukan',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $booking,
        ]);
    }
}
