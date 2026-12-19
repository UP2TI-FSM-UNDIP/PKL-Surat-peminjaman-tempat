<?php

namespace App\Http\Controllers\Web\Admin;

use App\Http\Controllers\Controller;
use App\Http\Controllers\Web\Concerns\ResolvesCalendarRange;
use App\Models\Room;
use App\Models\RoomBooking;
use App\Models\User;
use App\Services\CalendarService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    use ResolvesCalendarRange;

    public function __invoke(Request $request, CalendarService $calendar): Response
    {
        return Inertia::render('admin/index', [
            // Pengganti GET /api/admin/dashboard/stats lama.
            'stats' => fn () => [
                'pending_approvals' => RoomBooking::where('status', 'PENDING')->count(),
                'active_rooms' => Room::where('status', 'ACTIVE')->count(),
                'total_users' => User::count(),
            ],
            'calendar' => fn () => $calendar->forRange(...$this->calendarRange($request)),
            'availability' => $this->availabilityProp($request, $calendar),
        ]);
    }
}
