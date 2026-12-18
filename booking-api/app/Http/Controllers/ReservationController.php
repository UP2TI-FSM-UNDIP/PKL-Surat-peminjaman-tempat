<?php

namespace App\Http\Controllers;

use App\Services\ReservationService;
use App\Http\Requests\Reservation\CheckAvailabilityBatchRequest;

class ReservationController extends Controller
{
    /** Semua role aktif boleh meminjam: peminjam, dosen, admin, dan para penyetuju. */
    public const BORROWER_ROLES = ['peminjam', 'dosen', 'admin', 'spv-sumberdaya', 'staff-akademik', 'spv-akademik', 'wadek1'];

    /** JSON internal wizard reservasi: `POST /rooms/check-availability-batch` (routes/web.php). */
    public function checkAvailability(CheckAvailabilityBatchRequest $request, ReservationService $service)
    {
        return response()->json([
            'success' => true,
            'data' => $service->checkAvailability($request->validated()['slots'], $request->input('exclude_document_id')),
        ]);
    }
}
