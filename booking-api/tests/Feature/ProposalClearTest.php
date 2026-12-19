<?php

namespace Tests\Feature;

use Database\Seeders\BookingPolicySeeder;
use Database\Seeders\WorkflowSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Feature\Concerns\CreatesReservationFixtures;
use Tests\TestCase;

class ProposalClearTest extends TestCase
{
    use RefreshDatabase, CreatesReservationFixtures;

    public function test_proposal_can_clear_text_and_equipment(): void
    {
        $this->seed([BookingPolicySeeder::class, WorkflowSeeder::class]);

        $document = $this->makeDraftReservation();
        $document->update([
            'content' => array_merge($document->content, [
                'event_name' => 'Lama',
                'benefits' => 'Lama',
                'equipment_items' => [['nama' => 'Proyektor', 'jumlah' => 1]],
            ]),
        ]);

        $key = $document->public_id ?: (string) $document->id;

        $this->actingAs($document->creator)
            ->from("/peminjam/pinjam/{$key}/proposal")
            ->put("/peminjam/pinjam/{$key}/proposal", [
                'content' => [
                    'event_name' => '',
                    'benefits' => '',
                ],
                'clear_equipment' => '1',
            ])
            ->assertRedirect("/peminjam/pinjam/{$key}/proposal")
            ->assertSessionHas('success', 'Proposal disimpan.');

        $fresh = $document->fresh();

        $this->assertTrue(blank($fresh->content['event_name']));
        $this->assertTrue(blank($fresh->content['benefits']));
        $this->assertSame([], $fresh->content['equipment_items']);
    }
}
