<?php

namespace Tests\Feature;

use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

class DocumentAuthorizationTest extends TestCase
{
    use RefreshDatabase, CreatesReservationFixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([BookingPolicySeeder::class, WorkflowSeeder::class]);
    }

    public function test_creator_cannot_submit_approved_document(): void
    {
        $document = $this->makeCompleteDraftReservation();
        $document->update(['status' => 'APPROVED']);
        $key = $document->public_id ?: (string) $document->id;

        $this->actingAs($document->creator)
            ->from("/peminjam/pinjam/{$key}")
            ->post("/peminjam/pinjam/{$key}/submit")
            ->assertRedirect("/peminjam/pinjam/{$key}")
            ->assertSessionHasErrors(['status' => 'Dokumen tidak dapat diproses. Muat ulang halaman.']);

        $this->assertSame('APPROVED', $document->fresh()->status);
    }
}
