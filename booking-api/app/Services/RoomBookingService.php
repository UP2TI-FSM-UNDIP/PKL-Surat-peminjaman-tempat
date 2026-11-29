<?php

namespace App\Services;

use App\Models\RoomBooking;
use App\Models\User;

class RoomBookingService
{
    public function listBookings(User $user, array $filters)
    {
        $query = RoomBooking::with(['room', 'document', 'bookedBy.unit', 'approvedBy']);

        if (!empty($filters['my_bookings'])) {
            $query->where('booked_by', $user->id);
        }

        if (!empty($filters['my_unit_bookings']) && $user->unit_id) {
            $query->whereHas('bookedBy', function ($q) use ($user) {
                $q->where('unit_id', $user->unit_id);
            });
        }

        if (isset($filters['document_id'])) {
            $query->where('document_id', $filters['document_id']);
        }

        if (isset($filters['room_id'])) {
            $query->where('room_id', $filters['room_id']);
        }

        if (isset($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (isset($filters['date_from'])) {
            $query->where('booking_date', '>=', $filters['date_from']);
        }
        if (isset($filters['date_to'])) {
            $query->where('booking_date', '<=', $filters['date_to']);
        }

        $bookings = $query->latest('booking_date')->latest('start_time')->paginate($filters['per_page'] ?? 15);

        $bookings->getCollection()->transform(function ($booking) {
            $data = $booking->toArray();
            $data['booked_by_user'] = $booking->bookedBy ? [
                'id' => $booking->bookedBy->id,
                'name' => $booking->bookedBy->name,
                'email' => $booking->bookedBy->email,
                'unit_code' => $booking->bookedBy->unit?->code,
                'unit_name' => $booking->bookedBy->unit?->name,
            ] : null;
            return $data;
        });

        return $bookings;
    }

    public function completeBooking(RoomBooking $booking): void
    {
        $booking->complete();
    }

    /**
     * Generate receipt data for printing
     */
    public function getReceiptData(RoomBooking $booking): array
    {
        $booking->load(['room', 'document', 'bookedBy.unit', 'approvedBy']);

        return [
            'booking_id' => $booking->id,
            'booking_date' => $booking->booking_date->translatedFormat('d F Y'),
            'day' => $booking->booking_date->translatedFormat('l'),
            'start_time' => substr($booking->start_time, 0, 5),
            'end_time' => substr($booking->end_time, 0, 5),
            'duration_hours' => $booking->getDurationInHours(),
            'purpose' => $booking->purpose,
            'special_requirements' => $booking->special_requirements,
            'expected_participants' => $booking->expected_participants,
            'status' => $booking->status,

            'room' => [
                'name' => $booking->room->name,
                'code' => $booking->room->code,
                'capacity' => $booking->room->capacity,
            ],

            'booked_by' => [
                'name' => $booking->bookedBy?->name,
                'email' => $booking->bookedBy?->email,
                'unit' => $booking->bookedBy?->unit?->name,
            ],

            'approved_by' => $booking->approvedBy ? [
                'name' => $booking->approvedBy->name,
                'approved_at' => $booking->approved_at?->translatedFormat('d F Y H:i'),
            ] : null,

            'document' => $booking->document ? [
                'id' => $booking->document->id,
                'title' => $booking->document->title,
                'status' => $booking->document->status,
            ] : null,

            'created_at' => $booking->created_at->translatedFormat('d F Y H:i'),
            'qr_url' => route('room-bookings.qrcode', $booking->id),
            'receipt_url' => route('room-bookings.receipt', $booking->id),
        ];
    }

    /**
     * QR bukti peminjaman berisi URL halaman verifikasi. PNG bila ext-imagick
     * tersedia, selain itu SVG.
     *
     * @return array{content: string, headers: array<string, string>}
     */
    public function qrCode(RoomBooking $booking): array
    {
        $verificationUrl = $booking->verificationUrl();

        try {
            $content = \SimpleSoftwareIO\QrCode\Facades\QrCode::format('png')
                ->size(300)
                ->margin(2)
                ->errorCorrection('M')
                ->generate($verificationUrl);
            $contentType = 'image/png';
            $filename = 'bukti-peminjaman-' . $booking->id . '.png';
        } catch (\Throwable $e) {
            if (! str_contains($e->getMessage(), 'imagick')) {
                throw $e;
            }

            $content = \SimpleSoftwareIO\QrCode\Facades\QrCode::format('svg')
                ->size(300)
                ->margin(2)
                ->errorCorrection('M')
                ->generate($verificationUrl);
            $contentType = 'image/svg+xml';
            $filename = 'bukti-peminjaman-' . $booking->id . '.svg';
        }

        return [
            'content' => (string) $content,
            'headers' => [
                'Content-Type' => $contentType,
                'Content-Disposition' => 'inline; filename="' . $filename . '"',
                'Cache-Control' => 'private, max-age=3600',
                'X-Verification-Url' => $verificationUrl,
            ],
        ];
    }

    /**
     * Data publik bukti peminjaman untuk halaman verifikasi QR. Null bila
     * booking tidak ada atau token HMAC salah. Tanpa data pribadi.
     */
    public function verifiedBooking(int|string $id, mixed $token): ?array
    {
        $booking = RoomBooking::with(['room', 'bookedBy.unit', 'approvedBy', 'document'])->find($id);

        if (! $booking || ! $booking->isValidVerificationToken(is_string($token) ? $token : null)) {
            return null;
        }

        return [
            'id' => $booking->id,
            'status' => $booking->status,
            'room' => $booking->room ? [
                'name' => $booking->room->name,
                'code' => $booking->room->code,
            ] : null,
            'booking_date' => $booking->booking_date->toDateString(),
            'day' => $booking->booking_date->translatedFormat('l'),
            'start_time' => substr($booking->start_time, 0, 5),
            'end_time' => substr($booking->end_time, 0, 5),
            'purpose' => $booking->purpose,
            'event_name' => $booking->document?->content['event_name'] ?? null,
            'unit' => $booking->bookedBy?->unit?->name,
            'approved_by' => $booking->approvedBy?->name,
            'approved_at' => $booking->approved_at?->toIso8601String(),
        ];
    }
}
