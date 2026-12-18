<?php

namespace Tests\Feature;

use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

class BookingCompletionTest extends TestCase
{
    use RefreshDatabase, CreatesReservationFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([BookingPolicySeeder::class, WorkflowSeeder::class]);
    }

    public function test_past_approved_booking_becomes_completed(): void
    {
        $document = $this->makeDraftReservation();
        $booking = $document->roomBookings()->first();
        $booking->update([
            'status' => 'APPROVED',
            'booking_date' => \Carbon\CarbonImmutable::today('Asia/Jakarta')->subDay()->toDateString(),
        ]);

        $this->artisan('bookings:complete')->assertSuccessful();

        $this->assertDatabaseHas('room_bookings', ['id' => $booking->id, 'status' => 'COMPLETED']);
    }

    public function test_approved_booking_completes_once_end_time_passes_today(): void
    {
        $document = $this->makeDraftReservation();
        $bookings = $document->roomBookings()->get();
        $now = \Carbon\CarbonImmutable::parse('2026-12-19 12:00:30', 'Asia/Jakarta');
        $this->travelTo($now);
        $ended = $bookings[0];
        $ended->update([
            'status' => 'APPROVED',
            'booking_date' => $now->toDateString(),
            'start_time' => '00:00:00',
            'end_time' => '12:00:00',
        ]);
        $future = $document->roomBookings()->whereKeyNot($ended->id)->first()
            ?? tap($ended->replicate())->save();
        $future->update(['status' => 'APPROVED', 'booking_date' => $now->addDay()->toDateString()]);

        $this->artisan('bookings:complete')->assertSuccessful();

        $this->assertDatabaseHas('room_bookings', ['id' => $ended->id, 'status' => 'COMPLETED']);
        $this->assertDatabaseHas('room_bookings', ['id' => $future->id, 'status' => 'APPROVED']);
    }

    public function test_manual_complete_is_admin_only(): void
    {
        $document = $this->makeDraftReservation();
        $booking = $document->roomBookings()->firstOrFail();
        $booking->update(['status' => 'APPROVED']);

        foreach (['spv-sumberdaya', 'staff-akademik', 'spv-akademik', 'wadek1', 'peminjam'] as $slug) {
            $this->actingAs($this->userWithRole($slug))
                ->post("/admin/peminjaman/{$booking->id}/complete")
                ->assertForbidden();
        }

        $this->actingAs($this->userWithRole('admin'))
            ->from('/admin/peminjaman')
            ->post("/admin/peminjaman/{$booking->id}/complete")
            ->assertRedirect('/admin/peminjaman')
            ->assertSessionHasNoErrors();
        $this->assertDatabaseHas('room_bookings', ['id' => $booking->id, 'status' => 'COMPLETED']);
    }
}
