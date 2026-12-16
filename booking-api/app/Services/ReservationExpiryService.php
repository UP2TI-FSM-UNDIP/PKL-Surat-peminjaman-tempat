<?php

namespace App\Services;

use App\Models\Document;
use App\Models\DocumentLog;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

class ReservationExpiryService
{
    public function expire(bool $dryRun): array
    {
        $now = CarbonImmutable::now('Asia/Jakarta');

        $query = Document::where(function (Builder $query) use ($now) {
            // Draft/revisi melewati batas waktu reservasi.
            $query->whereIn('status', ['DRAFT', 'REVISION'])
                ->whereNotNull('reservation_deadline')
                ->whereDate('reservation_deadline', '<', $now->toDateString());
        })->orWhere(function (Builder $query) use ($now) {
            // Sudah diajukan, tetapi belum disetujui saat jadwal pertama dimulai.
            $query->where('status', 'IN_PROGRESS')
                ->whereHas('roomBookings', fn (Builder $booking) => $booking
                    ->where('status', 'PENDING')
                    ->where(fn (Builder $started) => $started
                        ->whereDate('booking_date', '<', $now->toDateString())
                        ->orWhere(fn (Builder $today) => $today
                            ->whereDate('booking_date', $now->toDateString())
                            ->where('start_time', '<=', $now->format('H:i:s')))));
        });

        $count = 0;
        $query->chunkById(100, function ($documents) use ($dryRun, &$count) {
            foreach ($documents as $document) {
                $count++;
                if ($dryRun) continue;

                $unapproved = $document->status === 'IN_PROGRESS';

                DB::transaction(function () use ($document, $unapproved) {
                    $document->update(['status' => 'EXPIRED', 'expired_at' => now(), 'current_holder_id' => null]);
                    $document->roomBookings()->where('status', 'PENDING')->update([
                        'status' => 'CANCELLED',
                        'cancelled_at' => now(),
                        'cancelled_by' => null,
                        'rejection_reason' => $unapproved ? 'Tidak disetujui sebelum waktu pelaksanaan' : 'Kedaluwarsa',
                    ]);
                    DocumentLog::create([
                        'document_id' => $document->id,
                        'user_id' => null,
                        'action' => 'EXPIRED',
                        'note' => $unapproved
                            ? 'Kedaluwarsa otomatis: belum disetujui sampai waktu pelaksanaan'
                            : 'Reservasi kedaluwarsa otomatis',
                    ]);
                });
            }
        });

        return ['count' => $count, 'dry_run' => $dryRun];
    }
}
