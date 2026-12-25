<?php

namespace App\Services;

use App\Models\Document;
use App\Models\DocumentLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class DocumentService
{
    protected WorkflowEngine $workflowEngine;

    public function __construct(WorkflowEngine $workflowEngine)
    {
        $this->workflowEngine = $workflowEngine;
    }

    /** Satu daftar dokumen: `my` (milik sendiri), `pending` (antrean), atau `processed` (riwayat). */
    public function listDocuments(User $user, string $list, array $filters = []): LengthAwarePaginator
    {
        $documents = $this->documentQuery($user, $list, $filters)
            ->latest()
            ->paginate($filters['per_page'] ?? 10, ['*'], "page_{$list}");

        if ($list === 'my' && !$user->isAdmin()) {
            $documents->getCollection()->transform(function ($doc) {
                $doc->current_holder_info = $doc->currentHolder ? [
                    'id' => $doc->currentHolder->id,
                    'name' => $doc->currentHolder->name,
                    'role' => $doc->currentHolder->role?->name ?? 'Unknown',
                ] : null;
                return $doc;
            });
        }

        return $documents;
    }

    /**
     * Angka dashboard: hitungan dari 100 pengajuan terbaru milik user,
     * plus total antrean/riwayat untuk approver.
     */
    public function dashboardStats(User $user): array
    {
        $mine = $this->documentQuery($user, 'my', ['mine' => 1])->latest()->limit(100)->pluck('status');
        $count = fn (array $statuses) => $mine->intersect($statuses)->count();

        return [
            'total' => $mine->count(),
            'approved' => $count(['APPROVED']),
            'in_progress' => $count(['IN_PROGRESS']),
            'needs_action' => $count(['DRAFT', 'REVISION']),
            'pending' => $this->documentQuery($user, 'pending')->count(),
            'processed' => $this->documentQuery($user, 'processed')->count(),
        ];
    }

    private function documentQuery(User $user, string $list, array $filters = []): Builder
    {
        $query = $user->isAdmin()
            ? $this->adminDocumentQuery($user, $list, $filters)
            : $this->userDocumentQuery($user, $list, $filters);

        if (!empty($filters['workflow_id'])) {
            $query->where('workflow_id', $filters['workflow_id']);
        }
        $this->applySearch($query, $filters['q'] ?? null);

        return $query;
    }

    private function adminDocumentQuery(User $user, string $list, array $filters): Builder
    {
        $query = Document::with(['workflow', 'currentHolder', 'creator', 'unit', 'logs']);

        if (!empty($filters['unit_id'])) {
            $query->where('unit_id', $filters['unit_id']);
        }

        return match ($list) {
            'my' => $query
                // `mine=1`: halaman "Pengajuan saya" admin hanya menampilkan dokumen buatannya sendiri.
                ->when(filter_var($filters['mine'] ?? false, FILTER_VALIDATE_BOOLEAN), fn ($q) => $q->where('creator_id', $user->id))
                ->when(!empty($filters['status']), fn ($q) => $q->whereIn('status', $this->statusFilter($filters['status']))),
            'pending' => $query->whereIn('status', ['IN_PROGRESS', 'REVISION']),
            'processed' => $query->whereIn('status', ['APPROVED', 'REJECTED', 'RETURNED', 'EXPIRED', 'CANCELLED']),
        };
    }

    private function userDocumentQuery(User $user, string $list, array $filters): Builder
    {
        $query = match ($list) {
            'my' => Document::with(['workflow', 'currentHolder.role', 'creator', 'unit', 'logs.user.unit'])
                ->where('creator_id', $user->id),
            'pending' => Document::with(['workflow', 'creator', 'unit'])
                ->where('current_holder_id', $user->id)
                ->whereIn('status', ['IN_PROGRESS', 'REVISION']),
            'processed' => Document::with(['workflow', 'currentHolder', 'creator', 'unit', 'logs.user.role'])
                ->whereIn('id', DocumentLog::select('document_id')
                    ->where('user_id', $user->id)
                    ->whereIn('action', ['APPROVED', 'REJECTED', 'RETURNED']))
                ->where(function ($query) use ($user) {
                    $query->where('current_holder_id', '!=', $user->id)
                          ->orWhereNull('current_holder_id');
                }),
        };

        if ($list !== 'pending' && !empty($filters['status'])) {
            $query->whereIn('status', $this->statusFilter($filters['status']));
        }

        return $query;
    }

    private function applySearch($query, ?string $search): void
    {
        if (!$search) return;

        $search = trim($search);

        $query->where(function ($q) use ($search) {
            $q->where('id', $search)
              ->orWhere('title', 'like', "%{$search}%")
              ->orWhereHas('creator', function ($q2) use ($search) {
                  $q2->where('name', 'like', "%{$search}%");
              })
              ->orWhereHas('unit', function ($q2) use ($search) {
                  $q2->where('name', 'like', "%{$search}%");
              });
        });
    }

    public function showDocument(int|string $id, User $user): Document
    {
        $document = Document::with([
            'workflow.steps',
            'currentHolder.role',
            'currentHolder.unit',
            'creator.role',
            'unit',
            'logs.user.role',
            'roomBookings',
        ])->whereKeyOrPublicId($id)->firstOrFail();

        if (!$this->checkDocumentAccess($document, $user)) {
            throw new \Exception('Anda tidak memiliki akses untuk melihat dokumen ini', 403);
        }

        return $document;
    }

    public function submitDocument(Document $document, User $user): Document
    {
        if ($user->isAdmin()) {
            $document->update(['status' => 'APPROVED', 'completed_at' => now(), 'current_holder_id' => null]);
            $document->roomBookings()->where('status', 'PENDING')->update(['status' => 'APPROVED', 'approved_by' => $user->id, 'approved_at' => now()]);
            DocumentLog::create(['document_id' => $document->id, 'user_id' => $user->id, 'action' => 'APPROVED', 'note' => 'Manual booking oleh admin']);

            return $document->fresh(['roomBookings', 'logs']);
        }

        if ($document->reservation_deadline && $document->reservation_deadline->lt(today('Asia/Jakarta'))) {
            throw ValidationException::withMessages(['reservation_deadline' => ['Reservasi sudah melewati deadline.']]);
        }

        $completeness = app(ProposalCompletenessService::class)->evaluate($document);
        if (!$completeness['is_complete']) {
            throw ValidationException::withMessages(['proposal' => ['Proposal belum lengkap.'], 'missing' => $completeness['missing_fields']]);
        }

        $conflicts = app(ReservationService::class)->checkAvailability(
            ($document->content['slots'] ?? []),
            $document->id
        );
        if (!$conflicts['available']) {
            throw ValidationException::withMessages(['slots' => ['Slot bentrok.']]);
        }

        $document->workflow->steps()->where('step_order', 1)->firstOrFail();

        DB::transaction(function () use ($document, $user) {
            $document->update([
                'status' => 'IN_PROGRESS',
                'current_step_order' => 1,
                'proposal_completed_at' => $document->proposal_completed_at ?? now(),
            ]);

            DocumentLog::create(['document_id' => $document->id, 'user_id' => $user->id, 'action' => 'SUBMITTED', 'note' => 'Dokumen diajukan']);

            // Tahap pertama; tahap milik pengaju sendiri dilewati otomatis.
            $this->workflowEngine->routeToStep($document, 1, $user);
        });

        return $document->fresh(['currentHolder', 'roomBookings']);
    }

    public function approveDocument(Document $document, User $user, ?string $note): string
    {
        return $this->workflowEngine->approveDocument($document, $user, $note);
    }

    public function reviseDocument(Document $document, User $user, string $note): string
    {
        return $this->workflowEngine->reviseDocument($document, $user, $note);
    }

    public function rejectDocument(Document $document, User $user, string $note): string
    {
        return $this->workflowEngine->rejectDocument($document, $user, $note);
    }

    public function checkDocumentAccess(Document $document, User $user): bool
    {
        $isAdmin = $user->role?->slug === 'admin';
        $isCreator = $document->creator_id === $user->id;
        $isCurrentHolder = $document->current_holder_id === $user->id;

        // Pengelola sumberdaya meninjau peminjaman disetujui sebelum membatalkannya.
        $isResourceManager = $user->role?->slug === 'spv-sumberdaya' && $document->status === 'APPROVED';

        $hasProcessed = DocumentLog::where('document_id', $document->id)
            ->where('user_id', $user->id)
            ->whereIn('action', ['APPROVED', 'REJECTED', 'SUBMITTED', 'RETURNED', 'CANCELLED'])
            ->exists();

        return $isAdmin || $isCreator || $isCurrentHolder || $isResourceManager || $hasProcessed;
    }

    /** Filter status boleh berisi beberapa nilai dipisah koma, mis. "DRAFT,REVISION". */
    private function statusFilter(string|array $status): array
    {
        $values = is_array($status) ? $status : explode(',', $status);

        return array_values(array_filter(array_map(fn ($v) => strtoupper(trim((string) $v)), $values)));
    }
}
