<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Http\Requests\Reservation\CancelApprovedDocumentRequest;
use App\Models\Document;
use App\Services\DocumentService;
use App\Services\ReservationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Supervisor Sumberdaya membatalkan peminjaman yang sudah disetujui dan belum
 * dimulai. Pengganti GET /api/reservations/cancellable-approved dan
 * POST /api/reservations/{document}/cancel-approved dari main.
 */
class CancellationController extends Controller
{
    public const ROLES = ['spv-sumberdaya', 'admin'];

    private const BASE_PATH = '/spv-sumberdaya';

    public function __construct(private ReservationService $reservations)
    {
    }

    public function index(): Response
    {
        $documents = $this->reservations->cancellableApprovedDocuments();

        // shortcut: memakai halaman antrean approval; halaman khusus dibuat di fase 2.
        return Inertia::render('approval/queue', [
            'basePath' => self::BASE_PATH,
            'documents' => $documents,
            'pagination' => [
                'current_page' => 1,
                'last_page' => 1,
                'per_page' => count($documents),
                'total' => count($documents),
            ],
        ]);
    }

    public function show(Request $request, DocumentService $documents, string $documentId): Response
    {
        $document = Document::findByKeyOrFail($documentId);
        abort_if($request->user()->cannot('view', $document), 403);

        $document = $documents->showDocument($document->id, $request->user());

        return Inertia::render('approval/show', [
            'basePath' => self::BASE_PATH,
            'document' => $document,
            'summary' => $this->reservations->summary($document),
            'cancellable' => $this->reservations->isCancellableApproved($document),
        ]);
    }

    public function cancel(CancelApprovedDocumentRequest $request, string $documentId): RedirectResponse
    {
        $document = Document::findByKeyOrFail($documentId);

        $this->reservations->cancelApprovedDocument($document, $request->user(), trim($request->validated('reason')));

        return redirect()->route('spv-sumberdaya.home')->with('success', 'Peminjaman dibatalkan.');
    }
}
