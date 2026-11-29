<?php

namespace Tests\Feature;

use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

class ReadOnlyReservationTest extends TestCase
{
    use RefreshDatabase, CreatesReservationFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([BookingPolicySeeder::class, WorkflowSeeder::class]);
    }

    public function test_reservation_fields_cannot_change(): void
    {
        $document = $this->makeDraftReservation();
        $key = $document->public_id ?: (string) $document->id;

        $this->actingAs($document->creator)
            ->from("/peminjam/pinjam/{$key}/proposal")
            ->put("/peminjam/pinjam/{$key}/proposal", [
                'content' => ['start_time' => '10:00'],
            ])
            ->assertRedirect("/peminjam/pinjam/{$key}/proposal")
            ->assertSessionHasErrors(['content' => 'Field start_time tidak dapat diubah.']);
    }
}
