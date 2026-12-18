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
            'stats' => fn () => $this->stats($documents->listDocuments($user, ['mine' => 1, 'per_page' => 100])),
            'calendar' => fn () => $calendar->forRange(...$this->calendarRange($request)),
            'availability' => $this->availabilityProp($request, $calendar),
        ]);
    }

    /**
     * Sama dengan dashboard SPA: hitungan dari 100 pengajuan terbaru milik
     * user, plus total antrean/riwayat untuk approver.
     */
    private function stats(array $lists): array
    {
        $mine = collect($lists['my_documents']->items());
        $count = fn (array $statuses) => $mine->whereIn('status', $statuses)->count();

        return [
            'total' => $mine->count(),
            'approved' => $count(['APPROVED']),
            'in_progress' => $count(['IN_PROGRESS']),
            'needs_action' => $count(['DRAFT', 'REVISION']),
            'pending' => $lists['pending_documents']->total(),
            'processed' => $lists['processed_documents']->total(),
        ];
    }
}
