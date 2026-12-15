<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Unit;
use App\Models\User;
use Carbon\Carbon;
use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

class SupervisorCancellationTest extends TestCase
{
    use RefreshDatabase, CreatesReservationFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([BookingPolicySeeder::class, WorkflowSeeder::class]);
        Carbon::setTestNow(Carbon::parse('2026-11-20 10:00:00', 'Asia/Jakarta'));
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function spv(): User
    {
        return $this->userWithRole('spv-sumberdaya');
    }

    private function approvedDocument(?string $date = null)
    {
        $overrides = [];
        if ($date !== null) {
            $room = \App\Models\Room::firstOrCreate(['code' => 'F107'], [
                'name' => 'F107',
                'status' => 'ACTIVE',
                'is_bookable_weekday' => true,
                'weekday_max_end_time' => '16:30',
            ]);
            $overrides['slots'] = [[
                'room_id' => $room->id,
                'booking_date' => $date,
                'start_time' => '09:00',
                'end_time' => '12:00',
            ]];
        }

        $document = $this->makeDraftReservation($overrides);
        $document->update(['status' => 'APPROVED', 'completed_at' => now()]);
        $document->roomBookings()->update(['status' => 'APPROVED', 'approved_by' => $this->spv()->id, 'approved_at' => now()]);

        return $document->fresh();
    }

    public function test_spv_dapat_membatalkan_dokumen_approved_belum_dimulai(): void
    {
        $document = $this->approvedDocument();
        $booking = $document->roomBookings()->firstOrFail();
        $spv = $this->spv();

        Sanctum::actingAs($spv);
        $this->postJson("/api/reservations/{$document->id}/cancel-approved", [
            'reason' => 'Ruangan dipakai kegiatan fakultas',
        ])->assertOk()->assertJsonPath('data.status', 'CANCELLED');

        $this->assertDatabaseHas('documents', [
            'id' => $document->id,
            'status' => 'CANCELLED',
            'cancelled_by' => $spv->id,
        ]);
        $this->assertDatabaseHas('room_bookings', [
            'id' => $booking->id,
            'status' => 'CANCELLED',
            'rejection_reason' => 'Ruangan dipakai kegiatan fakultas',
            'cancelled_by' => $spv->id,
        ]);
        $this->assertDatabaseHas('document_logs', [
            'document_id' => $document->id,
            'action' => 'CANCELLED',
            'note' => 'Ruangan dipakai kegiatan fakultas',
            'user_id' => $spv->id,
        ]);

        $this->getJson("/api/calendar?from={$booking->booking_date->format('Y-m-d')}&to={$booking->booking_date->format('Y-m-d')}")
            ->assertOk()
            ->assertJsonPath('data.events.0.display_status', 'cancelled')
            ->assertJsonPath('data.events.0.status_reason', 'Ruangan dipakai kegiatan fakultas');

        $creator = $document->creator;
        Sanctum::actingAs($creator);
        $logs = $this->getJson("/api/documents/{$document->id}")->assertOk()->json('data.logs');
        $this->assertSame('Ruangan dipakai kegiatan fakultas', collect($logs)->firstWhere('action', 'CANCELLED')['note']);
    }

    public function test_alasan_wajib_diisi(): void
    {
        $document = $this->approvedDocument();

        Sanctum::actingAs($this->spv());
        $this->postJson("/api/reservations/{$document->id}/cancel-approved", [])
            ->assertStatus(422)
            ->assertJsonValidationErrors('reason');
    }

    public function test_tidak_bisa_dibatalkan_setelah_waktu_mulai(): void
    {
        $document = $this->approvedDocument();
        $booking = $document->roomBookings()->firstOrFail();
        Carbon::setTestNow(Carbon::parse($booking->booking_date->format('Y-m-d') . ' ' . substr($booking->start_time, 0, 5), 'Asia/Jakarta'));

        Sanctum::actingAs($this->spv());
        $this->postJson("/api/reservations/{$document->id}/cancel-approved", [
            'reason' => 'Terlambat',
        ])->assertStatus(422);

        $this->assertDatabaseHas('documents', ['id' => $document->id, 'status' => 'APPROVED']);
        $this->assertDatabaseHas('room_bookings', ['id' => $booking->id, 'status' => 'APPROVED']);
    }

    public function test_role_lain_ditolak(): void
    {
        $document = $this->approvedDocument();

        foreach (['peminjam', 'staff-akademik', 'spv-akademik', 'wadek1'] as $slug) {
            Sanctum::actingAs($this->userWithRole($slug));
            $this->postJson("/api/reservations/{$document->id}/cancel-approved", [
                'reason' => 'Tidak berhak',
            ])->assertForbidden();
        }
    }

    public function test_daftar_hanya_menampilkan_approved_yang_belum_dimulai(): void
    {
        $future = $this->approvedDocument('2026-12-01');

        $past = $this->approvedDocument('2026-12-02');
        $past->roomBookings()->update(['booking_date' => '2026-11-19']);

        $draft = $this->makeDraftReservation([
            'slots' => [[
                'room_id' => $future->roomBookings()->firstOrFail()->room_id,
                'booking_date' => '2026-12-04',
                'start_time' => '09:00',
                'end_time' => '12:00',
            ]],
        ]);

        Sanctum::actingAs($this->spv());
        $response = $this->getJson('/api/reservations/cancellable-approved')->assertOk();

        $ids = collect($response->json('data'))->pluck('id')->all();
        $this->assertContains($future->id, $ids);
        $this->assertNotContains($past->id, $ids);
        $this->assertNotContains($draft->id, $ids);
    }
}
