<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Models\Document;
use App\Models\RoomBooking;
use App\Services\RoomBookingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * File ber-session untuk <img>/<iframe>/tautan unduh. Error dikembalikan
 * sebagai status polos, bukan halaman Inertia.
 */
class FileController extends Controller
{
    public function __construct(private RoomBookingService $bookings)
    {
    }

    public function documentFile(Request $request, string $id, string $type): StreamedResponse
    {
        $document = Document::findByKeyOrFail($id);

        abort_if($request->user()->cannot('view', $document), 403);
        abort_if($type !== 'proposal' || ! $document->file_proposal, 404);

        $disk = Storage::disk('private');
        abort_unless($disk->exists($document->file_proposal), 404);

        return $disk->response($document->file_proposal, basename($document->file_proposal), [
            'Content-Type' => 'application/pdf',
            'Cache-Control' => 'no-cache, no-store, must-revalidate',
            'Pragma' => 'no-cache',
            'Expires' => '0',
        ], 'inline');
    }

    public function qrcode(Request $request, int $id): Response
    {
        $booking = RoomBooking::findOrFail($id);

        abort_if($request->user()->cannot('view', $booking), 403);
        abort_unless(in_array($booking->status, ['APPROVED', 'COMPLETED'], true), 400);

        $qr = $this->bookings->qrCode($booking);

        return response($qr['content'], 200, $qr['headers']);
    }

    public function receipt(Request $request, int $id): JsonResponse
    {
        $booking = RoomBooking::findOrFail($id);

        abort_if($request->user()->cannot('view', $booking), 403);

        return response()->json([
            'success' => true,
            'data' => $this->bookings->getReceiptData($booking),
        ]);
    }
}
