<?php

namespace App\Http\Controllers\Web\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Reservation\StoreReservationRequest;
use App\Models\RoomBooking;
use App\Services\ReservationService;
use App\Services\RoomBookingService;
use App\Services\RoomService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Daftar peminjaman admin, penyelesaian booking lewat waktu, dan booking manual.
 */
class BookingController extends Controller
{
    private const STATUSES = ['ALL', 'PENDING', 'APPROVED'];

    public function index(Request $request, RoomBookingService $bookings): Response
    {
        $status = $request->query('status');

        return Inertia::render('admin/peminjaman/index', [
            // SPA memuat halaman pertama (15 terbaru) lalu memfilter di browser.
            'bookings' => fn () => $bookings->listBookings($request->user(), [])->items(),
            'filters' => [
                'status' => in_array($status, self::STATUSES, true) ? $status : 'ALL',
                'search' => (string) $request->query('search', ''),
            ],
        ]);
    }

    public function complete(int $id, RoomBookingService $bookings): RedirectResponse
    {
        $booking = RoomBooking::findOrFail($id);

        if ($booking->status !== 'APPROVED') {
            return back()->with('error', 'Hanya booking dengan status APPROVED yang bisa diselesaikan');
        }

        $bookings->completeBooking($booking);

        return back();
    }

    public function create(RoomService $rooms): Response
    {
        return Inertia::render('admin/peminjaman/baru', [
            'rooms' => $rooms->listRooms(['status' => 'ACTIVE', 'per_page' => 500])->items(),
        ]);
    }

    public function store(StoreReservationRequest $request, ReservationService $reservations): RedirectResponse
    {
        // Admin + intent submit → langsung APPROVED (ReservationService::create).
        $reservations->create($request->user(), $request->validated());

        return redirect()->route('admin.peminjaman.index');
    }
}
