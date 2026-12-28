<?php

namespace App\Http\Controllers\Web;

use App\Exceptions\ApprovalDomainException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Document\ApproveDocumentRequest;
use App\Http\Requests\Document\RejectDocumentRequest;
use App\Http\Requests\Document\ReviseDocumentRequest;
use App\Models\Document;
use App\Services\DocumentService;
use App\Services\ReservationService;
use App\Services\WorkflowEngine;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Antrean, riwayat, detail, dan aksi approval untuk ketiga role approver
 * (Staff Akademik, Supervisor Akademik, Wakil Dekan 1).
 * Role (dan base path halaman) diambil dari prefix route; logika workflow
 * ada di WorkflowEngine.
 */
class ApprovalController extends Controller
{
    public const ROLES = ['staff-akademik', 'spv-akademik', 'wadek1'];

    private const FAILURE_MESSAGES = [
        'approve' => 'Gagal menyetujui dokumen. Silakan coba lagi.',
        'reject' => 'Gagal menolak dokumen. Silakan coba lagi.',
        'revise' => 'Gagal mengembalikan dokumen. Silakan coba lagi.',
    ];

    public function __construct(
        private DocumentService $documents,
        private WorkflowEngine $workflow,
    ) {
    }

    public function index(Request $request): Response
    {
        $pending = $this->documents->listDocuments($request->user(), 'pending');

        return Inertia::render('approval/queue', $this->listProps($request, $pending));
    }

    public function history(Request $request): Response
    {
        $processed = $this->documents->listDocuments($request->user(), 'processed');

        return Inertia::render('approval/history', $this->listProps($request, $processed));
    }

    public function show(Request $request, ReservationService $reservations, string $documentId): Response
    {
        $document = Document::findByKeyOrFail($documentId);
        abort_if($request->user()->cannot('view', $document), 403);

        $document = $this->documents->showDocument($document->id, $request->user());

        return Inertia::render('approval/show', [
            'basePath' => $this->basePath($request),
            'document' => $document,
            'summary' => $reservations->summary($document),
        ]);
    }

    public function approve(ApproveDocumentRequest $request, string $documentId): RedirectResponse
    {
        return $this->process($request, $documentId, 'approve',
            fn (Document $document) => $this->workflow->approveDocument($document, $request->user(), $request->validated()['note'] ?? null));
    }

    public function reject(RejectDocumentRequest $request, string $documentId): RedirectResponse
    {
        return $this->process($request, $documentId, 'reject',
            fn (Document $document) => $this->documents->rejectDocument($document, $request->user(), $request->validated()['note']));
    }

    public function revise(ReviseDocumentRequest $request, string $documentId): RedirectResponse
    {
        return $this->process($request, $documentId, 'revise',
            fn (Document $document) => $this->documents->reviseDocument($document, $request->user(), $request->validated()['note']));
    }

    /**
     * Aturan disalin dari API dokumen lama: hanya pemegang saat ini,
     * hanya dokumen IN_PROGRESS. Hanya ApprovalDomainException yang menampilkan
     * pesannya; galat lain memakai pesan umum agar detail internal tidak bocor.
     */
    private function process(Request $request, string $documentId, string $action, \Closure $run): RedirectResponse
    {
        $document = Document::with(['unit', 'workflow'])->whereKeyOrPublicId($documentId)->firstOrFail();
        abort_if($request->user()->cannot('process', $document), 403);

        if ($document->status !== 'IN_PROGRESS') {
            return back()->withErrors(['status' => 'Dokumen tidak dapat diproses.']);
        }

        try {
            $run($document);
        } catch (\Throwable $e) {
            $safe = $e instanceof ApprovalDomainException;
            $context = [
                'document_id' => $document->id,
                'action' => $action,
                'exception' => $e::class,
            ];
            if ($safe) {
                $context['reason'] = $e->getMessage();
            }
            Log::error("Failed to {$action} document", $context);

            return back()->with('error', $safe ? $e->getMessage() : self::FAILURE_MESSAGES[$action]);
        }

        return redirect()->route($this->role($request).'.home')->with('success', 'Keputusan tersimpan.');
    }

    private function listProps(Request $request, LengthAwarePaginator $paginator): array
    {
        return [
            'basePath' => $this->basePath($request),
            'documents' => $paginator->items(),
            'pagination' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ];
    }

    /** `staff-akademik`, `spv-akademik`, atau `wadek1` dari prefix route. */
    private function role(Request $request): string
    {
        return trim((string) $request->route()->getPrefix(), '/');
    }

    private function basePath(Request $request): string
    {
        return '/'.$this->role($request);
    }
}
