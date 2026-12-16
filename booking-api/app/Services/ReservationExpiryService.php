<?php

namespace App\Services;

use App\Models\Document;
use App\Models\DocumentLog;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

class ReservationExpiryService
{
    private const OPEN_STATUSES = ['DRAFT', 'REVISION', 'IN_PROGRESS'];

    public function expire(bool $dryRun): array
    {
        $now = CarbonImmutable::now('Asia/Jakarta');

        // Satu grup luar agar "id > ?" dari chunkById berlaku ke semua cabang OR.
        $query = Document::whereIn('status', self::OPEN_STATUSES)
            ->where(fn (Builder $query) => $this->applyExpirable($query, $now));

        $count = 0;
        $query->chunkById(100, function ($documents) use ($dryRun, $now, &$count) {
            foreach ($documents as $document) {
                if ($dryRun) {
                    $count++;
                    continue;
                }

                DB::transaction(function () use ($document, $now, &$count) {
                    // Kunci dan cek ulang: dokumen bisa saja baru disetujui saat job berjalan.
                    $locked = Document::whereKey($document->getKey())
                        ->whereIn('status', self::OPEN_STATUSES)
                        ->where(fn (Builder $query) => $this->applyExpirable($query, $now))
                        ->lockForUpdate()
                        ->first();
                    if (!$locked) return;

                    $count++;
                    $unapproved = $locked->status === 'IN_PROGRESS';

                    $locked->update(['status' => 'EXPIRED', 'expired_at' => now(), 'current_holder_id' => null]);
                    $locked->roomBookings()->where('status', 'PENDING')->update([
                        'status' => 'CANCELLED',
                        'cancelled_at' => now(),
                        'cancelled_by' => null,
                        'rejection_reason' => $unapproved ? 'Tidak disetujui sebelum waktu pelaksanaan' : 'Kedaluwarsa',
                    ]);
                    DocumentLog::create([
                        'document_id' => $locked->id,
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

    /** Draft/revisi lewat batas reservasi, atau dokumen belum disetujui yang jadwal pertamanya sudah dimulai. */
    private function applyExpirable(Builder $query, CarbonImmutable $now): void
    {
        $query->where(fn (Builder $deadline) => $deadline
            ->whereIn('status', ['DRAFT', 'REVISION'])
            ->whereNotNull('reservation_deadline')
            ->whereDate('reservation_deadline', '<', $now->toDateString()))
            ->orWhereHas('roomBookings', fn (Builder $booking) => $booking
                ->where('status', 'PENDING')
                ->where(fn (Builder $started) => $started
                    ->whereDate('booking_date', '<', $now->toDateString())
                    ->orWhere(fn (Builder $today) => $today
                        ->whereDate('booking_date', $now->toDateString())
                        ->where('start_time', '<=', $now->format('H:i:s')))));
    }
}
