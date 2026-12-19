<?php

namespace App\Http\Controllers\Web\Peminjam;

use App\Http\Controllers\Controller;
use App\Http\Requests\Reservation\CancelReservationRequest;
use App\Http\Requests\Reservation\StoreReservationRequest;
use App\Http\Requests\Reservation\UpdateReservationProposalRequest;
use App\Models\Document;
use App\Services\DocumentService;
use App\Services\ReservationService;
use App\Services\RoomService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Wizard, detail, dan proposal (berikut ringkasan) reservasi milik peminjam.
 * Logika bisnis tetap di ReservationService/DocumentService.
 */
class ReservationPageController extends Controller
{
    public function __construct(
        private ReservationService $reservations,
        private DocumentService $documents,
    ) {
    }

    public function create(Request $request, RoomService $rooms): Response
    {
        $tanggal = (string) $request->query('tanggal', '');
        $jenis = $request->query('jenis');

        return Inertia::render('peminjam/pinjam/baru', [
            'rooms' => $rooms->listRooms(['status' => 'ACTIVE', 'per_page' => 500])->items(),
            'tanggal' => preg_match('/^\d{4}-\d{2}-\d{2}$/', $tanggal) ? $tanggal : null,
            'jenis' => in_array($jenis, ['pinjam', 'reservasi'], true) ? $jenis : null,
        ]);
    }

    public function store(StoreReservationRequest $request): RedirectResponse
    {
        $document = $this->reservations->create($request->user(), $request->validated());

        // Toast "Reservasi berhasil disimpan." dengan aksi ke proposal dirender klien dari flash `created`.
        return redirect()->route('peminjam.pinjam.index')->with('created', $this->key($document));
    }

    public function show(Request $request, string $id): Response
    {
        return $this->render('peminjam/pinjam/show', $request, $id);
    }

    public function proposal(Request $request, string $id): Response
    {
        return $this->render('peminjam/pinjam/proposal', $request, $id);
    }

    /** Ringkasan sudah digabung ke halaman proposal; URL lama tetap diarahkan. */
    public function summary(string $id): RedirectResponse
    {
        return redirect()->route('peminjam.pinjam.proposal', $id);
    }

    public function updateProposal(UpdateReservationProposalRequest $request, string $id): RedirectResponse
    {
        $document = Document::findByKeyOrFail($id);
        abort_if($request->user()->cannot('manage', $document), 403);

        $data = $request->validated();
        $data['content'] = $request->input('content', []);
        $this->reservations->updateProposal($document, $request->user(), $data, $request->file('proposal'));

        return back()->with('success', 'Proposal disimpan.');
    }

    public function cancel(CancelReservationRequest $request, string $id): RedirectResponse
    {
        $document = Document::findByKeyOrFail($id);
        abort_if($request->user()->cannot('manage', $document), 403);

        $this->reservations->cancel($document, $request->user(), $request->input('reason'));

        return back()->with('success', 'Reservasi dibatalkan.');
    }

    public function submit(Request $request, string $id): RedirectResponse
    {
        $document = Document::findByKeyOrFail($id);
        // Seperti main, penolakan dan kegagalan submit tampil inline di form proposal (submitError).
        if ($request->user()->cannot('submit', $document)) {
            return back()->withErrors(['authorization' => 'Anda tidak berhak mengajukan dokumen ini.']);
        }

        if (! in_array($document->status, ['DRAFT', 'REVISION'], true)) {
            return back()->withErrors(['status' => 'Dokumen tidak dapat diproses. Muat ulang halaman.']);
        }

        try {
            $this->documents->submitDocument($document, $request->user());
        } catch (ValidationException $e) {
            throw $e;
        } catch (\Exception $e) {
            // Kegagalan workflow (mis. approver tidak ada) ditampilkan inline seperti main.
            Log::error('Failed to submit document', ['document_id' => $document->id, 'error' => $e->getMessage()]);

            return back()->withErrors(['submit' => $e->getMessage()]);
        }

        return redirect()->route('peminjam.pinjam.show', $this->key($document))
            ->with('success', 'Peminjaman diajukan.');
    }

    private function render(string $component, Request $request, string $id): Response
    {
        $document = Document::findByKeyOrFail($id);
        abort_if($request->user()->cannot('view', $document), 403);

        $document = $this->documents->showDocument($document->id, $request->user());

        return Inertia::render($component, [
            'document' => $document,
            'summary' => $this->reservations->summary($document),
        ]);
    }

    private function key(Document $document): string
    {
        return $document->public_id ?: (string) $document->id;
    }
}
