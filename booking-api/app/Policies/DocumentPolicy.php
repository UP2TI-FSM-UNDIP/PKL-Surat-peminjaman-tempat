<?php

namespace App\Policies;

use App\Models\Document;
use App\Models\User;
use App\Services\DocumentService;

class DocumentPolicy
{
    public function __construct(private DocumentService $documents)
    {
    }

    /**
     * Admin, pembuat, pemegang saat ini, atau pihak yang pernah memproses.
     */
    public function view(User $user, Document $document): bool
    {
        return $this->documents->checkDocumentAccess($document, $user);
    }

    /**
     * Approve, reject, dan revise hanya oleh pemegang dokumen saat ini.
     */
    public function process(User $user, Document $document): bool
    {
        return $document->current_holder_id === $user->id;
    }

    /**
     * Ubah proposal dan batalkan reservasi: pembuat atau admin
     * (sama dengan ReservationController::assertCanManage).
     */
    public function manage(User $user, Document $document): bool
    {
        return $document->creator_id === $user->id || $user->isAdmin();
    }

    /** Mengajukan dokumen hanya oleh pembuatnya. */
    public function submit(User $user, Document $document): bool
    {
        return $document->creator_id === $user->id;
    }
}
