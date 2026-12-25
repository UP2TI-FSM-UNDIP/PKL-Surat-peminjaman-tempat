<?php

namespace App\Http\Controllers\Web\Peminjam;

use App\Http\Controllers\Controller;
use App\Http\Controllers\Web\Concerns\ResolvesCalendarRange;
use App\Services\CalendarService;
use App\Services\DocumentService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    use ResolvesCalendarRange;

    private const APPROVAL_BASE = [
        'staff-akademik' => '/staff-akademik',
        'spv-akademik' => '/spv-akademik',
        'wadek1' => '/wadek1',
    ];

    public function __invoke(Request $request, DocumentService $documents, CalendarService $calendar): Response
    {
        $user = $request->user();

        return Inertia::render('peminjam/index', [
            'approvalBase' => self::APPROVAL_BASE[$user->role?->slug] ?? null,
            'stats' => fn () => $documents->dashboardStats($user),
            'calendar' => fn () => $calendar->forRange(...$this->calendarRange($request)),
            'availability' => $this->availabilityProp($request, $calendar),
        ]);
    }
}
