<?php

namespace App\Http\Controllers\Web\Peminjam;

use App\Http\Controllers\Controller;
use App\Services\CalendarService;
use App\Services\DocumentService;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    private const APPROVAL_BASE = [
        'spv-sumberdaya' => '/spv-sumberdaya',
        'manajer-tata-usaha' => '/manajer-tata-usaha',
        'wadek2' => '/wadek2',
    ];

    public function __invoke(Request $request, DocumentService $documents, CalendarService $calendar): Response
    {
        $user = $request->user();

        return Inertia::render('peminjam/index', [
            'approvalBase' => self::APPROVAL_BASE[$user->role?->slug] ?? null,
            'stats' => fn () => $this->stats($documents->listDocuments($user, ['mine' => 1, 'per_page' => 100])),
            'calendar' => fn () => $calendar->forRange(...$this->range($request)),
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

    /** @return array{0: string, 1: string, 2: int|null} */
    private function range(Request $request): array
    {
        $validator = Validator::make($request->query(), [
            'from' => ['required', 'date_format:Y-m-d'],
            'to' => ['required', 'date_format:Y-m-d', 'after_or_equal:from'],
            'room_id' => ['nullable', 'integer', 'exists:rooms,id'],
        ]);

        if ($validator->fails()) {
            $today = CarbonImmutable::today('Asia/Jakarta');

            return [$today->startOfMonth()->toDateString(), $today->endOfMonth()->toDateString(), null];
        }

        $valid = $validator->validated();

        return [$valid['from'], $valid['to'], isset($valid['room_id']) ? (int) $valid['room_id'] : null];
    }
}
