<?php

namespace Tests\Feature;

use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

class ReservationExpiryTest extends TestCase
{
    use RefreshDatabase, CreatesReservationFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([BookingPolicySeeder::class, WorkflowSeeder::class]);
    }

    public function test_expiry_cancels_pending_bookings_and_logs_system_action(): void
    {
        $document = $this->makeDraftReservation();
        $document->update(['reservation_deadline' => now('Asia/Jakarta')->subDay()->toDateString()]);

        $this->artisan('reservations:expire')->assertSuccessful();

        $this->assertDatabaseHas('documents', ['id' => $document->id, 'status' => 'EXPIRED']);
        $this->assertDatabaseHas('room_bookings', ['document_id' => $document->id, 'status' => 'CANCELLED']);
        $this->assertDatabaseHas('document_logs', ['document_id' => $document->id, 'action' => 'EXPIRED', 'user_id' => null]);
    }

    public function test_dry_run_does_not_change_status(): void
    {
        $document = $this->makeDraftReservation();
        $document->update(['reservation_deadline' => now('Asia/Jakarta')->subDay()->toDateString()]);

        $this->artisan('reservations:expire --dry-run')->assertSuccessful();

        $this->assertDatabaseHas('documents', ['id' => $document->id, 'status' => 'DRAFT']);
    }

    public function test_complete_proposal_still_expires(): void
    {
        $document = $this->makeCompleteDraftReservation();
        $document->update(['reservation_deadline' => now('Asia/Jakarta')->subDay()->toDateString()]);

        $this->artisan('reservations:expire')->assertSuccessful();

        $this->assertDatabaseHas('documents', ['id' => $document->id, 'status' => 'EXPIRED']);
    }

    public function test_submitted_reservation_expires_when_first_slot_starts_unapproved(): void
    {
        $this->travelTo(\Carbon\CarbonImmutable::parse('2026-12-19 09:00:30', 'Asia/Jakarta'));
        $document = $this->makeDraftReservation();
        $document->update(['status' => 'IN_PROGRESS']);
        $document->roomBookings()->update([
            'booking_date' => '2026-12-19',
            'start_time' => '09:00:00',
            'end_time' => '12:00:00',
        ]);

        $this->artisan('reservations:expire')->assertSuccessful();

        $this->assertDatabaseHas('documents', ['id' => $document->id, 'status' => 'EXPIRED', 'current_holder_id' => null]);
        $this->assertDatabaseHas('room_bookings', [
            'document_id' => $document->id,
            'status' => 'CANCELLED',
            'rejection_reason' => 'Tidak disetujui sebelum waktu pelaksanaan',
        ]);
    }

    public function test_submitted_reservation_before_start_stays_in_progress(): void
    {
        $document = $this->makeDraftReservation();
        $document->update(['status' => 'IN_PROGRESS']);
        $document->roomBookings()->update(['booking_date' => now('Asia/Jakarta')->addDay()->toDateString()]);

        $this->artisan('reservations:expire')->assertSuccessful();

        $this->assertDatabaseHas('documents', ['id' => $document->id, 'status' => 'IN_PROGRESS']);
    }

    public function test_same_day_draft_expires_when_slot_starts(): void
    {
        $this->travelTo(\Carbon\CarbonImmutable::parse('2026-12-19 09:00:30', 'Asia/Jakarta'));
        $document = $this->makeDraftReservation();
        $document->update(['status' => 'REVISION', 'reservation_deadline' => '2026-12-19']);
        $document->roomBookings()->update(['booking_date' => '2026-12-19', 'start_time' => '09:00:00', 'end_time' => '12:00:00']);

        $this->artisan('reservations:expire')->assertSuccessful();

        $this->assertDatabaseHas('documents', ['id' => $document->id, 'status' => 'EXPIRED']);
    }

    public function test_expiry_processes_more_than_one_chunk(): void
    {
        $source = $this->makeDraftReservation();
        $source->update(['reservation_deadline' => now('Asia/Jakarta')->subDay()->toDateString()]);
        foreach (range(1, 100) as $_) {
            $copy = $source->replicate();
            $copy->public_id = null;
            $copy->save();
        }

        $this->artisan('reservations:expire --dry-run')->expectsOutputToContain('Expired: 101')->assertSuccessful();
        $this->artisan('reservations:expire')->assertSuccessful();

        $this->assertSame(101, \App\Models\Document::where('status', 'EXPIRED')->count());
    }
}
