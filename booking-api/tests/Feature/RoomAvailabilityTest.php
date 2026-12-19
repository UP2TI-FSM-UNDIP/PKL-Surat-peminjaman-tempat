<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Models\RoomBooking;
use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

class RoomAvailabilityTest extends TestCase
{
    use RefreshDatabase, CreatesReservationFixtures;

    private Document $document;

    private RoomBooking $booking;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([BookingPolicySeeder::class, WorkflowSeeder::class]);

        $this->document = $this->makeDraftReservation();
        $this->booking = $this->document->roomBookings()->firstOrFail();

        $this->actingAs($this->document->creator);
    }

    // Endpoint single-check (/rooms/{id}/check-availability) tidak dipakai UI; kasusnya
    // dipindah ke endpoint batch dengan satu slot.

    public function test_empty_slot_is_available(): void
    {
        $this->postJson('/rooms/check-availability-batch', [
            'slots' => [[
                'room_id' => $this->booking->room_id,
                'booking_date' => $this->booking->booking_date->toDateString(),
                'start_time' => '13:00',
                'end_time' => '15:00',
            ]],
        ])->assertOk()
            ->assertJsonPath('data.available', true)
            ->assertJsonPath('data.slots.0.available', true);
    }

    public function test_overlapping_slot_is_unavailable(): void
    {
        $this->postJson('/rooms/check-availability-batch', [
            'slots' => [[
                'room_id' => $this->booking->room_id,
                'booking_date' => $this->booking->booking_date->toDateString(),
                'start_time' => '10:00',
                'end_time' => '11:00',
            ]],
        ])->assertOk()
            ->assertJsonPath('data.available', false)
            ->assertJsonCount(1, 'data.slots.0.conflicts');
    }

    public function test_batch_availability_returns_per_slot_result(): void
    {
        $date = $this->booking->booking_date->toDateString();

        $this->postJson('/rooms/check-availability-batch', [
            'slots' => [
                [
                    'room_id' => $this->booking->room_id,
                    'booking_date' => $date,
                    'start_time' => '09:00',
                    'end_time' => '10:00',
                ],
                [
                    'room_id' => $this->booking->room_id,
                    'booking_date' => $date,
                    'start_time' => '13:00',
                    'end_time' => '14:00',
                ],
            ],
        ])->assertOk()
            ->assertJsonPath('data.available', false)
            ->assertJsonCount(2, 'data.slots')
            ->assertJsonPath('data.slots.0.available', false)
            ->assertJsonPath('data.slots.1.available', true);
    }
}
